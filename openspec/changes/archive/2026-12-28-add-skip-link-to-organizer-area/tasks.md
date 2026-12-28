## 1. Skip link

- [x] 1.1 Add the text "Skip to main content", in German "Zum Hauptinhalt springen", to `server/locales/en.ftl` and `server/locales/de.ftl` beside the other texts of the navigation, and verify that the checks of the catalogs pass
- [x] 1.2 Give `main` in `client/src/app/PageBody.tsx` the shared `id` from `client/src/app/frame.ts` and `outline-none`, and verify in the browser that a focused `main` has the computed `outline-style` `none`, also with forced colours
- [x] 1.3 Add `client/src/app/SkipLink.tsx` as the design describes and render it as the first child of the block in `client/src/app/OrganizerFrame.tsx`, and verify in the browser that Tab, Enter and Tab lead from the link through `main` to its first control
- [x] 1.4 Add the rule about the skip link to "User interface" in `docs/arc42/08-cross-cutting-concepts.md`, and verify that `python3 dev/markdown_links.py` prints nothing

## 2. Tests

- [x] 2.1 Adapt the tests in `client/e2e/navigation.e2e.ts` that count presses of Tab from the start of the page, among them the low window, the order of the focus and the look of the current destination, and verify that they and the test with axe pass
- [x] 2.2 Add an end-to-end test of the flow at 1280 px and at 390 px: first Tab, Enter, unchanged address, length and state of the history, no `tabindex` after the next Tab, which lands inside `main`. Verify that it fails on an assertion when the handler does not prevent the default
- [x] 2.3 Add an end-to-end test that deletes a member, returns to the skip link and presses Enter, and verify that the notice still stands
- [x] 2.4 Add an end-to-end test of the place: the five widths of the spec, topmost at its centre, no shift of banner and `main`, and link and ring inside the window at 320 px with text at 200 % in both languages, with and without forced colours
- [x] 2.5 Cover that the sign-in page and a personal link with a session have no skip link, in `client/src/app/frames.integration.test.tsx`, and that Tab and Shift+Tab never leave the open dialog "Menu" for it, in `client/e2e/navigation.e2e.ts`
- [x] 2.6 Let the test of the flow also run on the form of a gathering, and verify that the focus skips the breadcrumbs there
- [x] 2.7 Add end-to-end tests of a press on a scrolled page, of a window that loses the focus and of a press with a modifier key, and verify that each fails on an assertion without its line in the handler

## 3. Final check

- [x] 3.1 Look at the focused link on the list of members at 390 px, 1280 px and 1920 px and at 320 px with text at 200 %, in light and dark, and compare it with the spec
- [x] 3.2 Name in the build report, for the pull request, that nobody tested with VoiceOver on iOS, that the open bug 295549 of WebKit affects links inside a page there, and that Firefox, Safari and other screen readers are untested too
