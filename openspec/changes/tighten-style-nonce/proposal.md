## Why

The reviews of the change `harden-content-security-policy` left three gaps around the nonce of the entry page. The 500 that the entry page answers when the random generator fails carries no `Cache-Control`, so a proxy set to cache every status could keep the failure after the generator works again. `serving::StyleNonce::generate` returns `getrandom::Error`, so `client` and its tests name a type of a dependency of `secret`, although `client` only logs the error and answers 500. The doc comment of `StyleNonce` does not say that a nonce belongs to one response and that only the entry page attaches one, while the type derives `Clone` and has a `pub` constructor.

## What Changes

- The 500 of the entry page carries `Cache-Control: no-store`. Its status, empty body, policy and log stay.
- `serving::StyleNonce::generate` returns `Option<StyleNonce>` and logs why the random generator failed. `client` and its tests name no type of `getrandom`.
- The doc comment of `StyleNonce` says that a nonce serves one response, that only the entry page attaches one and why the type keeps `Clone` and its `pub` constructor.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `service-operation`: the requirement "Content Security Policy" states that the failed entry page carries `Cache-Control: no-store`, and its scenario "Random generator fails on the entry page" names the header. The requirement comes from the unarchived changes `keep-content-security-policy-in-overlays`, which adds it, and `harden-content-security-policy`, which modifies it. Both are merged.

## Impact

- Server: `server/src/serving.rs` (`StyleNonce` and its tests) `server/src/client.rs` (entry page and its tests) and `server/src/test_logs.rs` (the helper `CapturedLogs::records` for assertions on parsed log records).
- Documentation: the section Security headers of `docs/arc42/08-cross-cutting-concepts.md`. The section Validation and error handling of that file and the rows of `serving`, `client` and `secret` in `docs/arc42/05-building-block-view.md` were checked and stay unchanged.
- No other header or directive of the policy changes, and the other callers of `secret::generate` keep their behaviour.
