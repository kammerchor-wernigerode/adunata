use axum::Router;
use axum::http::{HeaderValue, header};
use axum::middleware::map_response;
use axum::response::Response;
use tokio::net::TcpListener;
use tokio::sync::oneshot;

use crate::secret;

/// Serves requests until `stop` fires. Requests in progress then finish while new connections are refused.
pub async fn serve_until(
    listener: TcpListener,
    app: Router,
    stop: oneshot::Receiver<()>,
) -> std::io::Result<()> {
    axum::serve(
        listener,
        app.into_make_service_with_connect_info::<std::net::SocketAddr>(),
    )
    .with_graceful_shutdown(async {
        let _ = stop.await;
    })
    .await
}

/// Adds the headers that keep pages out of foreign frames and their addresses out of referrers to every response. The `Content-Security-Policy` replaces any policy a route set. It admits the style elements of a [`StyleNonce`] that the response carries as an extension.
pub fn with_security_headers(app: Router) -> Router {
    app.layer(map_response(security_headers))
}

/// Keeps every cache from storing a response, because API responses carry personal data.
pub fn without_caching(app: Router) -> Router {
    app.layer(map_response(no_store))
}

/// A nonce for style elements that only the random generator of the operating system can create, so it never adds a directive to the policy. A nonce serves one response. Only the entry page attaches one. The type is `Clone` because the extensions of a response require it, and [`StyleNonce::generate`] is public because the entry page lives in another module.
#[derive(Clone)]
pub struct StyleNonce(String);

impl StyleNonce {
    /// Creates a nonce of 256 random bits, written as 64 hexadecimal characters. Logs the cause and returns `None` when the random generator fails.
    pub fn generate() -> Option<StyleNonce> {
        nonce_from(secret::try_generate())
    }

    pub fn as_str(&self) -> &str {
        &self.0
    }
}

fn nonce_from(random: Result<String, getrandom::Error>) -> Option<StyleNonce> {
    random
        .inspect_err(
            |error| tracing::error!(%error, "random generator failed to create a style nonce"),
        )
        .ok()
        .map(StyleNonce)
}

/// The Content Security Policy of a response. With a nonce it also admits the style elements carrying it.
fn content_security_policy(nonce: Option<&StyleNonce>) -> String {
    let styles = nonce
        .map(|nonce| format!("style-src 'self' 'nonce-{}'; ", nonce.as_str()))
        .unwrap_or_default();
    format!("default-src 'self'; {styles}frame-ancestors 'none'")
}

async fn security_headers(mut response: Response) -> Response {
    let policy = content_security_policy(response.extensions().get::<StyleNonce>());
    let headers = response.headers_mut();
    headers.insert(
        header::REFERRER_POLICY,
        HeaderValue::from_static("no-referrer"),
    );
    headers.insert(
        header::CONTENT_SECURITY_POLICY,
        HeaderValue::from_str(&policy).expect("the policy must be a valid header value"),
    );
    headers.insert(
        header::X_CONTENT_TYPE_OPTIONS,
        HeaderValue::from_static("nosniff"),
    );
    response
}

async fn no_store(mut response: Response) -> Response {
    response
        .headers_mut()
        .insert(header::CACHE_CONTROL, HeaderValue::from_static("no-store"));
    response
}

/// Fires once the service manager asks the process to terminate or someone presses Ctrl-C.
pub fn termination_signal() -> oneshot::Receiver<()> {
    let (sender, receiver) = oneshot::channel();
    tokio::spawn(async move {
        wait_for_termination().await;
        let _ = sender.send(());
    });
    receiver
}

