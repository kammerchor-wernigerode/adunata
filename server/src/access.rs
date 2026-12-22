use std::collections::{HashMap, VecDeque};
use std::net::{IpAddr, SocketAddr};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};

use axum::extract::{ConnectInfo, FromRequestParts, Request, State};
use axum::http::request::Parts;
use axum::http::{HeaderMap, HeaderValue, Method, StatusCode, header};
use axum::middleware::{Next, from_fn_with_state};
use axum::response::{IntoResponse, Response};
use axum::{Json, Router};
use fluent_bundle::FluentArgs;
use roster_adapters::{MemberInput, Tables};
use roster_application::{MemberRefusal, OrganizerProof};
use serde::Deserialize;
use sqlx::{Connection, PgConnection};
use use_case::Failure;
use utoipa::ToSchema;
use utoipa_axum::router::OpenApiRouter;
use utoipa_axum::routes;

use crate::api::AppState;
use crate::configuration::{FirstOrganizer, Network, PublicUrl};
use crate::mail::{self, Mail};
use crate::members::Member;
use crate::roster::{self, Catalogs, Receivers};
use crate::{localization, secret};

const SESSION_DAYS: i32 = 14;
const LINKS_PER_ADDRESS_AND_HOUR: i64 = 3;
const REQUESTS_PER_NETWORK_ADDRESS_AND_HOUR: usize = 20;
const HOUR: Duration = Duration::from_hours(1);
const SECURE_COOKIE_NAME: &str = "__Host-adunata_session";

pub fn with_origin_check(api: Router, public_url: &PublicUrl) -> Router {
    api.layer(from_fn_with_state(public_url.origin(), check_origin))
}

async fn check_origin(State(origin): State<String>, request: Request, next: Next) -> Response {
    let safe = matches!(*request.method(), Method::GET | Method::HEAD);
    let foreign = request
        .headers()
        .get(header::ORIGIN)
        .is_some_and(|sent| sent.as_bytes() != origin.as_bytes());
    if !safe && foreign {
        return StatusCode::FORBIDDEN.into_response();
    }
    next.run(request).await
}

#[derive(Clone, Debug, Deserialize, ToSchema)]
pub struct SignInRequest {
    pub mail: String,
}

#[derive(Debug, PartialEq, Eq)]
pub enum FirstOrganizerOutcome {
    Created,
    AlreadyPresent,
    NobodyCanSignIn,
}

/// Creates the first organizer from the settings if the instance has no active organizer yet.
pub async fn ensure_first_organizer(
    pool: &sqlx::PgPool,
    first: Option<&FirstOrganizer>,
    language: &str,
    today: time::Date,
) -> Result<FirstOrganizerOutcome, Failure> {
    let mut connection = pool.acquire().await?;
    if oldest_active_organizer(&mut connection).await?.is_some() {
        return Ok(FirstOrganizerOutcome::AlreadyPresent);
    }
    let Some(first) = first else {
        return Ok(FirstOrganizerOutcome::NobodyCanSignIn);
    };
    grant_organizer(
        &mut connection,
        &first.mail,
        &first.first_name,
        &first.last_name,
        language,
        today,
    )
    .await?;
    Ok(FirstOrganizerOutcome::Created)
}

#[derive(Debug)]
pub struct OrganizerNotAdmitted(String);

impl std::fmt::Display for OrganizerNotAdmitted {
    fn fmt(&self, formatter: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        formatter.write_str(&self.0)
    }
}

impl std::error::Error for OrganizerNotAdmitted {}

pub async fn grant_organizer(
    connection: &mut PgConnection,
    mail: &str,
    first_name: &str,
    last_name: &str,
    language: &str,
    today: time::Date,
) -> Result<Member, Failure> {
    let input = MemberInput {
        first_name: first_name.to_owned(),
        last_name: last_name.to_owned(),
        mail: mail.to_owned(),
        language: language.to_owned(),
    };
    let applicant = roster_adapters::applicant(&input, &Catalogs).map_err(|errors| {
        let fields: Vec<String> = errors.into_iter().map(|error| error.field).collect();
        OrganizerNotAdmitted(format!("invalid {}", fields.join(", ")))
    })?;
    let mut transaction = connection.begin().await?;
    let admitted = roster_application::admit_member_in(
        &Tables,
        &Receivers::on(today),
        &mut transaction,
        applicant,
    )
    .await?
    .map_err(|refusal: MemberRefusal| OrganizerNotAdmitted(format!("{refusal:?}")))?;
    grant_role(&mut transaction, admitted.id.0).await?;
    transaction.commit().await?;
    Ok(Member::of(admitted, true))
}

#[derive(Debug, PartialEq, Eq)]
pub struct LastOrganizer;

#[must_use]
pub fn may_hold_role(active: bool) -> bool {
    active
}

async fn holds_role(connection: &mut PgConnection, member_id: i64) -> Result<bool, sqlx::Error> {
    sqlx::query_scalar("SELECT EXISTS (SELECT 1 FROM organizers WHERE member_id = $1)")
        .bind(member_id)
        .fetch_one(connection)
        .await
}

async fn role_holders(connection: &mut PgConnection) -> Result<Vec<i64>, sqlx::Error> {
    sqlx::query_scalar("SELECT member_id FROM organizers ORDER BY member_id")
        .fetch_all(connection)
        .await
}

pub async fn organizer_ids(
    connection: &mut PgConnection,
) -> Result<std::collections::HashSet<i64>, sqlx::Error> {
    Ok(role_holders(connection).await?.into_iter().collect())
}

async fn is_last_organizer(
    connection: &mut PgConnection,
    member_id: i64,
) -> Result<bool, sqlx::Error> {
    let others: Vec<i64> =
        sqlx::query_scalar("SELECT member_id FROM organizers ORDER BY member_id FOR UPDATE")
            .fetch_all(&mut *connection)
            .await?
            .into_iter()
            .filter(|holder| *holder != member_id)
            .collect();
    let members = roster::members(connection, &others).await?;
    Ok(!members.iter().any(|member| member.active))
}

pub async fn grant_role(connection: &mut PgConnection, member_id: i64) -> Result<(), sqlx::Error> {
    sqlx::query("INSERT INTO organizers (member_id) VALUES ($1) ON CONFLICT DO NOTHING")
        .bind(member_id)
        .execute(connection)
        .await
        .map(|_| ())
}

pub async fn revoke_role(
    connection: &mut PgConnection,
    member_id: i64,
) -> Result<Result<(), LastOrganizer>, sqlx::Error> {
    if !holds_role(connection, member_id).await? {
        return Ok(Ok(()));
    }
    let active = roster::member(connection, member_id)
        .await?
        .is_some_and(|member| member.active);
    if active && is_last_organizer(connection, member_id).await? {
        return Ok(Err(LastOrganizer));
    }
    sqlx::query("DELETE FROM organizers WHERE member_id = $1")
        .bind(member_id)
        .execute(connection)
        .await?;
    Ok(Ok(()))
}

#[deprecated(
    note = "transitional receiver of a Roster event in the old code of Access, removed by the change that moves Access"
)]
pub async fn member_about_to_be_deactivated(
    connection: &mut PgConnection,
    member_id: i64,
) -> Result<Result<(), LastOrganizer>, sqlx::Error> {
    revoke_role(connection, member_id).await
}

