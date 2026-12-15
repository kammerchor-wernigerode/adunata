## Context

See proposal.md for the gaps. `client::entry_page` calls `serving::StyleNonce::generate()` and hands the result to `entry_page_with`, which takes `Result<StyleNonce, getrandom::Error>`, logs an error and answers a bare 500. On success it sends `Cache-Control: no-cache` and hands the nonce to the layer for the security headers as `Extension(nonce)`. `serving::security_headers` reads the nonce with `response.extensions().get::<StyleNonce>()`. `StyleNonce::generate` wraps `secret::try_generate`, the only fallible generator of `secret`. The test `failing_random_generator_answers_with_server_error` in `server/src/client.rs` builds `getrandom::Error::UNEXPECTED`.

The requirement "Content Security Policy" is not yet in `openspec/specs/service-operation/spec.md`. The unarchived change `keep-content-security-policy-in-overlays` adds it, and the unarchived change `harden-content-security-policy` modifies it and adds the scenario "Random generator fails on the entry page". The delta spec of this change restates that requirement in full.

## Goals / Non-Goals

**Goals:**
- The failed entry page carries `Cache-Control: no-store`.
- `client` and its tests name no type of `getrandom`.
- The doc comment of `StyleNonce` states its scope.

**Non-Goals:**
- Other headers and directives of the policy.
- `secret::generate`, `secret::try_generate` and their other callers.
- Removing `Clone` from `StyleNonce` or narrowing its constructor.

## Decisions

### D1: `no-store` on the failed entry page

`entry_page_with` answers the failure with status 500, an empty body and `Cache-Control: no-store`. The issue decides the header. `no-store` keeps every cache from keeping the failure, while the 200 keeps `no-cache`, because only that response has a body worth revalidating. The layer still sets the policy without a nonce, because the 500 carries no `StyleNonce` extension.

Not architecturally significant: an operator notices no new behaviour, because RFC 9111 already keeps a standard cache from storing a 500 by heuristic.

### D2: `generate` returns `Option<StyleNonce>` and logs the cause

`StyleNonce::generate` returns `Option<StyleNonce>`. When `secret::try_generate` fails, `serving` logs the `getrandom::Error` at level error, so the log still says why generation failed, and returns `None`. A private helper in `serving` that turns the `Result` of `secret::try_generate` into the `Option` and logs the error lets a unit test in `serving` prove the log with `getrandom::Error::UNEXPECTED`. `entry_page_with` takes `Option<StyleNonce>` and keeps logging "nonce of the entry page could not be generated" for `None`, so its test proves status, body, policy, `Cache-Control` and log with `None`.

The issue lets the spec choose between an error type of `serving` and an `Option`. An error type of `serving` would need a constructor that the tests of `client` can reach to build a failure. Only a `pub` constructor would do that, and `AGENTS.md` rules out widening visibility for it, so the error type would bring back the problem it solves. `client` only logs and answers 500, so it needs no error value. The failure then yields two log lines, the cause from `serving` and the consequence from `client`.

Not architecturally significant: the error type is internal to the server, and an operator sees the same status and a log that still names the cause.

### D3: `StyleNonce` keeps `Clone` and its `pub` constructor

The issue leaves this open and intake settles it from the code. `axum::Extension` and `http::Extensions` with `http` 1.5 require `Clone` for a value in the extensions of a response, and `client` calls `StyleNonce::generate()` from another module, so it stays `pub`. The tuple field stays private, so `generate` remains the only way to create a nonce. The doc comment of `StyleNonce` says that a nonce serves one response, that only the entry page attaches one and that `Clone` and the `pub` constructor exist for the way the nonce reaches the layer.

Not architecturally significant: it keeps the current interface and only documents it.

## Architecture documentation

- `docs/arc42/08-cross-cutting-concepts.md`, section Security headers: the paragraph after the table adds that the 500 of the entry page carries `Cache-Control: no-store`, next to the sentence on `no-cache`.
- `docs/arc42/08-cross-cutting-concepts.md`, section Validation and error handling: the sentence on status 500 stays true and needs no change unless the builder finds it names the error type.
- `docs/arc42/05-building-block-view.md`: the row of `serving` stays true. Its interface names `StyleNonce` as the nonce of the entry page and needs no change. The row of `client` stays true. It says that the entry page gets a fresh nonce and names neither the error type nor the failed entry page. The row of `secret` keeps its fallible generator, because `serving` still uses it.

No decision record is drafted. [ADR 0027](../../../../docs/decisions/0027-nonce-for-style-elements-of-the-client.md) already describes `no-cache` on the entry page and stays true.

## Risks / Trade-offs

- The delta of this change modifies a requirement that two unarchived changes add and modify → archive `keep-content-security-policy-in-overlays` first, then `harden-content-security-policy` and then this change, so that each delta finds the requirement and the latest wins.
- `Option` drops the error value at the boundary of `serving` → the log of `serving` keeps the cause, and `client` needs nothing more than the fact of the failure.
