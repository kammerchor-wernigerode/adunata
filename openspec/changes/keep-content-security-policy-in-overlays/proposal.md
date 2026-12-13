## Why

Every dialog of Adunata breaks its Content Security Policy in production. The browser logs "Applying inline style violates the following Content Security Policy directive" and drops the style that locks the scrolling of the page behind the dialog. No browser test notices it, because the tests that listen for a violation open no dialog, and one of them sends its invitations through the API to avoid the dialog.

## What Changes

- The entry page, which Adunata serves at `/`, at `/index.html` and at every other path whose last segment has no dot and that no file or API route answers, admits style elements that carry a nonce, which is fresh for each response. Every other response keeps today's policy. The policy still admits no other inline style and never `'unsafe-inline'`.
- The client hands that nonce to the libraries of its overlays, so the style that locks the page behind a dialog reaches the page again.
- Opening and closing a dialog, popover or menu logs no violation, and the page behind an open dialog does not scroll.
- The browser tests share one listener for violations of the policy, and every browser test fails on one, including `client/e2e/line-up.e2e.ts`.
- A new browser test opens and closes each overlay of the app under the real policy and checks the scroll lock of a dialog.
- `client/e2e/invitation.e2e.ts` sends its invitations through the dialog "Notify members" again.
- A new decision record and the security headers in the architecture documentation describe the nonce.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `service-operation`: adds a requirement for the Content Security Policy that every response carries, with the nonce for styles on the entry page.
- `user-interface`: adds a requirement that overlays keep the Content Security Policy and that an open dialog locks the page behind it.

## Impact

- Server: `server/src/client.rs` serves `index.html` with a fresh nonce and `Cache-Control: no-cache`, and `server/src/serving.rs` builds the policy. The test of the headers in `server/src/main.rs` changes.
- Client: `client/vite.config.ts` writes a placeholder for the nonce into `index.html`, and `client/src/main.tsx` hands the nonce to the libraries. The client gains the direct dependency `get-nonce` (MIT), which `react-style-singleton` already pulls in.
- Browser tests in `client/e2e/`: a shared fixture, a new test of the overlays, and changes to `invitation.e2e.ts`, `language.e2e.ts` and `line-up.e2e.ts`. `client/playwright.config.ts` runs the new test after the others, and `client/.oxlintrc.json` forbids importing `@playwright/test` outside the fixture.
- Documentation: a new record in `docs/decisions/`, `docs/arc42/05-building-block-view.md`, `docs/arc42/08-cross-cutting-concepts.md`, `docs/arc42/09-architecture-decisions.md`, `docs/operating/installation.md` and `CONTRIBUTING.md`.
- Operators whose proxy sets its own `Content-Security-Policy` or adds one that restricts style elements must stop doing so for the entry page, because the dialogs otherwise lose their scroll lock.
