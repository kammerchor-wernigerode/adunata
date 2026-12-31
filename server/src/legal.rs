use axum::Json;
use axum::extract::State;
use serde::Serialize;
use utoipa::ToSchema;
use utoipa_axum::router::OpenApiRouter;
use utoipa_axum::routes;

use crate::api::AppState;

/// Addresses of the privacy notice and the imprint that every page links, the contact mail address and the name of the ensemble of the instance. A missing value means that no source sets one.
#[derive(Debug, PartialEq, Eq, Serialize, ToSchema)]
#[serde(rename_all = "camelCase")]
pub struct LegalLinks {
    #[serde(skip_serializing_if = "Option::is_none")]
    pub privacy_url: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub imprint_url: Option<String>,
    /// Mail address the page of an invalid personal link names as contact.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub contact_mail: Option<String>,
    /// Name of the ensemble. Header and browser tab show it in place of the product name, and mails show it above their content and in the subject of the sign-in mail.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub ensemble_name: Option<String>,
}

pub fn router() -> OpenApiRouter<AppState> {
    OpenApiRouter::new().routes(routes!(legal_links))
}

#[utoipa::path(
    get,
    path = "/api/legal-links",
    responses((status = 200, description = "Links every page shows", body = LegalLinks))
)]
async fn legal_links(State(state): State<AppState>) -> Json<LegalLinks> {
    let changeable = state.current.last();
    Json(LegalLinks {
        privacy_url: changeable.legal_links.privacy,
        imprint_url: changeable.legal_links.imprint,
        contact_mail: changeable.contact_mail.map(|mail| mail.to_string()),
        ensemble_name: changeable.ensemble_name,
    })
}

#[cfg(test)]
mod integration {
    use axum::body::{Body, to_bytes};
    use axum::http::Request;
    use serde_json::{Value, json};
    use tower::ServiceExt;

    use crate::api;
    use crate::configuration::GivenSettings;
    use crate::settings::testing::current;

    async fn get_without_a_database(stored: &[(&str, &str)]) -> Value {
        let pool = sqlx::PgPool::connect_lazy("postgres://localhost").unwrap();
        pool.close().await;
        let state = api::AppState {
            current: current(GivenSettings::default(), stored),
            ..api::testing::state(pool)
        };
        let response = api::router(state)
            .oneshot(
                Request::get("/api/legal-links")
                    .body(Body::empty())
                    .unwrap(),
            )
            .await
            .unwrap();
        serde_json::from_slice(&to_bytes(response.into_body(), usize::MAX).await.unwrap()).unwrap()
    }

    #[tokio::test]
    async fn both_addresses_set() {
        let body = get_without_a_database(&[
            ("legal.privacy-url", "https://choir.example.org/privacy"),
            ("legal.imprint-url", "https://choir.example.org/imprint"),
        ])
        .await;
        assert_eq!(
            body,
            json!({
                "privacyUrl": "https://choir.example.org/privacy",
                "imprintUrl": "https://choir.example.org/imprint"
            })
        );
    }

    #[tokio::test]
    async fn no_address_set() {
        assert_eq!(get_without_a_database(&[]).await, json!({}));
    }

    #[tokio::test]
    async fn contact_mail_set() {
        let body = get_without_a_database(&[("contact.mail", "orga@example.org")]).await;
        assert_eq!(body, json!({ "contactMail": "orga@example.org" }));
    }

    #[tokio::test]
    async fn ensemble_name_set() {
        let body = get_without_a_database(&[("ensemble.name", "Vocal Ensemble Lindenhall")]).await;
        assert_eq!(body, json!({ "ensembleName": "Vocal Ensemble Lindenhall" }));
    }
}
