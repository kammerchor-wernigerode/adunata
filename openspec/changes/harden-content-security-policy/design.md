## Context

See proposal.md for the motivation. The requirements this change modifies come from the merged but unarchived change `keep-content-security-policy-in-overlays`. That change must be archived first, or archive refuses the deltas of this one, which `openspec validate` already notes.

Today `server/src/serving.rs` offers `pub fn content_security_policy(nonce: Option<&str>) -> String`, and its layer `security_headers` inserts the default policy with `or_insert_with`, so a policy a response carries stays. `server/src/client.rs` calls `secret::generate()` in `entry_page`, writes the nonce into the HTML and sets the policy with the nonce as a header of its own response. `secret::generate` in `server/src/secret.rs` panics through `expect` when `getrandom::fill` fails. Sign-in links, sessions, invitations and project links call it too, in `access.rs`, `invitations.rs` and `project_links.rs`.

`client/e2e/fixtures.ts` listens to `console` on the browser context and collects messages that contain "Content Security Policy". `client/.oxlintrc.json` restricts the path `@playwright/test` in `e2e/**` and turns the rule off for `e2e/fixtures.ts`. `client/playwright.config.ts` lies outside `e2e/**`. The package `playwright` exports `./test` next to `@playwright/test`. `client/vite.config.ts` sets `html.cspNonce` to `ADUNATA_CSP_NONCE` for every command, so `vite dev` serves the placeholder in the meta element, and `client/src/main.tsx` passes any non-empty nonce of that element to `setNonce`.

## Goals / Non-Goals

**Goals:**

- The layer is the only place that writes the `Content-Security-Policy` header.
- The nonce reaches the policy only as a value that the random source created.

**Non-Goals:**

- Other headers and other directives of the policy, as the issue says.
- Running the browser tests in more browsers, as the issue says.
- Changing `secret::generate` for its other callers. The issue and intake settle that only the entry page stops panicking.

## Decisions

### D1 The layer always writes the policy and reads the nonce from an extension

`security_headers` inserts the policy with `insert`, so it replaces any `Content-Security-Policy` a handler set. It builds the policy from a `StyleNonce` in the extensions of the response. With one, the policy is `default-src 'self'; style-src 'self' 'nonce-<nonce>'; frame-ancestors 'none'`, without one `default-src 'self'; frame-ancestors 'none'`. The entry page puts its `StyleNonce` into the extensions of its response, with `axum::Extension` in the tuple it returns, and sets no policy header. `content_security_policy` loses `pub` and takes `Option<&StyleNonce>`.

A handler can still hand the layer a `StyleNonce`, but only one that the random source created, which is what the decision of the issue asks. A handler that writes the header gets the default policy.

Alternatives considered:

- Keep the header from the handler and compare it with the two allowed forms. The layer would parse text that a handler wrote, and a header with a nonce of a handler's choosing would still pass.
- Let the layer generate the nonce. The entry page needs the nonce in its HTML before the layer runs.

Significant: no, because every response carries the same policy as before and neither an operator nor a running instance notices the difference.

### D2 The type `StyleNonce` in `serving`

`serving.rs` gets `pub struct StyleNonce(String)` with a private field, deriving `Clone`, as an extension needs it. Its only constructor is `pub fn generate() -> Result<StyleNonce, getrandom::Error>`, which takes 256 random bits from `secret::try_generate()`. `pub fn as_str(&self) -> &str` gives the entry page the text for its HTML. No other module can create a `StyleNonce` from text, so no caller can pass a quote or a semicolon into the policy. `serving` owns the type, because it owns the policy and the type exists only for it. `serving` therefore depends on `secret`, and `client` no longer does.

Alternative considered: a check of the text in `content_security_policy` that rejects anything but hexadecimal characters. It would fail at run time where a type fails at compile time, and the function would need an error case.

Significant: no, because it is an internal interface between two modules.

### D3 A fallible generator next to `secret::generate`

`secret.rs` gets `pub fn try_generate() -> Result<String, getrandom::Error>`, and `generate()` calls it and keeps its `expect`. The other callers stay as they are.

