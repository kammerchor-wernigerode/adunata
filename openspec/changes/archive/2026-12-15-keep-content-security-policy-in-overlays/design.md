## Context

`server/src/serving.rs` adds `Content-Security-Policy: default-src 'self'; frame-ancestors 'none'` to every response in one layer around the whole router. `server/src/client.rs` serves the files of `client/dist`, which `rust-embed` embeds, and answers every client route with the static `index.html`. The test `entry_page_carries_security_headers` in `server/src/main.rs` compares the header with that exact value.

The dialogs come from `client/src/components/ui/dialog.tsx`, which builds on the `Dialog` of `radix-ui`. The overlay of a modal Radix dialog wraps itself in `RemoveScroll` of `react-remove-scroll`. Through `react-remove-scroll-bar` it mounts a `<style>` element that `react-style-singleton` appends to `<head>`. That element holds `body[data-scroll-locked] { overflow: hidden !important; … margin-right: <gap>px }`, where `<gap>` is the width of the scroll bar that the library measures at that moment. The policy blocks the element, so the page behind the dialog keeps its scroll bar and only the wheel and touch handlers of the library hold it still. `react-style-singleton` gives the element a nonce when `getNonce()` of the package `get-nonce` returns one.

The other overlays inject no style element. `DatePicker.tsx` and `Preselection.tsx` use non-modal popovers, which mount no `RemoveScroll`. `AccountMenu.tsx` opens its dropdown menu with `modal={false}`. Popper, `cmdk` and `react-day-picker` set styles through the DOM, which the policy allows. `client/e2e/invitation.e2e.ts` already opens the account menu and the calendars under its listener without a violation, which confirms this.

The browser tests in `client/e2e/` import `test` from `@playwright/test`. `invitation.e2e.ts` and `language.e2e.ts` each collect console messages with "Content Security Policy" on their page. `line-up.e2e.ts` opens the dialog "Notify members?" without such a listener. `invitation.e2e.ts` notifies the line-up with a request to `/api/gatherings/<id>/notifications` after it waits for the button.

## Goals / Non-Goals

**Goals:**

- The style element of the scroll lock reaches the page under the policy, without `'unsafe-inline'` and without changing the component library.
- One listener for violations in every browser test.

**Non-Goals:**

- Other headers.
- Overlays the app does not use today, such as a sheet, an alert dialog or a select. They fall under the same requirement once someone adds them.
- Changing `modal={false}` of the account menu, which serves accessibility.

## Decisions

### D1 A nonce for each entry page

The response with the entry page, which Adunata serves at `/`, at `/index.html` and at every other path whose last segment has no dot and that no file or API route answers, gets the policy `default-src 'self'; style-src 'self' 'nonce-<nonce>'; frame-ancestors 'none'`. Every other response keeps `default-src 'self'; frame-ancestors 'none'`, because only a document applies styles. Scripts stay limited to files of Adunata through `default-src`.

Alternatives considered:

- A hash of the style. The text contains the measured width of the scroll bar, which differs between machines and window states, so no fixed hash matches.
- A rule in the style sheet in place of the added style. The library still appends its element, so the browser still logs the violation.
- An own overlay without `RemoveScroll`. It loses the compensation for the width of the scroll bar and the blocking of wheel and touch, so the dialog would no longer behave as today.
- A patch of `react-style-singleton` that writes the rules through a constructed style sheet. A patch of a transitive dependency breaks with each update, and a later select of Radix renders its own style element, which takes a nonce but no patch.
- `'unsafe-inline'`, which the issue excludes.

Significant: yes, because every running instance sends a different policy on its entry page and renders that page for each response, which an operator with an own policy at the proxy notices.

### D2 The module `client` makes the nonce, the module `serving` owns the policy

`client.rs` serves `index.html` through one function that takes a nonce from `secret::generate()`, which yields 256 random bits from the operating system as 64 hexadecimal characters, a valid value for a nonce. It replaces the placeholder in the embedded HTML with it and sets the policy on its response. `serving.rs` offers one `pub` function that returns the policy with or without a nonce, from which both policies come, and its layer inserts the default policy only when a response carries none. No visibility widens beyond `pub`, and the text of the policy lives in one module.

Alternative considered: a middleware that rewrites the body of every HTML response. It would read and copy every response body to find the HTML ones.

### D3 Vite writes the placeholder

`client/vite.config.ts` sets `html.cspNonce` to the placeholder `ADUNATA_CSP_NONCE`. Vite then puts it into a `<meta property="csp-nonce" nonce="…">` and as `nonce` on the script and style sheet tags of `index.html`. The server replaces every occurrence. In the development server of Vite the placeholder stays, which does no harm because that server sends no policy.

