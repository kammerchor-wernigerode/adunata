use axum::http::{StatusCode, Uri, header};
use axum::response::{IntoResponse, Response};
use axum::{Extension, Router};
use rust_embed::Embed;

use crate::serving::StyleNonce;

const INDEX: &str = "index.html";
const NONCE_PLACEHOLDER: &str = "ADUNATA_CSP_NONCE";
const PLAIN_TEXT: &str = "text/plain; charset=utf-8";

#[derive(Embed)]
#[folder = "../client/dist"]
struct Assets;

pub fn router() -> Router {
    Router::new().fallback(serve)
}

async fn serve(uri: Uri) -> Response {
    let path = uri.path().trim_start_matches('/');
    let response = if path == INDEX {
        entry_page()
    } else {
        asset(path).or_else(|| is_client_route(path).then(entry_page).flatten())
    };
    response.unwrap_or_else(|| StatusCode::NOT_FOUND.into_response())
}

fn entry_page() -> Option<Response> {
    let file = Assets::get(INDEX)?;
    Some(entry_page_with(&file.data, StyleNonce::generate()))
}

fn entry_page_with(index: &[u8], nonce: Option<StyleNonce>) -> Response {
    let Some(nonce) = nonce else {
        tracing::error!("nonce of the entry page could not be generated");
        return (
            StatusCode::INTERNAL_SERVER_ERROR,
            [(header::CACHE_CONTROL, "no-store")],
        )
            .into_response();
    };
    let html = String::from_utf8_lossy(index).replace(NONCE_PLACEHOLDER, nonce.as_str());
    let headers = [
        (header::CONTENT_TYPE, "text/html"),
        (header::CACHE_CONTROL, "no-cache"),
    ];
    (headers, Extension(nonce), html).into_response()
}

fn asset(path: &str) -> Option<Response> {
    let file = Assets::get(path)?;
    let mime = match file.metadata.mimetype() {
        "text/plain" => PLAIN_TEXT,
        other => other,
    }
    .to_owned();
    Some(([(header::CONTENT_TYPE, mime)], file.data).into_response())
}

fn is_client_route(path: &str) -> bool {
    !path.rsplit('/').next().unwrap_or_default().contains('.')
}

#[cfg(test)]
mod integration {
    use super::*;
    use axum::body::Body;
    use axum::http::Request;
    use tower::ServiceExt;

    async fn get(path: &str) -> Response {
        crate::serving::with_security_headers(router())
            .oneshot(Request::get(path).body(Body::empty()).unwrap())
            .await
            .unwrap()
    }