`client.rs` splits the entry page into the generation of the nonce and a function that renders the response from `Result<StyleNonce, getrandom::Error>`. With an error it logs `tracing::error!(%error, "nonce of the entry page could not be generated")` and answers with status 500 and an empty body, like the other handlers that answer a failure with `StatusCode::INTERNAL_SERVER_ERROR`. The layer adds the default policy to that response. A test passes `Err(getrandom::Error::UNEXPECTED)` to that function, so no trait or generic parameter is needed to inject the failure. Nothing of the failure stays in a state, so the next request works once the random source does.

Significant: no. It follows the error handling concept, where a failure of a dependency answers with status 500, and changes no interface an operator uses.

### D4 The fixture listens for `securitypolicyviolation`

`client/e2e/fixtures.ts` exposes a binding on the browser context with `context.exposeBinding` and adds an init script with `context.addInitScript`. The script registers a listener for `securitypolicyviolation` on `document` before any script of the page runs, and the listener calls the binding with the directive, the blocked URI and the URL of the document. The fixture collects them and fails the test after it, as today. Both calls cover every page and frame of the context, also the ones `invitation.e2e.ts` opens with `context.newPage()`. The listener calls the binding in the same task as the event, so the report leaves the page before a later close of the page. The fixture waits for no further report, because Playwright delivers a binding call that already left the page.

A test in `client/e2e/` proves the listener: it serves a page through `page.route` with a policy that blocks an inline style and expects the collected violation. That test sits next to the fixture's other users and runs in the project `chromium`.

Alternative considered: keep the console and match both texts of Chromium and Firefox. It still depends on the wording of each browser and loses a message once a page closes early.

Significant: no, because it concerns only the tests.

### D5 The lint rule forbids every import path to Playwright's test function

`no-restricted-imports` for `e2e/**` keeps `paths` for `@playwright/test` and gains `patterns` for `@playwright/test/*`, `playwright/test`, `playwright/test/*` and `playwright/lib/*`, with the same message. `@axe-core/playwright` stays allowed. `e2e/fixtures.ts` stays exempt. `client/playwright.config.ts` lies outside `e2e/**` and needs no exemption. The rule checks `import` and `export ... from`. A dynamic `import()` or a `require` of these paths passes it.

Significant: no, because it concerns only the linter.

### D6 No placeholder under `vite dev`

`client/vite.config.ts` sets `html.cspNonce` only when Vite builds, from the `command` that `defineConfig` passes. Under `vite dev` the entry page has no meta element `csp-nonce`, so `main.tsx` passes nothing to `setNonce` and keeps its code. This replaces the sentence of D3 in `keep-content-security-policy-in-overlays` that the placeholder does no harm under the development server.

Alternative considered: compare the nonce with the placeholder in `main.tsx`. The client would carry the placeholder as a second copy of a constant of the server.

Significant: no, because it concerns only the development server.

## Risks / Trade-offs

- [A later route needs a policy of its own] → The layer replaces it. Such a route needs a new extension type and a decision of its own.
- [A failure of the random source repeats] → Every entry page answers with status 500 while the API keeps working. The log names the cause.
- [Playwright changes the exports of `playwright`] → A new subpath that yields `test` passes the lint rule until a pattern names it.
- [A test loads Playwright's test function through `import()` or `require`] → The lint rule misses it, and only a review notices that the test bypasses the fixture.
- [A worker breaks the policy] → A worker has no `document`, so the listener of the fixture misses its violation. The client starts no worker today.

## Migration Plan

No migration. Every response carries the policy it carries today.

## Architecture documentation

- `docs/arc42/08-cross-cutting-concepts.md`, section Security headers: the sentence that the layer keeps a policy the entry page sets itself states that the layer sets the policy on every response and replaces one a route set, and that only the entry page hands it a nonce. The section Validation and error handling names the failure of the random source on the entry page next to the failure of the database as a cause of status 500. The row End to end of the section Testing says that every test fails once a page reports a violation of the policy, not once the browser logs one.
- `docs/arc42/05-building-block-view.md`: the row of `serving` builds the policy of every response and links the section Security headers for the rule that replaces a policy of a route, names the nonce type in its interface and `secret` as its dependency. The row of `client` depends on `serving` only. The row of `secret` names the random bits of the nonce and the generator that reports a failure.

No decision of this change is architecturally significant, so it drafts no record. ADR 0027 keeps holding, because the nonce still comes from the generator of the operating system and the policy keeps its value.
