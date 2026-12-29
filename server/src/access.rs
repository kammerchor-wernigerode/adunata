use std::net::IpAddr;
use std::time::SystemTime;

use access_adapters::{
    RosterMembers, SignInLimiter, SignInMails, Tables, Texts, WaitingSignInMails, Wiring,
};
use access_application::{
    Applicant, Clock, FirstOrganizer, LimitPerAddress, NotAdmitted, Person, Secret, Secrets,
};
use axum::http::request::Parts;
use axum::response::Response;
use fluent_bundle::FluentArgs;
use roster_adapters::{Database, MemberInput};
use roster_application::OrganizerProof;
use sqlx::PgPool;
use use_case::Failure;

use crate::api::AppState;
use crate::configuration::{self, PublicUrl};
use crate::participation::Settings;
use crate::roster::{Catalogs, Receivers};
use crate::{localization, secret};

pub struct SystemSecrets;

impl Secrets for SystemSecrets {
    fn create(&self) -> Result<Secret, Failure> {
        let text = secret::try_generate()?;
        Ok(Secret {
            hash: secret::hash(&text),
            text,
        })
    }

    fn hash(&self, secret: &str) -> Vec<u8> {
        secret::hash(secret)
    }
}

pub struct SystemClock;

impl Clock for SystemClock {
    fn now(&self) -> SystemTime {
        SystemTime::now()
    }
}

pub type Members = RosterMembers<roster_adapters::Tables, Receivers>;

pub fn members(settings: &Settings) -> Members {
    let events = Receivers::new(settings.clone());
    RosterMembers::new(roster_adapters::Tables, events, to_roster)
}

fn to_roster(applicant: &Applicant) -> Result<roster_application::Applicant, NotAdmitted> {
    let input = MemberInput {
        first_name: applicant.first_name.clone(),
        last_name: applicant.last_name.clone(),
        mail: applicant.mail.clone(),
        language: applicant.language.clone(),
    };
    roster_adapters::applicant(&input, &Catalogs).map_err(|errors| {
        let fields: Vec<String> = errors.into_iter().map(|error| error.field).collect();
        NotAdmitted(format!("invalid {}", fields.join(", ")))
    })
}

impl Texts for Catalogs {
    fn text(&self, language: &str, id: &str, values: &[(&str, &str)]) -> String {
        let mut args = FluentArgs::new();
        for (name, value) in values {
            args.set(*name, *value);
        }
        localization::localizer().message(language, id, &args)
    }
}

type Mails = SignInMails<delivery_adapters::Tables, Catalogs>;

type WaitingMails = WaitingSignInMails<delivery_adapters::Tables>;

pub fn waiting_mails() -> WaitingMails {
    WaitingSignInMails {
        messages: delivery_adapters::Tables,
    }
}

fn sign_in_link(public_url: &PublicUrl, secret: &str) -> String {
    public_url.link(&format!("/sign-in#{secret}"))
}

impl Wiring for AppState {
    type Transactions = Database;
    type Members = Members;
    type Mails = Mails;
    type WaitingMails = WaitingMails;
    type Secrets = SystemSecrets;
    type Clock = SystemClock;

    fn transactions(&self) -> Database {
        Database::new(self.pool.clone())
    }

    fn members(&self) -> Members {
        members(&self.participation())
    }

    fn mails(&self) -> Mails {
        let changeable = self.current.last();
        SignInMails {
            messages: delivery_adapters::Tables,
            texts: Catalogs,
            sign_in_page: self.public_url.link("/sign-in"),
            privacy_notice: changeable.legal_links.privacy,
            imprint: changeable.legal_links.imprint,
            ensemble_name: changeable.ensemble_name,
            local_mode: self.local_mode,
        }
    }

    fn waiting_mails(&self) -> WaitingMails {
        waiting_mails()
    }

    fn secrets(&self) -> SystemSecrets {
        SystemSecrets
    }

    fn clock(&self) -> SystemClock {
        SystemClock
    }

    fn limit_per_address(&self) -> LimitPerAddress {
        if self.local_mode {
            LimitPerAddress::Lifted
        } else {
            LimitPerAddress::Applies
        }
    }

    fn limiter(&self) -> &SignInLimiter {
        &self.sign_in_limiter
    }

    fn trusts_proxy(&self, address: IpAddr) -> bool {
        self.trusted_proxies
            .iter()
            .any(|network| network.contains(address))
    }

    fn http_port(&self) -> Option<u16> {
        self.public_url.http_port()
    }
}

impl roster_adapters::OrganizerCheck for AppState {
    async fn organizer(&self, parts: &mut Parts) -> Result<OrganizerProof, Response> {
        access_adapters::check(parts, self)
            .await
            .map(|_| OrganizerProof::issued_by_access())
    }
}