### D4 The client hands the nonce to the library with `setNonce`

`client/src/main.tsx` reads the property `nonce` of that meta element before it renders and passes it to `setNonce` of `get-nonce`. It reads the property and not the attribute, because browsers hide the attribute of a nonce. `get-nonce` 1.0.1 (MIT) becomes a direct dependency in the version that `react-style-singleton` resolves, so the bundle holds one copy and both see the same value. `client/pnpm-deps.hash` stays, because the fetched packages stay the same.

Alternative considered: setting the global `__webpack_nonce__`, which `getNonce()` also reads. It names another bundler and is no documented way of the library.

### D5 One fixture for the browser tests

`client/e2e/fixtures.ts` exports `test` and `expect`. Its `test` extends the one of Playwright with an automatic fixture that listens to the console of every page of the browser context, collects each message that contains "Content Security Policy" and fails the test after it when it collected one. The listener sits on the context, because `invitation.e2e.ts` opens further pages with `context.newPage()`. Every file `*.e2e.ts` imports `test` from it and none from `@playwright/test`, which a rule `no-restricted-imports` in `client/.oxlintrc.json` enforces for `e2e/**` except `e2e/fixtures.ts`. `invitation.e2e.ts` and `language.e2e.ts` drop their own listeners.

Significant: no, because it concerns only the tests.

### D6 A test for the overlays

The new `client/e2e/overlays.e2e.ts` prepares its data through the API, as the other tests do, under names of its own. It opens and closes the dialog "Notify members?", the dialog "Remind members?", the calendar of a day field, the preselection with its list and the menu of the account. The preselection opens on a gathering without a project, because a gathering in a project takes its members from the line-up and offers no choice. The test signs in through Mailpit and adds active members, which would change what `invitation.e2e.ts` invites and which sign-in link it reads. It therefore runs in a Playwright project of its own after the project of `line-up.e2e.ts`, as that test runs after the others. With the window lower than the overview, it checks the scroll lock of a dialog as the scenario "Page behind an open dialog" describes. `invitation.e2e.ts` notifies the line-up through the dialog again, by clicking "Notify <count> members" and then "Notify", and waits for the message "<count> members notified.".

Significant: no, because it concerns only the tests.

## Risks / Trade-offs

- [A shared cache keeps `index.html`] → Every visitor would get the same nonce, and an injected style element could reuse it. The entry page therefore sends `Cache-Control: no-cache`, so every cache asks Adunata again and gets a fresh nonce.
- [A dependency update brings a second copy of `get-nonce`] → The library then sees no nonce and the overlay test fails on the violation.
- [A later library adds a style element without taking a nonce] → The shared fixture fails every test that opens it.

## Migration Plan

No migration. The proxy of an operator must not replace the `Content-Security-Policy` of the entry page and must not add one there that restricts `style-src-elem`, `style-src` or `default-src`. The proxy cannot know the nonce of a response. A policy it sets replaces the one of Adunata and lacks the nonce. A policy it adds applies next to the one of Adunata, and the browser obeys both. Either way the browser blocks the style element and the dialogs lose their scroll lock as before. `docs/operating/installation.md` tells operators so.

## Architecture documentation

- `docs/arc42/08-cross-cutting-concepts.md`, section Security headers: the row of `Content-Security-Policy` names the default value and links ADR 0027 for the value of the entry page, a sentence names `Cache-Control: no-cache` on the entry page, and the sentence that the client never sets a style as an inline element states the exception of style elements that carry the nonce of the response. The row End to end of the section Testing adds that every test fails on a violation of the policy.
- `docs/arc42/09-architecture-decisions.md`: the table lists ADR 0027.
- `docs/arc42/05-building-block-view.md`: `client` depends on `secret` and `serving`, takes the nonce of the entry page from `secret` and has `serving` build its policy.

## Decision record draft

ADR 0027: Nonce for style elements of the client. It supersedes no record, and ADR 0011 keeps holding, because scripts still come only from Adunata.

- Context: The policy of ADR 0011 forbids inline styles. Radix locks the page behind a dialog with a style element whose text depends on the width of the scroll bar. The browser drops it and logs a violation.
- Decision: We will send a fresh nonce from the generator of the operating system in the policy of every entry page and in its HTML. The client hands it to the libraries that add style elements. Every other response, also a script, style or font of the client, keeps the policy without a nonce. We considered a hash, a rule in the style sheet, an own overlay, a patch of the library and `'unsafe-inline'`.
- Consequences: The entry page is rendered for each response and sent with `Cache-Control: no-cache`. A style element without the nonce stays blocked. A proxy must neither replace the policy of the entry page nor add one that restricts styles. The client gains the dependency `get-nonce`.