#[deprecated(
    note = "transitional receiver of a Roster event in the old code of Access, removed by the change that moves Access"
)]
pub async fn member_about_to_be_deleted(
    connection: &mut PgConnection,
    member_id: i64,
) -> Result<Result<(), LastOrganizer>, sqlx::Error> {
    if let Err(last) = revoke_role(connection, member_id).await? {
        return Ok(Err(last));
    }
    sqlx::query("DELETE FROM sessions WHERE member_id = $1")
        .bind(member_id)
        .execute(&mut *connection)
        .await?;
    sqlx::query("DELETE FROM sign_in_links WHERE member_id = $1")
        .bind(member_id)
        .execute(connection)
        .await
        .map(|_| Ok(()))
}

pub async fn active_organizer(
    connection: &mut PgConnection,
    member_id: i64,
) -> Result<Option<Member>, sqlx::Error> {
    if !holds_role(connection, member_id).await? {
        return Ok(None);
    }
    Ok(roster::member(connection, member_id)
        .await?
        .filter(|member| member.active)
        .map(|member| Member::of(member, true)))
}

async fn active_organizer_by_mail(
    connection: &mut PgConnection,
    mail: &str,
) -> Result<Option<Member>, sqlx::Error> {
    let Some(member) = roster::member_by_mail(connection, mail).await? else {
        return Ok(None);
    };
    if !member.active || !holds_role(connection, member.id.0).await? {
        return Ok(None);
    }
    Ok(Some(Member::of(member, true)))
}

async fn oldest_active_organizer(
    connection: &mut PgConnection,
) -> Result<Option<Member>, sqlx::Error> {
    let holders = role_holders(connection).await?;
    Ok(roster::members(connection, &holders)
        .await?
        .into_iter()
        .find(|member| member.active)
        .map(|member| Member::of(member, true)))
}

/// The member that local mode makes first organizer when the settings name none.
pub fn local_organizer() -> FirstOrganizer {
    FirstOrganizer {
        mail: "organizer@example.org".to_owned(),
        first_name: "Ada".to_owned(),
        last_name: "Lovelace".to_owned(),
    }
}

/// Creates a sign-in link for the oldest active organizer, for a run in local mode. It sends no mail and ignores the limit per address, so frequent restarts keep working.
pub async fn local_sign_in_link(
    pool: &sqlx::PgPool,
    public_url: &PublicUrl,
) -> Result<String, sqlx::Error> {
    let mut transaction = pool.begin().await?;
    let organizer = oldest_active_organizer(&mut transaction)
        .await?
        .ok_or(sqlx::Error::RowNotFound)?;
    let link = store_sign_in_link(&mut transaction, public_url, organizer.id).await?;
    transaction.commit().await?;
    Ok(link)
}

/// Deletes sessions that have ended and sign-in links that are used or expired.
pub async fn delete_expired(connection: &mut PgConnection) -> Result<(), sqlx::Error> {
    sqlx::query("DELETE FROM sessions WHERE expires_at <= now()")
        .execute(&mut *connection)
        .await?;
    sqlx::query("DELETE FROM sign_in_links WHERE used_at IS NOT NULL OR expires_at <= now()")
        .execute(connection)
        .await
        .map(|_| ())
}

#[derive(Clone, Default)]
pub struct SignInLimiter {
    requests: Arc<Mutex<HashMap<IpAddr, VecDeque<Instant>>>>,
}

impl SignInLimiter {
    /// Records a request and tells whether the address stays within its limit for the past hour.
    fn allow(&self, address: IpAddr, now: Instant) -> bool {
        let mut requests = self
            .requests
            .lock()
            .expect("no thread panics while holding the limiter");
        requests.retain(|_, times| {
            while times
                .front()
                .is_some_and(|time| now.duration_since(*time) >= HOUR)
            {
                times.pop_front();
            }
            !times.is_empty()
        });
        let times = requests.entry(address).or_default();
        if times.len() >= REQUESTS_PER_NETWORK_ADDRESS_AND_HOUR {
            return false;
        }
        times.push_back(now);
        true
    }
}

pub struct ClientAddress(pub Option<IpAddr>);

impl FromRequestParts<AppState> for ClientAddress {
    type Rejection = StatusCode;

    fn from_request_parts(
        parts: &mut Parts,
        state: &AppState,
    ) -> impl Future<Output = Result<Self, Self::Rejection>> + Send {
        let peer = parts
            .extensions
            .get::<ConnectInfo<SocketAddr>>()
            .map(|ConnectInfo(address)| address.ip());
        std::future::ready(Ok(Self(
            peer.map(|peer| client_address(peer, &parts.headers, &state.trusted_proxies)),
        )))
    }
}

fn client_address(peer: IpAddr, headers: &HeaderMap, trusted: &[Network]) -> IpAddr {
    let is_trusted = |address: IpAddr| trusted.iter().any(|network| network.contains(address));
    if !is_trusted(peer) {
        return peer;
    }
    let forwarded: Vec<IpAddr> = headers
        .get_all("x-forwarded-for")
        .iter()
        .filter_map(|value| value.to_str().ok())
        .flat_map(|value| value.split(','))
        .map(|entry| entry.trim().parse::<IpAddr>().ok())
        .collect::<Option<_>>()
        .unwrap_or_default();
    forwarded
        .into_iter()
        .rev()
        .find(|address| !is_trusted(*address))
        .unwrap_or(peer)
}

/// The signed-in organizer. Organizer routes take it as an argument and so reject every request without a valid session with status 401. The session counts only while its member is active and holds the organizer role.
pub struct Organizer(pub Member);

impl FromRequestParts<AppState> for Organizer {
    type Rejection = StatusCode;

    async fn from_request_parts(
        parts: &mut Parts,
        state: &AppState,
    ) -> Result<Self, Self::Rejection> {
        let cookie = session_cookie_name(&state.public_url);
        let Some(secret) = cookie_value(&parts.headers, &cookie) else {
            return Err(StatusCode::UNAUTHORIZED);
        };
        let mut connection = state
            .pool
            .acquire()
            .await
            .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
        session_organizer(&mut connection, secret)
            .await
            .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
            .map(Organizer)
            .ok_or(StatusCode::UNAUTHORIZED)
    }
}

impl roster_adapters::OrganizerCheck for AppState {
    async fn organizer(&self, parts: &mut Parts) -> Result<OrganizerProof, Response> {
        Organizer::from_request_parts(parts, self)
            .await
            .map(|_| OrganizerProof::issued_by_access())
            .map_err(IntoResponse::into_response)
    }
}

pub fn router() -> OpenApiRouter<AppState> {
    OpenApiRouter::new()
        .routes(routes!(request_sign_in))
        .routes(routes!(sign_in))
        .routes(routes!(current_session, sign_out))
}