    #[tokio::test]
    async fn root_serves_the_client() {
        let response = get("/").await;
        assert_eq!(response.status(), StatusCode::OK);
        assert_eq!(response.headers()[header::CONTENT_TYPE], "text/html");
        let body = axum::body::to_bytes(response.into_body(), usize::MAX)
            .await
            .unwrap();
        assert!(
            String::from_utf8_lossy(&body)
                .contains(r#"<link rel="license" href="/licenses.txt" />"#),
            "the client must link its license notices"
        );
    }

    #[tokio::test]
    async fn every_icon_of_the_entry_page_is_a_picture() {
        let index = Assets::get(INDEX).unwrap();
        let html = String::from_utf8_lossy(&index.data).into_owned();
        let icons: Vec<&str> = html
            .split("<link ")
            .filter(|link| {
                link.contains(r#"rel="icon""#) || link.contains(r#"rel="apple-touch-icon""#)
            })
            .filter_map(|link| link.split(r#"href=""#).nth(1)?.split('"').next())
            .collect();
        assert_eq!(icons.len(), 3, "{html}");
        for icon in icons {
            let response = get(icon).await;
            assert_eq!(response.status(), StatusCode::OK, "{icon}");
            let mime = response.headers()[header::CONTENT_TYPE].to_str().unwrap();
            assert!(mime.starts_with("image/"), "{icon} is served as {mime}");
        }
    }

    #[tokio::test]
    async fn client_route_serves_the_client() {
        let response = get("/gatherings/42").await;
        assert_eq!(response.status(), StatusCode::OK);
        assert_eq!(response.headers()[header::CONTENT_TYPE], "text/html");
    }

    async fn nonce_of_entry_page(path: &str) -> String {
        let response = get(path).await;
        let policy = response.headers()[header::CONTENT_SECURITY_POLICY]
            .to_str()
            .unwrap()
            .to_owned();
        let nonce = policy
            .split("'nonce-")
            .nth(1)
            .and_then(|rest| rest.split('\'').next())
            .unwrap_or_else(|| panic!("{path} must carry a nonce in its policy: {policy}"))
            .to_owned();
        assert_eq!(nonce.len(), 64, "{nonce}");
        let body = axum::body::to_bytes(response.into_body(), usize::MAX)
            .await
            .unwrap();
        let html = String::from_utf8_lossy(&body);
        assert!(
            html.contains(&format!(r#"nonce="{nonce}""#)),
            "{path} must carry the nonce of its policy: {html}"
        );
        assert!(!html.contains(NONCE_PLACEHOLDER), "{html}");
        nonce
    }

    #[tokio::test]
    async fn entry_page_carries_the_nonce_of_its_policy() {
        for path in ["/", "/gatherings/42", "/index.html"] {
            nonce_of_entry_page(path).await;
        }
    }

    #[tokio::test]
    async fn every_entry_page_gets_a_fresh_nonce() {
        assert_ne!(
            nonce_of_entry_page("/").await,
            nonce_of_entry_page("/").await
        );
    }

    #[tokio::test]
    async fn failing_random_generator_answers_with_server_error() {
        let logs = crate::test_logs::captured_logs();
        let failing = Router::new().fallback(|| async { entry_page_with(b"<html></html>", None) });
        let response = crate::serving::with_security_headers(failing)
            .oneshot(Request::get("/").body(Body::empty()).unwrap())
            .await
            .unwrap();
        assert_eq!(response.status(), StatusCode::INTERNAL_SERVER_ERROR);
        assert_eq!(response.headers()[header::CACHE_CONTROL], "no-store");
        assert_eq!(
            response.headers()[header::CONTENT_SECURITY_POLICY],
            "default-src 'self'; frame-ancestors 'none'"
        );
        assert!(
            logs.records().iter().any(|entry| {
                entry["level"] == "ERROR"
                    && entry["fields"]["message"]
                        == "nonce of the entry page could not be generated"
            }),
            "{}",
            logs.text()
        );
        let body = axum::body::to_bytes(response.into_body(), usize::MAX)
            .await
            .unwrap();
        assert!(body.is_empty());
        assert_eq!(get("/").await.status(), StatusCode::OK);
    }

    #[tokio::test]
    async fn font_licenses_are_served_next_to_the_fonts() {
        for font in ["literata", "source-sans-3"] {
            assert!(
                Assets::iter()
                    .any(|path| path.starts_with(&format!("assets/{font}-"))
                        && path.ends_with(".woff2")),
                "{font} must be built into assets"
            );
            let response = get(&format!("/assets/LICENSE-{font}.txt")).await;
            assert_eq!(response.status(), StatusCode::OK);
            let body = axum::body::to_bytes(response.into_body(), usize::MAX)
                .await
                .unwrap();
            let text = String::from_utf8_lossy(&body);
            assert!(text.contains("Copyright"), "{text}");
            assert!(text.contains("SIL OPEN FONT LICENSE Version 1.1"), "{text}");
        }
    }

    #[tokio::test]
    async fn third_party_notices_are_served_as_utf8_text() {
        let response = get("/licenses.txt").await;
        assert_eq!(response.status(), StatusCode::OK);
        assert_eq!(response.headers()[header::CONTENT_TYPE], PLAIN_TEXT);
        let body = axum::body::to_bytes(response.into_body(), usize::MAX)
            .await
            .unwrap();
        let text = String::from_utf8(body.to_vec()).unwrap();
        assert!(text.contains("\nreact "), "react must be listed");
        assert!(text.contains("\nshadcn "), "shadcn must be listed");
        assert!(
            text.contains("\ntailwindcss "),
            "packages of the stylesheet must be listed"
        );
        assert!(
            text.contains("\n@fontsource-variable/literata "),
            "fonts must be listed"
        );
        assert!(
            text.contains("Permission is hereby granted, free of charge"),
            "the MIT text must be included"
        );
    }

    #[tokio::test]
    async fn missing_asset_is_not_found() {
        let response = get("/assets/missing.js").await;
        assert_eq!(response.status(), StatusCode::NOT_FOUND);
    }
}
