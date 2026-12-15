## 1. Nonce of `serving`

- [x] 1.1 Let `StyleNonce::generate` in `server/src/serving.rs` return `Option<StyleNonce>` and log the `getrandom::Error` at level error when `secret::try_generate` fails, through a private helper as design D2 describes. Add a unit test in `serving.rs` that feeds the helper `Err(getrandom::Error::UNEXPECTED)`, gets `None` and finds the error in one parsed record of `crate::test_logs::captured_logs()`. Add the helper `CapturedLogs::records` to `server/src/test_logs.rs`, which parses the captured JSON lines into records for such assertions. Adapt the existing tests that call `StyleNonce::generate().unwrap()`. Verify with `cargo test` in `server/`.
- [x] 1.2 Rewrite the doc comment of `StyleNonce` so that it says a nonce serves one response, that only the entry page attaches one and why the type keeps `Clone` and its `pub` constructor, as design D3 describes. Keep the tuple field private.

## 2. Entry page

- [x] 2.1 Let `entry_page_with` in `server/src/client.rs` take `Option<StyleNonce>` and answer `None` with status 500, an empty body and `Cache-Control: no-store`, still logging "nonce of the entry page could not be generated", as design D1 and D2 describe. Keep `no-cache` on the 200.
- [x] 2.2 Let `failing_random_generator_answers_with_server_error` pass `None` and also assert `Cache-Control: no-store`, next to status, empty body, policy, log and the 200 of the next request. Verify with `cargo test` in `server/` and with `grep -n "getrandom" server/src/client.rs` printing nothing.

## 3. Documentation

- [x] 3.1 Add to the paragraph after the table of the section Security headers in `docs/arc42/08-cross-cutting-concepts.md` that the 500 of the entry page carries `Cache-Control: no-store`, and check the section Validation and error handling and the rows of `serving`, `client` and `secret` in `docs/arc42/05-building-block-view.md` against the code, as the section Architecture documentation of design.md describes. Verify that `grep -n "no-store" docs/arc42/08-cross-cutting-concepts.md` finds the sentence on the entry page.