/// Creates the first organizer from the settings if the instance has no active organizer yet.
pub async fn ensure_first_organizer(
    pool: &PgPool,
    first: Option<&configuration::FirstOrganizer>,
    language: &str,
    settings: &Settings,
) -> Result<FirstOrganizer, Failure> {
    let first = first.map(|first| Applicant {
        mail: first.mail.clone(),
        first_name: first.first_name.clone(),
        last_name: first.last_name.clone(),
        language: language.to_owned(),
    });
    access_application::ensure_first_organizer(
        &Database::new(pool.clone()),
        &Tables,
        &members(settings),
        first.as_ref(),
    )
    .await?
    .map_err(Failure::new)
}

pub async fn make_organizer(
    pool: &PgPool,
    applicant: &Applicant,
    settings: &Settings,
) -> Result<Person, Failure> {
    access_application::make_organizer(
        &Database::new(pool.clone()),
        &Tables,
        &members(settings),
        applicant,
    )
    .await?
    .map_err(Failure::new)
}

/// The member that local mode makes first organizer when the settings name none.
pub fn local_organizer() -> configuration::FirstOrganizer {
    configuration::FirstOrganizer {
        mail: "organizer@example.org".to_owned(),
        first_name: "Ada".to_owned(),
        last_name: "Lovelace".to_owned(),
    }
}

/// Creates a sign-in link for the oldest active organizer, for a run in local mode. It sends no mail and ignores the limit per address, so frequent restarts keep working.
pub async fn local_sign_in_link(pool: &PgPool, settings: &Settings) -> Result<String, Failure> {
    let secret = access_application::create_local_link(
        &Database::new(pool.clone()),
        &Tables,
        &members(settings),
        &SystemSecrets,
        &SystemClock,
    )
    .await?
    .ok_or(sqlx::Error::RowNotFound)?;
    Ok(sign_in_link(&settings.public_url, &secret))
}

/// Deletes sessions that have ended and sign-in links that are used or expired.
pub async fn delete_expired(pool: &PgPool) -> Result<(), Failure> {
    access_application::delete_expired(&Database::new(pool.clone()), &Tables, &SystemClock).await
}

#[cfg(test)]
pub mod testing {
    use access_application::Applicant;
    use sqlx::PgPool;

    use crate::{api, secret};

    /// Starts a session for a member and returns the `Cookie` header that carries it for an instance at `https://adunata.example.org`.
    pub async fn session_cookie(pool: &PgPool, member_id: i64) -> String {
        let secret = secret::generate();
        sqlx::query("INSERT INTO access.sessions (member_id, secret_hash, expires_at) VALUES ($1, $2, now() + interval '14 days')")
            .bind(member_id)
            .bind(secret::hash(&secret))
            .execute(pool)
            .await
            .unwrap();
        format!("__Host-adunata_session={secret}")
    }

    pub async fn make_organizer(
        pool: &PgPool,
        mail: &str,
        first_name: &str,
        last_name: &str,
        language: &str,
    ) -> i64 {
        let applicant = Applicant {
            mail: mail.to_owned(),
            first_name: first_name.to_owned(),
            last_name: last_name.to_owned(),
            language: language.to_owned(),
        };
        super::make_organizer(pool, &applicant, &api::testing::settings())
            .await
            .unwrap()
            .id
            .0
    }

    /// Stores an active organizer named Root Organizer and returns the member's id with a session cookie.
    pub async fn signed_in_organizer(pool: &PgPool) -> (i64, String) {
        let id = make_organizer(pool, "root@example.org", "Root", "Organizer", "en").await;
        (id, session_cookie(pool, id).await)
    }
}

#[cfg(test)]
mod tests {
    use std::net::SocketAddr;

