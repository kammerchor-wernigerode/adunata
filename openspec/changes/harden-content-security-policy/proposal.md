## Why

The entry page carries a Content Security Policy with a nonce since the change `keep-content-security-policy-in-overlays`. The code around that policy has gaps that no check covers. A handler can send a weaker policy, because the layer keeps any policy a response sets. The function that builds the policy writes any text as the nonce, so a quote or a semicolon would add directives. The entry page panics when the random source of the system fails. The browser tests find a violation through a console text that only Chromium writes.

## What Changes

- The layer for the security headers sets the policy on every response and replaces any policy a handler set. Only the entry page gets the policy with its nonce, and the layer builds that policy too. This replaces the rule that a policy a response sets itself stays.
- The policy takes only a nonce that Adunata generated. A type that only the random source can create carries it, so no caller can pass text that changes the directives.
- When the random source fails while the entry page is served, the request answers with status 500 and the process keeps running. The other callers of the secret generator, for sign-in links, sessions, invitations and project links, keep their behaviour.
- The shared fixture of the browser tests detects a violation through the browser event `securitypolicyviolation` instead of a console text.
- The lint rule for the browser tests forbids every import of the test function of Playwright past the fixture, also `playwright/test` and subpaths.
- Under `vite dev` the entry page carries no placeholder for the nonce, so the client passes none to `setNonce`.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `service-operation`: the requirement "Content Security Policy" states that no response leaves with another policy than the one of Adunata, that the entry page fails with status 500 when no nonce can be generated and that the process survives it.
- `user-interface`: the scenarios of "Overlays within the Content Security Policy" check that the page reports no violation in place of a console text.

Both requirements come from the unarchived change `keep-content-security-policy-in-overlays`, which is merged.

## Impact

- Server: `server/src/serving.rs` (layer, policy, nonce type), `server/src/client.rs` (entry page), `server/src/secret.rs` (a fallible generator next to `generate`) and the tests in `server/src/main.rs`.
- Client: `client/vite.config.ts`, `client/e2e/fixtures.ts` and `client/.oxlintrc.json`.
- Documentation: `docs/arc42/05-building-block-view.md`, `docs/arc42/08-cross-cutting-concepts.md` and `CONTRIBUTING.md`.
- No operator needs to act. Every response carries the same policy as today.