#[utoipa::path(
    post,
    path = "/api/sign-in-requests",
    request_body = SignInRequest,
    responses((status = 202, description = "Same answer whether or not the address belongs to an organizer"))
)]
async fn request_sign_in(
    State(state): State<AppState>,
    ClientAddress(client): ClientAddress,
    Json(request): Json<SignInRequest>,
) -> StatusCode {
    if let Some(client) = client
        && !state.sign_in_limiter.allow(client, Instant::now())
    {
        return StatusCode::ACCEPTED;
    }
    if let Err(error) = send_sign_in_link(&state, &request.mail).await {
        tracing::error!(%error, "sign-in link could not be stored");
    }
    StatusCode::ACCEPTED
}

async fn send_sign_in_link(state: &AppState, mail_address: &str) -> Result<(), sqlx::Error> {
    let mut transaction = state.pool.begin().await?;
    let Some(organizer) = active_organizer_by_mail(&mut transaction, mail_address).await? else {
        return Ok(());
    };
    if !state.local_mode
        && links_of_the_past_hour(&mut transaction, organizer.id).await?
            >= LINKS_PER_ADDRESS_AND_HOUR
    {
        return Ok(());
    }
    let link = store_sign_in_link(&mut transaction, &state.public_url, organizer.id).await?;
    mail::enqueue(
        &mut transaction,
        &sign_in_mail(&organizer, &link, &state.mail_instance()),
    )
    .await?;
    transaction.commit().await?;
    if state.local_mode {
        tracing::info!(link, "sign-in link for local mode");
    }
    Ok(())
}

async fn links_of_the_past_hour(
    connection: &mut PgConnection,
    member_id: i64,
) -> Result<i64, sqlx::Error> {
    sqlx::query_scalar(
        "SELECT count(*) FROM sign_in_links WHERE member_id = $1 AND created_at > now() - interval '1 hour'",
    )
    .bind(member_id)
    .fetch_one(connection)
    .await
}

/// Stores a sign-in link for a member that works once within one hour and returns the link.
async fn store_sign_in_link(
    connection: &mut PgConnection,
    public_url: &PublicUrl,
    member_id: i64,
) -> Result<String, sqlx::Error> {
    let secret = secret::generate();
    sqlx::query(
        "INSERT INTO sign_in_links (member_id, secret_hash, expires_at) VALUES ($1, $2, now() + interval '1 hour')",
    )
    .bind(member_id)
    .bind(secret::hash(&secret))
    .execute(connection)
    .await?;
    Ok(public_url.link(&format!("/sign-in#{secret}")))
}

fn sign_in_mail(organizer: &Member, link: &str, instance: &mail::Instance) -> Mail {
    let localizer = localization::localizer();
    let mut args = FluentArgs::new();
    args.set("firstName", organizer.first_name.clone());
    let suffix = if let Some(name) = &instance.ensemble_name {
        args.set("ensemble", name.clone());
        "-ensemble"
    } else {
        ""
    };
    let language = organizer.language.as_str();
    let text = |id: &str| localizer.message(language, &format!("{id}{suffix}"), &args);
    let subject = text("sign-in-mail-subject");
    let heading = if instance.ensemble_name.is_some() {
        text("sign-in-mail-heading")
    } else {
        subject.clone()
    };
    let body = text("sign-in-mail-body");
    let button = text("sign-in-mail-button");
    let greeting = localizer.message(language, "invitation-mail-greeting", &args);
    let ignore = localizer.message(language, "sign-in-mail-ignore", &args);
    let (footer_text, footer_html) = mail::legal_footer(&instance.legal_links, language);
    Mail {
        recipient: organizer.mail.clone(),
        member_id: Some(organizer.id),
        invitation_id: None,
        project_id: None,
        text: format!("{greeting}\n\n{body}\n\n{link}\n\n{ignore}\n{footer_text}"),
        html: format!(
            "{}<p style=\"margin: 20px 0 12px;\">{}</p><p style=\"margin: 0 0 20px;\">{}</p>{}{}{footer_html}",
            mail::heading(&heading),
            mail::escape_html(&greeting),
            mail::escape_html(&body),
            mail::button(link, &button),
            mail::muted(&ignore, "16px 0 0")
        ),
        subject,
        preheader: localizer.message(language, "sign-in-mail-preheader", &args),
        language: organizer.language.clone(),
        calendar: None,
        ensemble_name: instance.ensemble_name.clone(),
    }
}

/// Expects the secret of a sign-in link as `Authorization: Bearer <secret>`.
#[utoipa::path(
    post,
    path = "/api/sessions",
    responses(
        (status = 201, description = "Session started, its cookie is set", body = Member),
        (status = 401, description = "The link is unknown, used or expired"),
    )
)]
async fn sign_in(State(state): State<AppState>, headers: HeaderMap) -> Response {
    let Some(link_secret) = secret::from_authorization(&headers) else {
        return StatusCode::UNAUTHORIZED.into_response();
    };
    match start_session(&state, link_secret).await {
        Ok(Some((organizer, session_secret))) => {
            let cookie = session_cookie(
                &state.public_url,
                &session_secret,
                SESSION_DAYS * 24 * 60 * 60,
            );
            (
                StatusCode::CREATED,
                [(header::SET_COOKIE, cookie)],
                Json(organizer),
            )
                .into_response()
        }
        Ok(None) => StatusCode::UNAUTHORIZED.into_response(),
        Err(_) => StatusCode::INTERNAL_SERVER_ERROR.into_response(),
    }
}

/// Redeems a sign-in link in one statement, so two clicks cannot both succeed, and starts a session for its organizer.
async fn start_session(
    state: &AppState,
    link_secret: &str,
) -> Result<Option<(Member, String)>, sqlx::Error> {
    let mut transaction = state.pool.begin().await?;
    let member_id: Option<i64> = sqlx::query_scalar(
        "UPDATE sign_in_links SET used_at = now() WHERE secret_hash = $1 AND used_at IS NULL AND expires_at > now() RETURNING member_id",
    )
    .bind(secret::hash(link_secret))
    .fetch_optional(&mut *transaction)
    .await?;
    let Some(member_id) = member_id else {
        return Ok(None);
    };
    let Some(organizer) = active_organizer(&mut transaction, member_id).await? else {
        return Ok(None);
    };
    let session_secret = secret::generate();
    sqlx::query("INSERT INTO sessions (member_id, secret_hash, expires_at) VALUES ($1, $2, now() + make_interval(days => $3))")
        .bind(member_id)
        .bind(secret::hash(&session_secret))
        .bind(SESSION_DAYS)
        .execute(&mut *transaction)
        .await?;
    transaction.commit().await?;
    Ok(Some((organizer, session_secret)))
}

#[utoipa::path(
    get,
    path = "/api/session",
    responses(
        (status = 200, description = "The signed-in organizer", body = Member),
        (status = 401, description = "No valid session"),
    )
)]
async fn current_session(Organizer(organizer): Organizer) -> Json<Member> {
    Json(organizer)
}

#[utoipa::path(
    delete,
    path = "/api/session",
    responses((status = 204, description = "Session ended and its cookie removed"))
)]
async fn sign_out(State(state): State<AppState>, headers: HeaderMap) -> Response {
    let name = session_cookie_name(&state.public_url);
    if let Some(secret) = cookie_value(&headers, &name) {
        let deleted = sqlx::query("DELETE FROM sessions WHERE secret_hash = $1")
            .bind(secret::hash(secret))
            .execute(&state.pool)
            .await;
        if deleted.is_err() {
            return StatusCode::INTERNAL_SERVER_ERROR.into_response();
        }
    }
    (
        StatusCode::NO_CONTENT,
        [(header::SET_COOKIE, session_cookie(&state.public_url, "", 0))],
    )
        .into_response()
}

