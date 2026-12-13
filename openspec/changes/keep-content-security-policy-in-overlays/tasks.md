## 1. Shared listener and failing test

- [x] 1.1 Add `client/e2e/fixtures.ts` as design D5 describes and make every `client/e2e/*.e2e.ts` import `test` and `expect` from it. Remove the own listeners of `invitation.e2e.ts` and `language.e2e.ts`. Forbid that import in `e2e/**` except `e2e/fixtures.ts` with `no-restricted-imports` in `client/.oxlintrc.json`. Verify that `grep -l "from '@playwright/test'" client/e2e/*.e2e.ts` prints nothing.
- [x] 1.2 Add `client/e2e/overlays.e2e.ts` as design D6 describes, covering every scenario of the requirement "Overlays within the Content Security Policy". Verify that `pnpm run e2e` in `client/` fails today in this test and in `line-up.e2e.ts` with the blocked style element of the scroll lock.
- [x] 1.3 Make `invitation.e2e.ts` notify the line-up through the dialog in place of the request to `/notifications`. Verify that `grep -n "notifications" client/e2e/invitation.e2e.ts` finds no request to the API.
- [x] 1.4 Describe the shared fixture in the section on end-to-end tests of `CONTRIBUTING.md`, and add to the row End to end of the testing concept in `docs/arc42/08-cross-cutting-concepts.md` that every test fails on a violation of the policy.

## 2. Nonce on the server

- [x] 2.1 Let `server/src/serving.rs` offer the policy for a nonce and insert the default policy only where a response has none, as design D2 describes. Verify with a test in `serving.rs` that a response without the header gets `default-src 'self'; frame-ancestors 'none'` and one with it keeps its own.
- [x] 2.2 Serve `index.html` from `server/src/client.rs` with a nonce from `secret::generate()` in its HTML and its policy. Send it with `Cache-Control: no-cache`. Verify with tests in `client.rs` that `/`, `/index.html` and `/gatherings/42` carry the same nonce in header and body, no `ADUNATA_CSP_NONCE`, and that two requests differ.
- [x] 2.3 Restate the assertion of `entry_page_carries_security_headers` in `server/src/main.rs` for the policy with a nonce and assert the policy without it in `api_response_is_never_cached`, which requests `/api/catalogs/de`. Assert the policy with a nonce and `Cache-Control: no-cache` for `/`, `/index.html` and `/gatherings/42`. Verify with `cargo test` in `server/`.

## 3. Nonce in the client

- [x] 3.1 Set `html.cspNonce` to `ADUNATA_CSP_NONCE` in `client/vite.config.ts`. Verify that `client/dist/index.html` after `pnpm run build` holds `<meta property="csp-nonce" nonce="ADUNATA_CSP_NONCE">`.
- [x] 3.2 Add `get-nonce` 1.0.1 (MIT) as a direct dependency, check that `client/pnpm-deps.hash` still matches and name the license in the commit. Verify that `pnpm why get-nonce` in `client/` shows one version.
- [x] 3.3 Pass the nonce of the meta element to `setNonce` in `client/src/main.tsx` before rendering, as design D4 describes. Verify that `pnpm run e2e` in `client/` passes, including `overlays.e2e.ts` and `line-up.e2e.ts`.

## 4. Documentation

- [x] 4.1 Write `docs/decisions/0027-nonce-for-style-elements-of-the-client.md` from the draft in design.md and the template, and list it in `docs/arc42/09-architecture-decisions.md`. Verify that every link resolves.
- [x] 4.2 Update the section Security headers of `docs/arc42/08-cross-cutting-concepts.md` as design.md describes. Verify that it names the policy of every other response and links ADR 0027 for the policy of the entry page.
- [x] 4.3 Update the rows of `client` and `serving` in `docs/arc42/05-building-block-view.md` and tell operators in `docs/operating/installation.md` which paths serve the entry page and that the proxy must neither replace its `Content-Security-Policy` nor add one that restricts `style-src-elem`, `style-src` or `default-src`.