async fn wait_for_termination() {
    let mut terminate = tokio::signal::unix::signal(tokio::signal::unix::SignalKind::terminate())
        .expect("the process must be able to listen for SIGTERM");
    tokio::select! {
        _ = terminate.recv() => {}
        _ = tokio::signal::ctrl_c() => {}
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn failing_random_generator_yields_no_nonce_and_logs_the_cause() {
        let logs = crate::test_logs::captured_logs();
        assert!(nonce_from(Err(getrandom::Error::UNEXPECTED)).is_none());
        let cause = getrandom::Error::UNEXPECTED.to_string();
        assert!(
            logs.text()
                .lines()
                .map(|line| serde_json::from_str::<serde_json::Value>(line).unwrap())
                .any(|entry| {
                    entry["level"] == "ERROR"
                        && entry["fields"]["message"]
                            == "random generator failed to create a style nonce"
                        && entry["fields"]["error"] == cause.as_str()
                })
        );
    }

    #[test]
    fn policy_admits_styles_of_a_generated_nonce() {
        let nonce = StyleNonce::generate().unwrap();
        assert_eq!(nonce.as_str().len(), 64);
        assert!(nonce.as_str().chars().all(|c| c.is_ascii_hexdigit()));
        assert_eq!(
            content_security_policy(Some(&nonce)),
            format!(
                "default-src 'self'; style-src 'self' 'nonce-{}'; frame-ancestors 'none'",
                nonce.as_str()
            )
        );
    }
}

#[cfg(test)]
mod integration {
    use std::time::Duration;

    use axum::body::Body;
    use axum::http::Request;
    use axum::routing::get;
    use tokio::io::{AsyncReadExt, AsyncWriteExt};
    use tower::ServiceExt;

    use super::*;

    async fn policy(app: Router) -> HeaderValue {
        with_security_headers(app)
            .oneshot(Request::get("/").body(Body::empty()).unwrap())
            .await
            .unwrap()
            .headers()[header::CONTENT_SECURITY_POLICY]
            .clone()
    }

    #[tokio::test]
    async fn response_without_policy_gets_the_default() {
        let app = Router::new().route("/", get(|| async { "plain" }));
        assert_eq!(
            policy(app).await,
            "default-src 'self'; frame-ancestors 'none'"
        );
    }

    fn route_with_policy(own: &'static str) -> Router {
        Router::new().route(
            "/",
            get(move || async move { ([(header::CONTENT_SECURITY_POLICY, own)], "page") }),
        )
    }

    #[tokio::test]
    async fn route_with_weaker_policy_gets_the_default() {
        assert_eq!(
            policy(route_with_policy("default-src *")).await,
            "default-src 'self'; frame-ancestors 'none'"
        );
    }

    #[tokio::test]
    async fn route_that_writes_a_nonce_into_its_policy_gets_the_default() {
        let own = "default-src 'self'; style-src 'self' 'nonce-abc'; frame-ancestors 'none'";
        assert_eq!(
            policy(route_with_policy(own)).await,
            "default-src 'self'; frame-ancestors 'none'"
        );
    }

    #[tokio::test]
    async fn response_with_style_nonce_gets_the_policy_with_it() {
        let nonce = StyleNonce::generate().unwrap();
        let expected = format!(
            "default-src 'self'; style-src 'self' 'nonce-{}'; frame-ancestors 'none'",
            nonce.as_str()
        );
        let app = Router::new().route(
            "/",
            get(move || async move { (axum::Extension(nonce), "page") }),
        );
        assert_eq!(policy(app).await, expected.as_str());
    }

    #[tokio::test]
    async fn stop_during_a_request() {
        let app = Router::new().route(
            "/slow",
            get(|| async {
                tokio::time::sleep(Duration::from_millis(300)).await;
                "done"
            }),
        );
        let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
        let address = listener.local_addr().unwrap();
        let (stop, stopped) = oneshot::channel();
        let server = tokio::spawn(serve_until(listener, app, stopped));

        let mut connection = tokio::net::TcpStream::connect(address).await.unwrap();
        connection
            .write_all(b"GET /slow HTTP/1.1\r\nHost: localhost\r\nConnection: close\r\n\r\n")
            .await
            .unwrap();
        tokio::time::sleep(Duration::from_millis(50)).await;
        stop.send(()).unwrap();

        let mut response = String::new();
        connection.read_to_string(&mut response).await.unwrap();
        assert!(response.starts_with("HTTP/1.1 200"), "{response}");
        assert!(response.ends_with("done"), "{response}");

        tokio::time::timeout(Duration::from_secs(2), server)
            .await
            .expect("server must stop once the request finished")
            .unwrap()
            .unwrap();
        assert!(
            tokio::net::TcpStream::connect(address).await.is_err(),
            "server must refuse new connections after stopping"
        );
    }
}