async fn session_organizer(
    connection: &mut PgConnection,
    secret: &str,
) -> Result<Option<Member>, sqlx::Error> {
    let member_id: Option<i64> = sqlx::query_scalar(
        "SELECT member_id FROM sessions WHERE secret_hash = $1 AND expires_at > now()",
    )
    .bind(secret::hash(secret))
    .fetch_optional(&mut *connection)
    .await?;
    match member_id {
        Some(member_id) => active_organizer(connection, member_id).await,
        None => Ok(None),
    }
}

fn session_cookie_name(public_url: &PublicUrl) -> String {
    match public_url.localhost_port() {
        Some(port) => format!("adunata_session_{port}"),
        None => SECURE_COOKIE_NAME.to_owned(),
    }
}

fn session_cookie(public_url: &PublicUrl, value: &str, max_age_seconds: i32) -> HeaderValue {
    let secure = if public_url.localhost_port().is_some() {
        ""
    } else {
        "; Secure"
    };
    let cookie = format!(
        "{}={value}; Max-Age={max_age_seconds}; Path=/; HttpOnly; SameSite=Strict{secure}",
        session_cookie_name(public_url)
    );
    HeaderValue::from_str(&cookie).expect("cookie holds only hexadecimal characters and fixed text")
}

fn cookie_value<'a>(headers: &'a HeaderMap, name: &str) -> Option<&'a str> {
    headers
        .get_all(header::COOKIE)
        .iter()
        .filter_map(|value| value.to_str().ok())
        .flat_map(|value| value.split(';'))
        .filter_map(|pair| pair.trim().split_once('='))
        .find(|(key, _)| *key == name)
        .map(|(_, value)| value)
        .filter(|value| !value.is_empty())
}

#[cfg(test)]
pub mod testing {
    use sqlx::PgPool;

    use super::SESSION_DAYS;
    use crate::secret;

    /// Starts a session for a member and returns the `Cookie` header that carries it for an instance at `https://adunata.example.org`.
    pub async fn session_cookie(pool: &PgPool, member_id: i64) -> String {
        let secret = secret::generate();
        sqlx::query("INSERT INTO sessions (member_id, secret_hash, expires_at) VALUES ($1, $2, now() + make_interval(days => $3))")
            .bind(member_id)
            .bind(secret::hash(&secret))
            .bind(SESSION_DAYS)
            .execute(pool)
            .await
            .unwrap();
        format!("{}={secret}", super::SECURE_COOKIE_NAME)
    }

