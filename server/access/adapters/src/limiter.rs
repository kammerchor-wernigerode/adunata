use std::collections::{HashMap, VecDeque};
use std::convert::Infallible;
use std::net::{IpAddr, SocketAddr};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};

use axum::extract::{ConnectInfo, FromRequestParts};
use axum::http::HeaderMap;
use axum::http::request::Parts;

use crate::Wiring;

const REQUESTS_PER_NETWORK_ADDRESS_AND_HOUR: usize = 20;
const HOUR: Duration = Duration::from_hours(1);

#[derive(Clone, Default)]
pub struct SignInLimiter {
    requests: Arc<Mutex<HashMap<IpAddr, VecDeque<Instant>>>>,
}

impl SignInLimiter {
    #[must_use]
    pub fn allow(&self, address: IpAddr, now: Instant) -> bool {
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

impl<S: Wiring> FromRequestParts<S> for ClientAddress {
    type Rejection = Infallible;

    fn from_request_parts(
        parts: &mut Parts,
        state: &S,
    ) -> impl Future<Output = Result<Self, Self::Rejection>> + Send {
        let peer = parts
            .extensions
            .get::<ConnectInfo<SocketAddr>>()
            .map(|ConnectInfo(address)| address.ip());
        std::future::ready(Ok(Self(peer.map(|peer| {
            client_address(peer, &parts.headers, |address| state.trusts_proxy(address))
        }))))
    }
}

fn client_address(
    peer: IpAddr,
    headers: &HeaderMap,
    is_trusted: impl Fn(IpAddr) -> bool,
) -> IpAddr {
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

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn client_address_behind_proxies() {
        let trusted = |address: IpAddr| address.to_string().starts_with("10.");
        let headers = |value: &str| {
            let mut headers = HeaderMap::new();
            headers.insert("x-forwarded-for", value.parse().unwrap());
            headers
        };
        let proxy: IpAddr = "10.0.0.2".parse().unwrap();
        assert_eq!(
            client_address(proxy, &headers("1.1.1.1, 2.2.2.2, 10.0.0.3"), trusted),
            "2.2.2.2".parse::<IpAddr>().unwrap()
        );
        assert_eq!(client_address(proxy, &HeaderMap::new(), trusted), proxy);
        assert_eq!(client_address(proxy, &headers("garbage"), trusted), proxy);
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
}
