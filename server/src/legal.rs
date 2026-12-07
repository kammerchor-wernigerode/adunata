use axum::Json;
use axum::extract::State;
use serde::Serialize;
use utoipa::ToSchema;
use utoipa_axum::router::OpenApiRouter;
use utoipa_axum::routes;

use crate::api::AppState;

/// Addresses of the privacy notice and the imprint that every page links, the contact mail address and the name of the ensemble of the instance. A missing value means the operator set none.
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
    /// Name of the ensemble that header, browser tab and mails show in place of the product name.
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
    Json(LegalLinks {
        privacy_url: state.legal_links.privacy.clone(),
        imprint_url: state.legal_links.imprint.clone(),
        contact_mail: state.contact_mail.as_ref().map(ToString::to_string),
        ensemble_name: state.ensemble_name.clone(),
    })
}

#[cfg(test)]
mod integration {
    use axum::body::{Body, to_bytes};
    use axum::http::Request;
    use serde_json::{Value, json};
    use tower::ServiceExt;

    use crate::api;
    use crate::configuration::LegalLinks as Configured;

    async fn get(legal_links: Configured, contact_mail: Option<lettre::Address>) -> Value {
        let pool = sqlx::PgPool::connect_lazy("postgres://localhost").unwrap();
        body(api::AppState {
            legal_links,
            contact_mail,
            ..api::testing::state(pool)
        })
        .await
    }

    async fn body(state: api::AppState) -> Value {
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
        let body = get(
            Configured {
                privacy: Some("https://choir.example.org/privacy".to_owned()),
                imprint: Some("https://choir.example.org/imprint".to_owned()),
            },
            None,
        )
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
        assert_eq!(get(Configured::default(), None).await, json!({}));
    }

    #[tokio::test]
    async fn contact_mail_set() {
        let body = get(
            Configured::default(),
            Some("orga@example.org".parse().unwrap()),
        )
        .await;
        assert_eq!(body, json!({ "contactMail": "orga@example.org" }));
    }

    #[tokio::test]
    async fn ensemble_name_set() {
        let pool = sqlx::PgPool::connect_lazy("postgres://localhost").unwrap();
        let body = body(api::AppState {
            ensemble_name: Some("Vocal Ensemble Lindenhall".to_owned()),
            ..api::testing::state(pool)
        })
        .await;
        assert_eq!(body, json!({ "ensembleName": "Vocal Ensemble Lindenhall" }));
    }
}