    use axum::Router;
    use axum::extract::ConnectInfo;
    use axum::http::{Request, StatusCode, header};
    use roster_application::MemberId;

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
        assert_eq!(
            origin("http://[fd00:0:0:0:0:0:0:1]:8080"),
            "http://[fd00::1]:8080"
        );
    }

    mod sign_in {
        use super::*;
        use crate::configuration::LegalLinks;
        use delivery_application::NewMessage;

        fn organizer() -> Person {
            Person {
                id: MemberId(5),
                first_name: "Ada".to_owned(),
                last_name: "Lovelace".to_owned(),
                mail: "ada@example.org".to_owned(),
                language: "de".to_owned(),
                active: true,
            }
        }

        const LINK: &str = "https://adunata.example.org/sign-in#abc";

        fn sign_in_mail(
            person: &Person,
            ensemble_name: Option<&str>,
            legal_links: LegalLinks,
        ) -> NewMessage {
            SignInMails {
                messages: delivery_adapters::Tables,
                texts: Catalogs,
                sign_in_page: String::new(),
                privacy_notice: legal_links.privacy,
                imprint: legal_links.imprint,
                ensemble_name: ensemble_name.map(str::to_owned),
                local_mode: false,
            }
            .message(person, LINK, SystemTime::UNIX_EPOCH)
        }

        #[test]
        fn content_of_the_sign_in_mail() {
            let html = sign_in_mail(&organizer(), None, LegalLinks::default()).html;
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
            for (language, preheader) in [
                ("en", "The link works for one hour and only once."),
                ("de", "Der Link gilt eine Stunde und funktioniert einmal."),
            ] {
                let mut organizer = organizer();
                organizer.language = language.to_owned();
                for ensemble_name in [None, Some("Vocal Ensemble Lindenhall")] {
                    let mail = sign_in_mail(&organizer, ensemble_name, LegalLinks::default());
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
            let text = sign_in_mail(&organizer(), None, LegalLinks::default()).text;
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
            let mail = sign_in_mail(
                &organizer,
                Some("Vocal Ensemble Lindenhall"),
                LegalLinks::default(),
            );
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
        }

        #[test]
        fn sign_in_mail_without_the_name_of_the_ensemble() {
            let mut organizer = organizer();
            organizer.language = "en".to_owned();
            let mail = sign_in_mail(&organizer, None, LegalLinks::default());
            assert_eq!(mail.subject, "Your sign-in link for Adunata");
            assert!(
                mail.html.contains(">Sign in to Adunata</a>"),
                "{}",
                mail.html
            );
        }

        #[test]
        fn sign_in_mail_ends_with_the_legal_links() {
            let legal = LegalLinks {
                privacy: Some("https://ensemble.example.org/privacy".to_owned()),
                imprint: Some("https://ensemble.example.org/imprint".to_owned()),
            };
            let mail = sign_in_mail(&organizer(), None, legal);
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

        mod integration {
            use super::*;
            use crate::api;
            use crate::database::testing::{fresh_database, until_requests_wait};
            use access_application::Members as _;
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
                            "WITH member AS (INSERT INTO roster.members (first_name, last_name, mail, language) VALUES ('Ada', 'Lovelace', 'ada@example.org', 'de') RETURNING id) INSERT INTO access.organizers (member_id) SELECT id FROM member RETURNING member_id",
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
                    "SELECT text_body FROM delivery.messages ORDER BY id DESC LIMIT 1",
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
                    sqlx::query("UPDATE roster.members SET language = $1")
                        .bind(language)
                        .execute(&pool)
                        .await
                        .unwrap();
                    request_link(&pool, "ada@example.org").await;
                    let (subject, html): (String, String) = sqlx::query_as(
                        "SELECT subject, html_body FROM delivery.messages ORDER BY id DESC LIMIT 1",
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
            async fn sign_in_mail_carries_the_name_of_the_ensemble() {
                let database = fresh_database().await;
                let pool = database.pool();
                organizer(&pool).await;
                crate::settings::testing::set(
                    &pool,
                    "ensemble.name",
                    Some("Vocal Ensemble Lindenhall"),
                )
                .await;
                let state = api::testing::state(pool.clone());
                let request = Request::post("/api/sign-in-requests")
                    .header(header::CONTENT_TYPE, "application/json")
                    .body(Body::from(json!({ "mail": "ada@example.org" }).to_string()))
                    .unwrap();
                assert_eq!(call(state, request).await.status(), StatusCode::ACCEPTED);
                let (text, html): (String, String) =
                    sqlx::query_as("SELECT text_body, html_body FROM delivery.messages")
                        .fetch_one(&pool)
                        .await
                        .unwrap();
                assert!(text.starts_with("Vocal Ensemble Lindenhall\n\n"), "{text}");
                assert!(html.contains(">Vocal Ensemble Lindenhall</p>"), "{html}");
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
                let text: String = sqlx::query_scalar("SELECT text_body FROM delivery.messages")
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
                assert_eq!(
                    count(&pool, "SELECT count(*) FROM access.sessions").await,
                    1
                );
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
                assert_eq!(
                    count(&pool, "SELECT count(*) FROM access.sessions").await,
                    0
                );
                assert_eq!(
                    count(
                        &pool,
                        "SELECT count(*) FROM access.sign_in_links WHERE used_at IS NULL"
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
                sqlx::query(
                    "UPDATE access.sign_in_links SET expires_at = now() - interval '1 second'",
                )
                .execute(&pool)
                .await
                .unwrap();
                assert_eq!(
                    redeem(api::testing::state(pool.clone()), &secret)
                        .await
                        .status(),
                    StatusCode::UNAUTHORIZED
                );
                assert_eq!(
                    count(&pool, "SELECT count(*) FROM access.sessions").await,
                    0
                );
            }

            #[tokio::test]
            async fn link_expires_one_hour_after_sending() {
                let database = fresh_database().await;
                let pool = database.pool();
                organizer(&pool).await;
                request_link(&pool, "ada@example.org").await;
                let seconds: f64 = sqlx::query_scalar(
                    "SELECT EXTRACT(EPOCH FROM expires_at - created_at)::float8 FROM access.sign_in_links",
                )
                .fetch_one(&pool)
                .await
                .unwrap();
                assert!((seconds - 3600.0).abs() < 1.0, "{seconds}");
            }

            #[tokio::test]
            async fn sign_in_mail_expires_together_with_its_link() {
                let database = fresh_database().await;
                let pool = database.pool();
                organizer(&pool).await;
                request_link(&pool, "ada@example.org").await;
                let (mail, link): (Option<time::OffsetDateTime>, time::OffsetDateTime) =
                    sqlx::query_as("SELECT message.expires_at, link.expires_at FROM delivery.messages message, access.sign_in_links link")
                        .fetch_one(&pool)
                        .await
                        .unwrap();
                assert_eq!(mail, Some(link));
            }

            #[tokio::test]
            async fn unknown_address() {
                let database = fresh_database().await;
                let pool = database.pool();
                organizer(&pool).await;
                sqlx::query("INSERT INTO roster.members (first_name, last_name, mail, language) VALUES ('Clara', 'Schumann', 'clara@example.org', 'de')")
                            .execute(&pool)
                            .await
                            .unwrap();
                for mail in ["nobody@example.org", "clara@example.org"] {
                    assert_eq!(request_link(&pool, mail).await, StatusCode::ACCEPTED);
                }
                assert_eq!(
                    count(&pool, "SELECT count(*) FROM delivery.messages").await,
                    0
                );
                assert_eq!(
                    count(&pool, "SELECT count(*) FROM access.sign_in_links").await,
                    0
                );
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
                assert_eq!(
                    count(&pool, "SELECT count(*) FROM access.sessions").await,
                    0
                );
            }

            #[tokio::test]
            async fn session_expires() {
                let database = fresh_database().await;
                let pool = database.pool();
                let (state, cookie) = signed_in(&pool).await;
                sqlx::query("UPDATE access.sessions SET expires_at = now() - interval '1 minute'")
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
                            "SELECT EXTRACT(EPOCH FROM expires_at - now())::float8 / 86400 FROM access.sessions",
                        )
                        .fetch_one(&pool)
                        .await
                        .unwrap();
                assert!((days - 14.0).abs() < 0.001, "{days}");
            }

            #[tokio::test]
            async fn ended_sessions_and_used_links_are_gone() {
                let database = fresh_database().await;
                let pool = database.pool();
                let (organizer, _) = testing::signed_in_organizer(&pool).await;
                testing::session_cookie(&pool, organizer).await;
                sqlx::query("UPDATE access.sessions SET expires_at = now() - interval '1 second' WHERE id = (SELECT min(id) FROM access.sessions)").execute(&pool).await.unwrap();
                for (expires, used) in [
                    ("now() + interval '1 hour'", "NULL"),
                    ("now() + interval '1 hour'", "now()"),
                    ("now() - interval '1 second'", "NULL"),
                ] {
                    sqlx::query(sqlx::AssertSqlSafe(format!("INSERT INTO access.sign_in_links (member_id, secret_hash, created_at, expires_at, used_at) VALUES ($1, gen_random_uuid()::text::bytea, now(), {expires}, {used})")))
                .bind(organizer)
                .execute(&pool)
                .await
                .unwrap();
                }
                delete_expired(&pool).await.unwrap();
                let (sessions, links): (i64, i64) = sqlx::query_as(
            "SELECT (SELECT count(*) FROM access.sessions), (SELECT count(*) FROM access.sign_in_links)",
        )
        .fetch_one(&pool)
        .await
        .unwrap();
                assert_eq!((sessions, links), (1, 1));
            }

            #[tokio::test]
            async fn hourly_run_leaves_rows_that_another_action_holds_to_the_next_run() {
                let database = fresh_database().await;
                let pool = database.pool();
                let (root, _) = testing::signed_in_organizer(&pool).await;
                testing::session_cookie(&pool, root).await;
                for _ in 0..2 {
                    request_link(&pool, "root@example.org").await;
                }
                for table in ["sessions", "sign_in_links"] {
                    let end = format!(
                        "UPDATE access.{table} SET expires_at = now() - interval '1 second'"
                    );
                    sqlx::query(sqlx::AssertSqlSafe(end))
                        .execute(&pool)
                        .await
                        .unwrap();
                }
                let left = "SELECT (SELECT count(*) FROM access.sessions), (SELECT count(*) FROM access.sign_in_links)";
                let mut holder = pool.begin().await.unwrap();
                for table in ["sessions", "sign_in_links"] {
                    let hold = format!(
                        "SELECT 1 FROM access.{table} WHERE id = (SELECT min(id) FROM access.{table}) FOR UPDATE"
                    );
                    sqlx::query(sqlx::AssertSqlSafe(hold))
                        .execute(&mut *holder)
                        .await
                        .unwrap();
                }
                tokio::time::timeout(std::time::Duration::from_secs(5), delete_expired(&pool))
                    .await
                    .expect("the hourly run must not wait for rows that another action holds")
                    .unwrap();
                let rows: (i64, i64) = sqlx::query_as(left).fetch_one(&pool).await.unwrap();
                assert_eq!(rows, (1, 1));
                holder.rollback().await.unwrap();
                delete_expired(&pool).await.unwrap();
                let rows: (i64, i64) = sqlx::query_as(left).fetch_one(&pool).await.unwrap();
                assert_eq!(rows, (0, 0));
            }

            #[tokio::test]
            async fn role_revoked() {
                let database = fresh_database().await;
                let pool = database.pool();
                let (state, cookie) = signed_in(&pool).await;
                assert_eq!(session_status(state.clone(), &cookie).await, StatusCode::OK);
                sqlx::query("DELETE FROM access.organizers")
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
                sqlx::query("UPDATE roster.members SET active = false")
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
                count(pool, "SELECT count(*) FROM access.sign_in_links").await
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
                assert_eq!(
                    count(&pool, "SELECT count(*) FROM delivery.messages").await,
                    3
                );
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
                assert_eq!(
                    count(&pool, "SELECT count(*) FROM delivery.messages").await,
                    4
                );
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

            fn answer_fields(records: &[Value]) -> &Value {
                assert_eq!(records.len(), 1, "{records:?}");
                &records[0]["fields"]
            }

            async fn body_of(response: HttpResponse<Body>) -> String {
                let bytes = to_bytes(response.into_body(), usize::MAX).await.unwrap();
                String::from_utf8(bytes.to_vec()).unwrap()
            }

            #[tokio::test]
            async fn two_sign_ins_with_one_link_at_the_same_time_start_one_session() {
                let database = fresh_database().await;
                let pool = database.pool();
                organizer(&pool).await;
                request_link(&pool, "ada@example.org").await;
                let secret = link_secret(&pool).await;
                let mut holding = pool.begin().await.unwrap();
                sqlx::query("SELECT 1 FROM access.sign_in_links FOR UPDATE")
                    .execute(&mut *holding)
                    .await
                    .unwrap();
                let click = || {
                    let state = api::testing::state(pool.clone());
                    let secret = secret.clone();
                    tokio::spawn(async move { redeem(state, &secret).await.status() })
                };
                let (first, second) = (click(), click());
                until_requests_wait(&pool, 2).await;
                holding.rollback().await.unwrap();
                let mut statuses = [first.await.unwrap(), second.await.unwrap()];
                statuses.sort();
                assert_eq!(statuses, [StatusCode::CREATED, StatusCode::UNAUTHORIZED]);
                assert_eq!(
                    count(&pool, "SELECT count(*) FROM access.sessions").await,
                    1
                );
            }

            #[tokio::test]
            async fn a_sign_in_and_the_deletion_of_its_member_do_not_block_each_other() {
                let database = fresh_database().await;
                let pool = database.pool();
                let ada = organizer(&pool).await;
                let (_, cookie) = testing::signed_in_organizer(&pool).await;
                request_link(&pool, "ada@example.org").await;
                let secret = link_secret(&pool).await;
                let mut holding = pool.begin().await.unwrap();
                sqlx::query("SELECT 1 FROM access.sign_in_links FOR UPDATE")
                    .execute(&mut *holding)
                    .await
                    .unwrap();
                let state = api::testing::state(pool.clone());
                let signing_in = tokio::spawn({
                    let state = state.clone();
                    async move { redeem(state, &secret).await.status() }
                });
                until_requests_wait(&pool, 1).await;
                let deletion = Request::delete(format!("/api/members/{ada}"))
                    .header(header::COOKIE, cookie)
                    .body(Body::empty())
                    .unwrap();
                let deleting = tokio::spawn(async move { call(state, deletion).await.status() });
                until_requests_wait(&pool, 2).await;
                holding.rollback().await.unwrap();
                assert_eq!(signing_in.await.unwrap(), StatusCode::CREATED);
                assert_eq!(deleting.await.unwrap(), StatusCode::NO_CONTENT);
            }

            #[tokio::test]
            async fn a_sign_in_that_ends_during_the_loss_of_the_role_leaves_no_session() {
                let database = fresh_database().await;
                let pool = database.pool();
                let ada = organizer(&pool).await;
                testing::signed_in_organizer(&pool).await;
                request_link(&pool, "ada@example.org").await;
                sqlx::query("DELETE FROM access.sessions")
                    .execute(&pool)
                    .await
                    .unwrap();
                let mut signing_in = pool.begin().await.unwrap();
                for statement in [
                    "UPDATE access.sign_in_links SET used_at = now()",
                    "INSERT INTO access.sessions (member_id, secret_hash, expires_at) SELECT member_id, '\\x01', now() + interval '14 days' FROM access.sign_in_links",
                ] {
                    sqlx::query(statement)
                        .execute(&mut *signing_in)
                        .await
                        .unwrap();
                }
                let losing = tokio::spawn({
                    let pool = pool.clone();
                    async move {
                        let mut transaction = pool.begin().await.unwrap();
                        access_application::take_role_in(
                            &Tables,
                            &members(&api::testing::settings()),
                            &mut *transaction,
                            MemberId(ada),
                        )
                        .await
                        .unwrap()
                        .unwrap();
                        transaction.commit().await.unwrap();
                    }
                });
                until_requests_wait(&pool, 1).await;
                signing_in.commit().await.unwrap();
                losing.await.unwrap();
                assert_eq!(
                    count(&pool, "SELECT count(*) FROM access.sessions").await,
                    0
                );
            }

            #[tokio::test]
            async fn roster_answers_for_active_and_inactive_members() {
                let database = fresh_database().await;
                let pool = database.pool();
                let ada = MemberId(organizer(&pool).await);
                let ben: i64 = sqlx::query_scalar("INSERT INTO roster.members (first_name, last_name, mail, language, active) VALUES ('Ben', 'Adler', 'ben@example.org', 'de', false) RETURNING id")
                    .fetch_one(&pool)
                    .await
                    .unwrap();
                let members = members(&api::testing::settings());
                let mut connection = pool.acquire().await.unwrap();
                for (id, active) in [(ada, true), (MemberId(ben), false)] {
                    let person = members.person(&mut connection, id).await.unwrap().unwrap();
                    let held = members.hold_person(&mut connection, id).await.unwrap();
                    assert_eq!((person.id, person.active), (id, active));
                    assert_eq!(held, Some(person));
                }
                let active = members
                    .active_among(&mut connection, &[MemberId(ben), ada, MemberId(999)])
                    .await
                    .unwrap();
                assert_eq!(active, [ada]);
            }

            #[tokio::test]
            async fn an_admission_with_an_invalid_mail_address_stores_nobody() {
                let database = fresh_database().await;
                let pool = database.pool();
                let applicant = Applicant {
                    mail: "no address".to_owned(),
                    first_name: "Ada".to_owned(),
                    last_name: "Lovelace".to_owned(),
                    language: "de".to_owned(),
                };
                let refused = make_organizer(&pool, &applicant, &api::testing::settings())
                    .await
                    .unwrap_err();
                assert_eq!(refused.to_string(), "invalid mail");
                assert_eq!(count(&pool, "SELECT count(*) FROM roster.members").await, 0);
            }

            #[tokio::test]
            async fn a_failed_request_for_a_link_answers_like_an_unknown_address_and_is_logged() {
                let database = fresh_database().await;
                let pool = database.pool();
                organizer(&pool).await;
                sqlx::raw_sql("CREATE FUNCTION refuse_link() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'no link for ada@example.org'; END $$; CREATE TRIGGER refuse_link BEFORE INSERT ON access.sign_in_links FOR EACH ROW EXECUTE FUNCTION refuse_link();")
                    .execute(&pool)
                    .await
                    .unwrap();
                let answer = |mail: &str| {
                    let request = Request::post("/api/sign-in-requests")
                        .header(header::CONTENT_TYPE, "application/json")
                        .body(Body::from(json!({ "mail": mail }).to_string()))
                        .unwrap();
                    crate::test_logs::logged_while(call(api::testing::state(pool.clone()), request))
                };
                let (failed, records) = answer("ada@example.org").await;
                let (unknown, _) = answer("nobody@example.org").await;
                assert_eq!(failed.status(), StatusCode::ACCEPTED);
                assert_eq!(failed.headers(), unknown.headers());
                assert_eq!(body_of(failed).await, body_of(unknown).await);

                let fields = answer_fields(&records);
                assert_eq!(fields["use_case"], "request a sign-in link");
                assert_eq!(fields["error_id"].as_str().unwrap().len(), 16);
                assert!(!records[0].to_string().contains("ada@"), "{records:?}");
                assert_eq!(links(&pool).await, 0);
                assert_eq!(
                    count(&pool, "SELECT count(*) FROM delivery.messages").await,
                    0
                );
            }

            #[tokio::test]
            async fn a_check_of_a_session_that_fails_answers_with_an_identifier_on_every_route() {
                let database = fresh_database().await;
                let pool = database.pool();
                let (state, cookie) = signed_in(&pool).await;
                sqlx::query("DROP TABLE access.sessions")
                    .execute(&pool)
                    .await
                    .unwrap();
                for (path, use_case) in [
                    ("/api/session", "read the current session"),
                    ("/api/sections", "check a session"),
                    ("/api/gatherings", "check a session"),
                ] {
                    let request = Request::get(path)
                        .header(header::COOKIE, &cookie)
                        .body(Body::empty())
                        .unwrap();
                    let (response, records) =
                        crate::test_logs::logged_while(call(state.clone(), request)).await;
                    assert_eq!(
                        response.status(),
                        StatusCode::INTERNAL_SERVER_ERROR,
                        "{path}"
                    );
                    let fields = answer_fields(&records);
                    assert_eq!(fields["use_case"], use_case, "{path}");
                    let body: Value = serde_json::from_str(&body_of(response).await).unwrap();
                    assert_eq!(fields["error_id"], body, "{path}");
                }
            }

            #[tokio::test]
            async fn a_sign_in_is_logged_once_without_address_and_secret() {
                let database = fresh_database().await;
                let pool = database.pool();
                organizer(&pool).await;
                request_link(&pool, "ada@example.org").await;
                let secret = link_secret(&pool).await;
                let state = api::testing::state(pool.clone());
                let (_, records) = crate::test_logs::logged_while(redeem(state, &secret)).await;
                let fields = answer_fields(&records);
                assert_eq!(fields["use_case"], "sign in");
                assert_eq!(fields["status"], 201);
                let entry = records[0].to_string();
                assert!(
                    !entry.contains(&secret) && !entry.contains("ada@"),
                    "{entry}"
                );
            }

            #[tokio::test]
            async fn a_request_without_a_session_and_one_beyond_the_limit_are_logged_once() {
                let database = fresh_database().await;
                let pool = database.pool();
                let state = api::testing::state(pool.clone());
                let (status, records) =
                    crate::test_logs::logged_while(session_status(state.clone(), "none=1")).await;
                assert_eq!(status, StatusCode::UNAUTHORIZED);
                let fields = answer_fields(&records);
                assert_eq!(fields["use_case"], "read the current session");
                assert_eq!(fields["status"], 401);

                for _ in 0..20 {
                    request_from(&state, "203.0.113.7", None, "nobody@example.org").await;
                }
                let (_, records) = crate::test_logs::logged_while(request_from(
                    &state,
                    "203.0.113.7",
                    None,
                    "ada@example.org",
                ))
                .await;
                let fields = answer_fields(&records);
                assert_eq!(fields["use_case"], "request a sign-in link");
                assert_eq!(fields["status"], 202);
                let entry = records[0].to_string();
                assert!(
                    !entry.contains("ada@") && !entry.contains("203.0.113.7"),
                    "{entry}"
                );
            }

            fn ada() -> configuration::FirstOrganizer {
                configuration::FirstOrganizer {
                    mail: "ada@example.org".to_owned(),
                    first_name: "Ada".to_owned(),
                    last_name: "Lovelace".to_owned(),
                }
            }

            async fn organizers(pool: &PgPool) -> Vec<(String, String)> {
                sqlx::query_as(
                    "SELECT members.mail, members.language FROM roster.members JOIN access.organizers ON organizers.member_id = members.id WHERE members.active ORDER BY members.id",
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
                    ensure_first_organizer(&pool, Some(&ada()), "de", &api::testing::settings())
                        .await
                        .unwrap();
                assert_eq!(outcome, FirstOrganizer::Created);
                assert_eq!(
                    organizers(&pool).await,
                    vec![("ada@example.org".to_owned(), "de".to_owned())]
                );
            }

            #[tokio::test]
            async fn instance_without_any_organizer() {
                let database = fresh_database().await;
                let pool = database.pool();
                let outcome = ensure_first_organizer(&pool, None, "de", &api::testing::settings())
                    .await
                    .unwrap();
                assert_eq!(outcome, FirstOrganizer::NobodyCanSignIn);
                assert_eq!(organizers(&pool).await, Vec::new());
            }

            #[tokio::test]
            async fn instance_already_has_an_organizer() {
                let database = fresh_database().await;
                let pool = database.pool();
                sqlx::query("WITH member AS (INSERT INTO roster.members (first_name, last_name, mail, language) VALUES ('Clara', 'Schumann', 'clara@example.org', 'en') RETURNING id) INSERT INTO access.organizers (member_id) SELECT id FROM member")
                            .execute(&pool)
                            .await
                            .unwrap();
                let outcome =
                    ensure_first_organizer(&pool, Some(&ada()), "de", &api::testing::settings())
                        .await
                        .unwrap();
                assert_eq!(outcome, FirstOrganizer::AlreadyPresent);
                assert_eq!(
                    organizers(&pool).await,
                    vec![("clara@example.org".to_owned(), "en".to_owned())]
                );
                assert_eq!(count(&pool, "SELECT count(*) FROM roster.members").await, 1);
            }

            fn localhost() -> Settings {
                api::testing::settings_at("http://localhost:8080")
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
                sqlx::query("WITH member AS (INSERT INTO roster.members (first_name, last_name, mail, language, active) VALUES ('Clara', 'Schumann', 'clara@example.org', 'en', false) RETURNING id) INSERT INTO access.organizers (member_id) SELECT id FROM member")
                            .execute(&pool)
                            .await
                            .unwrap();
                organizer(&pool).await;
                sqlx::query("WITH member AS (INSERT INTO roster.members (first_name, last_name, mail, language) VALUES ('Grace', 'Hopper', 'grace@example.org', 'en') RETURNING id) INSERT INTO access.organizers (member_id) SELECT id FROM member")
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
                assert_eq!(body["firstName"], "Ada");
                assert_eq!(
                    count(&pool, "SELECT count(*) FROM delivery.messages").await,
                    0
                );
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
                sqlx::query("WITH member AS (INSERT INTO roster.members (first_name, last_name, mail, language, active) VALUES ('Clara', 'Schumann', 'clara@example.org', 'en', false) RETURNING id) INSERT INTO access.organizers (member_id) SELECT id FROM member")
                            .execute(&pool)
                            .await
                            .unwrap();
                testing::make_organizer(&pool, "CLARA@example.org", "C", "S", "de").await;
                testing::make_organizer(&pool, "new@example.org", "New", "Organizer", "de").await;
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
            async fn session_over_http() {
                let database = fresh_database().await;
                let pool = database.pool();
                organizer(&pool).await;
                request_link(&pool, "ada@example.org").await;
                let state = AppState {
                    public_url: PublicUrl::parse("http://adunata.example.org:8080").unwrap(),
                    ..api::testing::state(pool.clone())
                };
                let response = redeem(state.clone(), &link_secret(&pool).await).await;
                let set_cookie = response.headers()[header::SET_COOKIE].to_str().unwrap();
                assert!(set_cookie.contains("HttpOnly"), "{set_cookie}");
                assert!(set_cookie.contains("SameSite=Strict"), "{set_cookie}");
                assert!(!set_cookie.contains("Secure"), "{set_cookie}");
                let cookie = cookie_of(&response);
                assert_eq!(session_status(state.clone(), &cookie).await, StatusCode::OK);

                let request = Request::delete("/api/session")
                    .header(header::COOKIE, &cookie)
                    .body(Body::empty())
                    .unwrap();
                let response = call(state.clone(), request).await;
                assert_eq!(cookie_of(&response), "adunata_session_8080=");
                let set_cookie = response.headers()[header::SET_COOKIE].to_str().unwrap();
                assert!(set_cookie.contains("Max-Age=0"), "{set_cookie}");
                assert!(!set_cookie.contains("Secure"), "{set_cookie}");
                assert_eq!(
                    session_status(state, &cookie).await,
                    StatusCode::UNAUTHORIZED
                );
            }

            #[tokio::test]
            async fn instances_on_one_host_keep_separate_sessions() {
                let database = fresh_database().await;
                let pool = database.pool();
                organizer(&pool).await;
                request_link(&pool, "ada@example.org").await;
                let first = AppState {
                    public_url: PublicUrl::parse("http://choir.example.org:8081").unwrap(),
                    ..api::testing::state(pool.clone())
                };
                let second = AppState {
                    public_url: PublicUrl::parse("http://choir.example.org:8082").unwrap(),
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
            access_adapters::with_origin_check(
                Router::new().route(
                    "/api/things",
                    post(|| async { "changed" }).get(|| async { "read" }),
                ),
                public_url.origin(),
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
