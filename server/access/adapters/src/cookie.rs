use axum::http::{HeaderMap, HeaderValue, header};

const SECURE_COOKIE_NAME: &str = "__Host-adunata_session";

fn session_cookie_name(localhost_port: Option<u16>) -> String {
    match localhost_port {
        Some(port) => format!("adunata_session_{port}"),
        None => SECURE_COOKIE_NAME.to_owned(),
    }
}

pub fn session_cookie(
    localhost_port: Option<u16>,
    value: &str,
    max_age_seconds: u64,
) -> HeaderValue {
    let secure = if localhost_port.is_some() {
        ""
    } else {
        "; Secure"
    };
    let cookie = format!(
        "{}={value}; Max-Age={max_age_seconds}; Path=/; HttpOnly; SameSite=Strict{secure}",
        session_cookie_name(localhost_port)
    );
    HeaderValue::from_str(&cookie).expect("cookie holds only hexadecimal characters and fixed text")
}

pub fn session_secret(headers: &HeaderMap, localhost_port: Option<u16>) -> Option<&str> {
    let name = session_cookie_name(localhost_port);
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