    /// Stores an active organizer named Root Organizer and returns the member's id with a session cookie.
    pub async fn signed_in_organizer(pool: &PgPool) -> (i64, String) {
        let id: i64 = sqlx::query_scalar(
            "WITH member AS (INSERT INTO members (first_name, last_name, mail, language) VALUES ('Root', 'Organizer', 'root@example.org', 'en') RETURNING id) INSERT INTO organizers (member_id) SELECT id FROM member RETURNING member_id",
        )
        .fetch_one(pool)
        .await
        .unwrap();
        (id, session_cookie(pool, id).await)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn origin_of_the_public_url() {
        let origin = |url| PublicUrl::parse(url).unwrap().origin();
        assert_eq!(
            origin("https://choir.example.org/adunata/"),
            "https://choir.example.org"
        );
        assert_eq!(origin("http://localhost:8081"), "http://localhost:8081");
        assert_eq!(
            origin("https://Choir.Example.org:443/"),
            "https://choir.example.org"
        );
        assert_eq!(origin("http://localhost:80"), "http://localhost");
    }

    mod sign_in {
        use super::*;
        use crate::configuration::LegalLinks;

        #[test]
        fn client_address_behind_proxies() {
            let trusted = [Network::parse("10.0.0.0/8").unwrap()];
            let headers = |value: &str| {
                let mut headers = HeaderMap::new();
                headers.insert("x-forwarded-for", value.parse().unwrap());
                headers
            };
            let proxy: IpAddr = "10.0.0.2".parse().unwrap();
            assert_eq!(
                client_address(proxy, &headers("1.1.1.1, 2.2.2.2, 10.0.0.3"), &trusted),
                "2.2.2.2".parse::<IpAddr>().unwrap()
            );
            assert_eq!(client_address(proxy, &HeaderMap::new(), &trusted), proxy);
            assert_eq!(client_address(proxy, &headers("garbage"), &trusted), proxy);
        }

        fn organizer() -> Member {
            Member {
                id: 5,
                first_name: "Ada".to_owned(),
                last_name: "Lovelace".to_owned(),
                mail: "ada@example.org".to_owned(),
                language: "de".to_owned(),
                active: true,
                organizer: true,
                section_id: None,
            }
        }

        const LINK: &str = "https://adunata.example.org/sign-in#abc";

        #[test]
        fn content_of_the_sign_in_mail() {
            let html = sign_in_mail(&organizer(), LINK, &mail::Instance::default()).html;
            for part in [
                ">Dein Anmeldelink für Adunata</h1>",
                ">Hallo Ada,</p>",
                ">öffne diesen Link innerhalb einer Stunde, um dich bei Adunata anzumelden. Er funktioniert einmal. Öffne ihn auf dem Gerät, auf dem du arbeiten willst.</p>",
                &format!("<a class=\"button\" href=\"{LINK}\""),
                ">Bei Adunata anmelden</a>",
                ">Wenn du keine Anmeldung angefordert hast, ignoriere diese Mail.</p>",
            ] {
                assert!(html.contains(part), "{part}: {html}");
            }
            assert!(!html.contains("<table"), "{html}");
        }

        #[test]
        fn preheader_of_the_sign_in_mail() {
            let named = mail::Instance {
                ensemble_name: Some("Vocal Ensemble Lindenhall".to_owned()),
                ..mail::Instance::default()
            };
            for (language, preheader) in [
                ("en", "The link works for one hour and only once."),
                ("de", "Der Link gilt eine Stunde und funktioniert einmal."),
            ] {
                let mut organizer = organizer();
                organizer.language = language.to_owned();
                for instance in [&mail::Instance::default(), &named] {
                    let mail = sign_in_mail(&organizer, LINK, instance);
                    assert_eq!(mail.preheader, preheader);
                    assert_ne!(mail.preheader, mail.subject);
                    let preheader = preheader.to_lowercase();
                    let count = |part: &str| part.to_lowercase().matches(&preheader).count();
                    assert_eq!(count(&mail.text), 0, "{}", mail.text);
                    assert_eq!(count(&mail.html), 0, "{}", mail.html);
                }
            }
        }

        #[test]
        fn plain_text_of_the_sign_in_mail() {
            let text = sign_in_mail(&organizer(), LINK, &mail::Instance::default()).text;
            assert_eq!(
                text,
                format!(
                    "Hallo Ada,\n\nöffne diesen Link innerhalb einer Stunde, um dich bei Adunata anzumelden. Er funktioniert einmal. Öffne ihn auf dem Gerät, auf dem du arbeiten willst.\n\n{LINK}\n\nWenn du keine Anmeldung angefordert hast, ignoriere diese Mail.\n"
                )
            );
        }

        #[test]
        fn sign_in_mail_with_the_name_of_the_ensemble() {
            let mut organizer = organizer();
            organizer.language = "en".to_owned();
            let instance = mail::Instance {
                ensemble_name: Some("Vocal Ensemble Lindenhall".to_owned()),
                ..mail::Instance::default()
            };
            let mail = sign_in_mail(&organizer, LINK, &instance);
            assert_eq!(
                mail.subject,
                "Your sign-in link · Vocal Ensemble Lindenhall"
            );
            assert!(
                mail.html.contains(">Your sign-in link</h1>"),
                "{}",
                mail.html
            );
            assert!(mail.html.contains(">Sign in now</a>"), "{}", mail.html);
            assert!(
                mail.text
                    .contains("open this link within one hour to sign in. It works once."),
                "{}",
                mail.text
            );
            assert!(!mail.html.contains("Adunata") && !mail.text.contains("Adunata"));
            assert_eq!(
                mail.ensemble_name.as_deref(),
                Some("Vocal Ensemble Lindenhall")
            );
        }

        #[test]
        fn sign_in_mail_without_the_name_of_the_ensemble() {
            let mut organizer = organizer();
            organizer.language = "en".to_owned();
            let mail = sign_in_mail(&organizer, LINK, &mail::Instance::default());
            assert_eq!(mail.subject, "Your sign-in link for Adunata");
            assert!(
                mail.html.contains(">Sign in to Adunata</a>"),
                "{}",
                mail.html
            );
            assert_eq!(mail.ensemble_name, None);
        }

        #[test]
        fn sign_in_mail_ends_with_the_legal_links() {
            let legal = LegalLinks {
                privacy: Some("https://ensemble.example.org/privacy".to_owned()),
                imprint: Some("https://ensemble.example.org/imprint".to_owned()),
            };
            let instance = mail::Instance {
                legal_links: legal,
                ensemble_name: None,
            };
            let mail = sign_in_mail(&organizer(), LINK, &instance);
            assert!(
                mail.text.ends_with("ignoriere diese Mail.\n\n--\nDatenschutzerklärung: https://ensemble.example.org/privacy\nImpressum: https://ensemble.example.org/imprint\n"),
                "{}",
                mail.text
            );
            assert!(
                mail.html.ends_with("ignoriere diese Mail.</p><hr><p><a href=\"https://ensemble.example.org/privacy\">Datenschutzerklärung</a></p><p><a href=\"https://ensemble.example.org/imprint\">Impressum</a></p>"),
                "{}",
                mail.html
            );
        }

        #[test]
        fn limit_frees_up_after_an_hour() {
            let limiter = SignInLimiter::default();
            let address: IpAddr = "203.0.113.1".parse().unwrap();
            let start = Instant::now();
            for _ in 0..20 {
                assert!(limiter.allow(address, start));
            }
            assert!(!limiter.allow(address, start + Duration::from_mins(59)));
            assert!(limiter.allow(address, start + HOUR));
        }

        mod integration {
            use super::*;
            use crate::api;
            use crate::configuration::FirstOrganizer;
            use crate::database::testing::fresh_database;
            use axum::body::{Body, to_bytes};
            use axum::http::Response as HttpResponse;
            use serde_json::{Value, json};
            use sqlx::PgPool;
            use tower::ServiceExt;

            async fn call(state: AppState, request: Request<Body>) -> HttpResponse<Body> {
                api::router(state).oneshot(request).await.unwrap()
            }

            async fn organizer(pool: &PgPool) -> i64 {
                sqlx::query_scalar(
                            "WITH member AS (INSERT INTO members (first_name, last_name, mail, language) VALUES ('Ada', 'Lovelace', 'ada@example.org', 'de') RETURNING id) INSERT INTO organizers (member_id) SELECT id FROM member RETURNING member_id",
                        )
                        .fetch_one(pool)
                        .await
                        .unwrap()
            }

            async fn request_link(pool: &PgPool, mail: &str) -> StatusCode {
                let request = Request::post("/api/sign-in-requests")
                    .header(header::CONTENT_TYPE, "application/json")
                    .body(Body::from(json!({ "mail": mail }).to_string()))
                    .unwrap();
                call(api::testing::state(pool.clone()), request)
                    .await
                    .status()
            }

            async fn link_secret(pool: &PgPool) -> String {
                let text: String = sqlx::query_scalar(
                    "SELECT text_body FROM mail_outbox ORDER BY id DESC LIMIT 1",
                )
                .fetch_one(pool)
                .await
                .unwrap();
                let start =
                    text.find("/sign-in#").expect("mail must contain the link") + "/sign-in#".len();
                text[start..start + 64].to_owned()
            }

            async fn redeem(state: AppState, secret: &str) -> HttpResponse<Body> {
                let request = Request::post("/api/sessions")
                    .header(header::AUTHORIZATION, format!("Bearer {secret}"))
                    .body(Body::empty())
                    .unwrap();
                call(state, request).await
            }

            fn cookie_of(response: &HttpResponse<Body>) -> String {
                let set_cookie = response.headers()[header::SET_COOKIE].to_str().unwrap();
                set_cookie.split(';').next().unwrap().to_owned()
            }

            async fn session_status(state: AppState, cookie: &str) -> StatusCode {
                let request = Request::get("/api/session")
                    .header(header::COOKIE, cookie)
                    .body(Body::empty())
                    .unwrap();
                call(state, request).await.status()
            }

            async fn count(pool: &PgPool, query: &str) -> i64 {
                sqlx::query_scalar(sqlx::AssertSqlSafe(query.to_owned()))
                    .fetch_one(pool)
                    .await
                    .unwrap()
            }

            #[tokio::test]
            async fn outbox_starts_the_sign_in_mail_with_its_preheader() {
                let database = fresh_database().await;
                let pool = database.pool();
                organizer(&pool).await;
                for (language, preheader) in [
                    ("de", "Der Link gilt eine Stunde und funktioniert einmal."),
                    ("en", "The link works for one hour and only once."),
                ] {
                    sqlx::query("UPDATE members SET language = $1")
                        .bind(language)
                        .execute(&pool)
                        .await
                        .unwrap();
                    request_link(&pool, "ada@example.org").await;
                    let (subject, html): (String, String) = sqlx::query_as(
                        "SELECT subject, html_body FROM mail_outbox ORDER BY id DESC LIMIT 1",
                    )
                    .fetch_one(&pool)
                    .await
                    .unwrap();
                    assert!(
                        html.contains(&format!("<title>{subject}</title>")),
                        "{html}"
                    );
                    let (_, body) = html.split_once("<body").unwrap();
                    let (_, body) = body.split_once('>').unwrap();
                    assert!(
                        body.starts_with(&format!("<div style=\"display:none; mso-hide:all;\">{preheader}</div><table role=\"presentation\" class=\"page\"")),
                        "{body}"
                    );
                }
            }

            #[tokio::test]
            async fn successful_sign_in() {
                let database = fresh_database().await;
                let pool = database.pool();
                organizer(&pool).await;
                assert_eq!(
                    request_link(&pool, "ADA@example.org").await,
                    StatusCode::ACCEPTED
                );
                let secret = link_secret(&pool).await;
                let text: String = sqlx::query_scalar("SELECT text_body FROM mail_outbox")
                    .fetch_one(&pool)
                    .await
                    .unwrap();
                assert!(text.starts_with("Hallo Ada"), "{text}");

                let state = api::testing::state(pool.clone());
                let response = redeem(state.clone(), &secret).await;
                assert_eq!(response.status(), StatusCode::CREATED);
                let set_cookie = response.headers()[header::SET_COOKIE]
                    .to_str()
                    .unwrap()
                    .to_owned();
                assert!(
                    set_cookie.starts_with("__Host-adunata_session="),
                    "{set_cookie}"
                );
                for attribute in ["Secure", "HttpOnly", "SameSite=Strict", "Path=/"] {
                    assert!(set_cookie.contains(attribute), "{set_cookie}");
                }
                let cookie = cookie_of(&response);
                let body: Value = serde_json::from_slice(
                    &to_bytes(response.into_body(), usize::MAX).await.unwrap(),
                )
                .unwrap();
                assert_eq!(body["firstName"], "Ada");
                assert_eq!(session_status(state, &cookie).await, StatusCode::OK);
            }

            #[tokio::test]
            async fn link_used_twice() {
                let database = fresh_database().await;
                let pool = database.pool();
                organizer(&pool).await;
                request_link(&pool, "ada@example.org").await;
                let secret = link_secret(&pool).await;
                let state = api::testing::state(pool.clone());

                assert_eq!(
                    redeem(state.clone(), &secret).await.status(),
                    StatusCode::CREATED
                );
                assert_eq!(
                    redeem(state, &secret).await.status(),
                    StatusCode::UNAUTHORIZED
                );
                assert_eq!(count(&pool, "SELECT count(*) FROM sessions").await, 1);
            }

            #[tokio::test]
            async fn link_opened_by_a_mail_scanner() {
                let database = fresh_database().await;
                let pool = database.pool();
                organizer(&pool).await;
                request_link(&pool, "ada@example.org").await;
                let secret = link_secret(&pool).await;

                let page = crate::client::router()
                    .oneshot(Request::get("/sign-in").body(Body::empty()).unwrap())
                    .await
                    .unwrap();
                assert_eq!(page.status(), StatusCode::OK);
                assert!(!page.headers().contains_key(header::SET_COOKIE));
                assert_eq!(count(&pool, "SELECT count(*) FROM sessions").await, 0);
                assert_eq!(
                    count(
                        &pool,
                        "SELECT count(*) FROM sign_in_links WHERE used_at IS NULL"
                    )
                    .await,
                    1
                );
                assert_eq!(
                    redeem(api::testing::state(pool.clone()), &secret)
                        .await
                        .status(),
                    StatusCode::CREATED
                );
            }

            #[tokio::test]
            async fn expired_link() {
                let database = fresh_database().await;
                let pool = database.pool();
                organizer(&pool).await;
                request_link(&pool, "ada@example.org").await;
                let secret = link_secret(&pool).await;
                sqlx::query("UPDATE sign_in_links SET expires_at = now() - interval '1 second'")
                    .execute(&pool)
                    .await
                    .unwrap();
                assert_eq!(
                    redeem(api::testing::state(pool.clone()), &secret)
                        .await
                        .status(),
                    StatusCode::UNAUTHORIZED
                );
                assert_eq!(count(&pool, "SELECT count(*) FROM sessions").await, 0);
            }

            #[tokio::test]
            async fn link_expires_one_hour_after_sending() {
                let database = fresh_database().await;
                let pool = database.pool();
                organizer(&pool).await;
                request_link(&pool, "ada@example.org").await;
                let seconds: f64 = sqlx::query_scalar(
                    "SELECT EXTRACT(EPOCH FROM expires_at - created_at)::float8 FROM sign_in_links",
                )
                .fetch_one(&pool)
                .await
                .unwrap();
                assert!((seconds - 3600.0).abs() < 1.0, "{seconds}");
            }

            #[tokio::test]
            async fn unknown_address() {
                let database = fresh_database().await;
                let pool = database.pool();
                organizer(&pool).await;
                sqlx::query("INSERT INTO members (first_name, last_name, mail, language) VALUES ('Clara', 'Schumann', 'clara@example.org', 'de')")
                            .execute(&pool)
                            .await
                            .unwrap();
                for mail in ["nobody@example.org", "clara@example.org"] {
                    assert_eq!(request_link(&pool, mail).await, StatusCode::ACCEPTED);
                }
                assert_eq!(count(&pool, "SELECT count(*) FROM mail_outbox").await, 0);
                assert_eq!(count(&pool, "SELECT count(*) FROM sign_in_links").await, 0);
            }

            async fn signed_in(pool: &PgPool) -> (AppState, String) {
                let id = organizer(pool).await;
                (
                    api::testing::state(pool.clone()),
                    testing::session_cookie(pool, id).await,
                )
            }

            #[tokio::test]
            async fn sign_out() {
                let database = fresh_database().await;
                let pool = database.pool();
                let (state, cookie) = signed_in(&pool).await;
                let request = Request::delete("/api/session")
                    .header(header::COOKIE, &cookie)
                    .body(Body::empty())
                    .unwrap();
                let response = call(state.clone(), request).await;
                assert_eq!(response.status(), StatusCode::NO_CONTENT);
                assert!(
                    response.headers()[header::SET_COOKIE]
                        .to_str()
                        .unwrap()
                        .contains("Max-Age=0")
                );
                assert_eq!(
                    session_status(state, &cookie).await,
                    StatusCode::UNAUTHORIZED
                );
                assert_eq!(count(&pool, "SELECT count(*) FROM sessions").await, 0);
            }

            #[tokio::test]
            async fn session_expires() {
                let database = fresh_database().await;
                let pool = database.pool();
                let (state, cookie) = signed_in(&pool).await;
                sqlx::query("UPDATE sessions SET created_at = now() - interval '14 days 1 minute', expires_at = now() - interval '1 minute'")
                            .execute(&pool)
                            .await
                            .unwrap();
                assert_eq!(
                    session_status(state, &cookie).await,
                    StatusCode::UNAUTHORIZED
                );
            }

            #[tokio::test]
            async fn session_lasts_14_days() {
                let database = fresh_database().await;
                let pool = database.pool();
                organizer(&pool).await;
                request_link(&pool, "ada@example.org").await;
                let response =
                    redeem(api::testing::state(pool.clone()), &link_secret(&pool).await).await;
                assert!(
                    response.headers()[header::SET_COOKIE]
                        .to_str()
                        .unwrap()
                        .contains("Max-Age=1209600")
                );
                let days: f64 = sqlx::query_scalar(
                            "SELECT EXTRACT(EPOCH FROM expires_at - created_at)::float8 / 86400 FROM sessions",
                        )
                        .fetch_one(&pool)
                        .await
                        .unwrap();
                assert!((days - 14.0).abs() < 0.001, "{days}");
            }

            #[tokio::test]
            async fn role_revoked() {
                let database = fresh_database().await;
                let pool = database.pool();
                let (state, cookie) = signed_in(&pool).await;
                assert_eq!(session_status(state.clone(), &cookie).await, StatusCode::OK);
                sqlx::query("DELETE FROM organizers")
                    .execute(&pool)
                    .await
                    .unwrap();
                assert_eq!(
                    session_status(state, &cookie).await,
                    StatusCode::UNAUTHORIZED
                );
            }

            #[tokio::test]
            async fn deactivated_organizer_loses_the_session() {
                let database = fresh_database().await;
                let pool = database.pool();
                let (state, cookie) = signed_in(&pool).await;
                sqlx::query("UPDATE members SET active = false")
                    .execute(&pool)
                    .await
                    .unwrap();
                assert_eq!(
                    session_status(state, &cookie).await,
                    StatusCode::UNAUTHORIZED
                );
            }

            async fn request_from(
                state: &AppState,
                peer: &str,
                forwarded: Option<&str>,
                mail: &str,
            ) -> StatusCode {
                let mut request = Request::post("/api/sign-in-requests")
                    .header(header::CONTENT_TYPE, "application/json");
                if let Some(forwarded) = forwarded {
                    request = request.header("x-forwarded-for", forwarded);
                }
                let mut request = request
                    .body(Body::from(json!({ "mail": mail }).to_string()))
                    .unwrap();
                request
                    .extensions_mut()
                    .insert(ConnectInfo(SocketAddr::new(peer.parse().unwrap(), 40000)));
                call(state.clone(), request).await.status()
            }

            async fn links(pool: &PgPool) -> i64 {
                count(pool, "SELECT count(*) FROM sign_in_links").await
            }

            #[tokio::test]
            async fn repeated_requests() {
                let database = fresh_database().await;
                let pool = database.pool();
                organizer(&pool).await;
                for _ in 0..4 {
                    assert_eq!(
                        request_link(&pool, "ada@example.org").await,
                        StatusCode::ACCEPTED
                    );
                }
                assert_eq!(links(&pool).await, 3);
                assert_eq!(count(&pool, "SELECT count(*) FROM mail_outbox").await, 3);
            }

            async fn request_link_in_local_mode(pool: &PgPool) {
                let state = AppState {
                    local_mode: true,
                    ..api::testing::state(pool.clone())
                };
                let request = Request::post("/api/sign-in-requests")
                    .header(header::CONTENT_TYPE, "application/json")
                    .body(Body::from(json!({ "mail": "ada@example.org" }).to_string()))
                    .unwrap();
                assert_eq!(call(state, request).await.status(), StatusCode::ACCEPTED);
            }

            #[tokio::test]
            async fn requested_link_in_the_log_only_in_local_mode() {
                let logs = crate::test_logs::captured_logs();
                let database = fresh_database().await;
                let pool = database.pool();
                organizer(&pool).await;

                request_link(&pool, "ada@example.org").await;
                let secret = link_secret(&pool).await;
                assert!(!logs.text().contains(&secret), "{}", logs.text());

                request_link_in_local_mode(&pool).await;
                let secret = link_secret(&pool).await;
                assert!(logs.text().contains(&secret), "{}", logs.text());
            }

            #[tokio::test]
            async fn no_limit_per_address_in_local_mode() {
                let database = fresh_database().await;
                let pool = database.pool();
                organizer(&pool).await;
                for _ in 0..4 {
                    request_link_in_local_mode(&pool).await;
                }
                assert_eq!(links(&pool).await, 4);
                assert_eq!(count(&pool, "SELECT count(*) FROM mail_outbox").await, 4);
            }

            #[tokio::test]
            async fn many_requests_from_one_network_address() {
                let database = fresh_database().await;
                let pool = database.pool();
                organizer(&pool).await;
                let state = api::testing::state(pool.clone());
                for number in 0..20 {
                    let mail = format!("guess{number}@example.org");
                    assert_eq!(
                        request_from(&state, "203.0.113.7", None, &mail).await,
                        StatusCode::ACCEPTED
                    );
                }
                assert_eq!(
                    request_from(&state, "203.0.113.7", None, "ada@example.org").await,
                    StatusCode::ACCEPTED
                );
                assert_eq!(links(&pool).await, 0);
                request_from(&state, "203.0.113.8", None, "ada@example.org").await;
                assert_eq!(links(&pool).await, 1);
            }

            #[tokio::test]
            async fn request_through_a_trusted_proxy() {
                let database = fresh_database().await;
                let pool = database.pool();
                organizer(&pool).await;
                let state = api::testing::state(pool.clone());
                for _ in 0..20 {
                    request_from(
                        &state,
                        "127.0.0.1",
                        Some("198.51.100.1"),
                        "nobody@example.org",
                    )
                    .await;
                }
                request_from(&state, "127.0.0.1", Some("198.51.100.1"), "ada@example.org").await;
                assert_eq!(links(&pool).await, 0);
                request_from(
                    &state,
                    "127.0.0.1",
                    Some("6.6.6.6, 198.51.100.2"),
                    "ada@example.org",
                )
                .await;
                assert_eq!(links(&pool).await, 1);
            }

            #[tokio::test]
            async fn header_from_an_untrusted_client() {
                let database = fresh_database().await;
                let pool = database.pool();
                organizer(&pool).await;
                let state = api::testing::state(pool.clone());
                for number in 0..20 {
                    let forwarded = format!("198.51.100.{number}");
                    request_from(
                        &state,
                        "203.0.113.9",
                        Some(&forwarded),
                        "nobody@example.org",
                    )
                    .await;
                }
                request_from(
                    &state,
                    "203.0.113.9",
                    Some("198.51.100.200"),
                    "ada@example.org",
                )
                .await;
                assert_eq!(links(&pool).await, 0);
            }

            fn ada() -> FirstOrganizer {
                FirstOrganizer {
                    mail: "ada@example.org".to_owned(),
                    first_name: "Ada".to_owned(),
                    last_name: "Lovelace".to_owned(),
                }
            }

            async fn organizers(pool: &PgPool) -> Vec<(String, String)> {
                sqlx::query_as(
                    "SELECT members.mail, members.language FROM members JOIN organizers ON organizers.member_id = members.id WHERE members.active ORDER BY members.id",
                )
                .fetch_all(pool)
                .await
                .unwrap()
            }

            #[tokio::test]
            async fn set_up_a_new_instance() {
                let database = fresh_database().await;
                let pool = database.pool();
                let outcome =
                    ensure_first_organizer(&pool, Some(&ada()), "de", api::testing::day(0))
                        .await
                        .unwrap();
                assert_eq!(outcome, FirstOrganizerOutcome::Created);
                assert_eq!(
                    organizers(&pool).await,
                    vec![("ada@example.org".to_owned(), "de".to_owned())]
                );
            }

            #[tokio::test]
            async fn instance_without_any_organizer() {
                let database = fresh_database().await;
                let pool = database.pool();
                let outcome = ensure_first_organizer(&pool, None, "de", api::testing::day(0))
                    .await
                    .unwrap();
                assert_eq!(outcome, FirstOrganizerOutcome::NobodyCanSignIn);
                assert_eq!(organizers(&pool).await, Vec::new());
            }

            #[tokio::test]
            async fn instance_already_has_an_organizer() {
                let database = fresh_database().await;
                let pool = database.pool();
                sqlx::query("WITH member AS (INSERT INTO members (first_name, last_name, mail, language) VALUES ('Clara', 'Schumann', 'clara@example.org', 'en') RETURNING id) INSERT INTO organizers (member_id) SELECT id FROM member")
                            .execute(&pool)
                            .await
                            .unwrap();
                let outcome =
                    ensure_first_organizer(&pool, Some(&ada()), "de", api::testing::day(0))
                        .await
                        .unwrap();
                assert_eq!(outcome, FirstOrganizerOutcome::AlreadyPresent);
                assert_eq!(
                    organizers(&pool).await,
                    vec![("clara@example.org".to_owned(), "en".to_owned())]
                );
                assert_eq!(count(&pool, "SELECT count(*) FROM members").await, 1);
            }

            fn localhost() -> PublicUrl {
                PublicUrl::parse("http://localhost:8080").unwrap()
            }

            fn secret_of(link: &str) -> &str {
                link.split_once("/sign-in#")
                    .expect("link must lead to sign-in")
                    .1
            }

            #[tokio::test]
            async fn local_link_signs_in_the_oldest_active_organizer() {
                let database = fresh_database().await;
                let pool = database.pool();
                sqlx::query("WITH member AS (INSERT INTO members (first_name, last_name, mail, language, active) VALUES ('Clara', 'Schumann', 'clara@example.org', 'en', false) RETURNING id) INSERT INTO organizers (member_id) SELECT id FROM member")
                            .execute(&pool)
                            .await
                            .unwrap();
                organizer(&pool).await;
                sqlx::query("WITH member AS (INSERT INTO members (first_name, last_name, mail, language) VALUES ('Grace', 'Hopper', 'grace@example.org', 'en') RETURNING id) INSERT INTO organizers (member_id) SELECT id FROM member")
                            .execute(&pool)
                            .await
                            .unwrap();

                let link = local_sign_in_link(&pool, &localhost()).await.unwrap();
                assert!(link.starts_with("http://localhost:8080/sign-in#"), "{link}");
                let response = redeem(api::testing::state(pool.clone()), secret_of(&link)).await;
                assert_eq!(response.status(), StatusCode::CREATED);
                let body: Value = serde_json::from_slice(
                    &to_bytes(response.into_body(), usize::MAX).await.unwrap(),
                )
                .unwrap();
                assert_eq!(body["mail"], "ada@example.org");
                assert_eq!(count(&pool, "SELECT count(*) FROM mail_outbox").await, 0);
            }

            #[tokio::test]
            async fn local_link_ignores_the_limit_per_address() {
                let database = fresh_database().await;
                let pool = database.pool();
                organizer(&pool).await;
                for _ in 0..4 {
                    local_sign_in_link(&pool, &localhost()).await.unwrap();
                }
                assert_eq!(links(&pool).await, 4);
            }

            #[tokio::test]
            async fn every_organizer_mailbox_lost() {
                let database = fresh_database().await;
                let pool = database.pool();
                sqlx::query("WITH member AS (INSERT INTO members (first_name, last_name, mail, language, active) VALUES ('Clara', 'Schumann', 'clara@example.org', 'en', false) RETURNING id) INSERT INTO organizers (member_id) SELECT id FROM member")
                            .execute(&pool)
                            .await
                            .unwrap();
                let mut connection = pool.acquire().await.unwrap();
                grant_organizer(
                    &mut connection,
                    "CLARA@example.org",
                    "C",
                    "S",
                    "de",
                    api::testing::day(0),
                )
                .await
                .unwrap();
                grant_organizer(
                    &mut connection,
                    "new@example.org",
                    "New",
                    "Organizer",
                    "de",
                    api::testing::day(0),
                )
                .await
                .unwrap();
                drop(connection);
                assert_eq!(
                    organizers(&pool).await,
                    vec![
                        ("clara@example.org".to_owned(), "en".to_owned()),
                        ("new@example.org".to_owned(), "de".to_owned())
                    ]
                );
                request_link(&pool, "new@example.org").await;
                assert_eq!(links(&pool).await, 1);
            }

            #[tokio::test]
            async fn instances_on_localhost_keep_separate_sessions() {
                let database = fresh_database().await;
                let pool = database.pool();
                organizer(&pool).await;
                request_link(&pool, "ada@example.org").await;
                let first = AppState {
                    public_url: PublicUrl::parse("http://localhost:8081").unwrap(),
                    ..api::testing::state(pool.clone())
                };
                let second = AppState {
                    public_url: PublicUrl::parse("http://localhost:8082").unwrap(),
                    ..api::testing::state(pool.clone())
                };
                let response = redeem(first.clone(), &link_secret(&pool).await).await;
                let set_cookie = response.headers()[header::SET_COOKIE]
                    .to_str()
                    .unwrap()
                    .to_owned();
                assert!(
                    set_cookie.starts_with("adunata_session_8081="),
                    "{set_cookie}"
                );
                assert!(!set_cookie.contains("Secure"), "{set_cookie}");
                let cookie = cookie_of(&response);
                assert_eq!(session_status(first, &cookie).await, StatusCode::OK);
                assert_eq!(
                    session_status(second, &cookie).await,
                    StatusCode::UNAUTHORIZED
                );
            }
        }
    }

    mod integration {
        use super::*;
        use axum::body::Body;
        use axum::http::Request;
        use axum::routing::post;
        use tower::ServiceExt;

        fn app() -> Router {
            let public_url = PublicUrl::parse("https://adunata.example.org/").unwrap();
            with_origin_check(
                Router::new().route(
                    "/api/things",
                    post(|| async { "changed" }).get(|| async { "read" }),
                ),
                &public_url,
            )
        }

        async fn status(method: &str, origin: Option<&str>) -> StatusCode {
            let mut request = Request::builder().method(method).uri("/api/things");
            if let Some(origin) = origin {
                request = request.header(header::ORIGIN, origin);
            }
            app()
                .oneshot(request.body(Body::empty()).unwrap())
                .await
                .unwrap()
                .status()
        }

        #[tokio::test]
        async fn request_from_another_origin() {
            assert_eq!(
                status("POST", Some("https://evil.example.org")).await,
                StatusCode::FORBIDDEN
            );
            assert_eq!(
                status("POST", Some("https://sub.adunata.example.org")).await,
                StatusCode::FORBIDDEN
            );
            assert_eq!(status("POST", Some("null")).await, StatusCode::FORBIDDEN);
        }

        #[tokio::test]
        async fn request_from_the_public_origin() {
            assert_eq!(
                status("POST", Some("https://adunata.example.org")).await,
                StatusCode::OK
            );
        }

        #[tokio::test]
        async fn request_without_an_origin() {
            assert_eq!(status("POST", None).await, StatusCode::OK);
        }

        #[tokio::test]
        async fn reading_from_another_origin() {
            assert_eq!(
                status("GET", Some("https://evil.example.org")).await,
                StatusCode::OK
            );
        }
    }
}
