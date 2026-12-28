# Tasks

## 1. Day field

- [x] 1.1 Add the hook `useCoarsePointer` in `client/src/hooks/` and a `matchMedia` in `client/src/testing/jsdom.ts` that a test can set. Verify that the existing integration tests pass unchanged.
- [x] 1.2 Close the calendar of `DatePicker` after a choice and adapt the tests that expect it to stay open. Verify with an integration test that a choice closes it and returns the focus and that turning the month leaves it open.
- [x] 1.3 Render `Input` with `type="date"` in `DatePicker` on a coarse pointer. Verify with an end-to-end test on an emulated phone that both forms take a day, that nothing scrolls sideways at 390 px with text at 100 % and 200 % and that axe finds no violation.

## 2. Checks of the forms

- [x] 2.1 Refuse a day outside the gathering in `ResponseForm` on saving, with the new text in both catalogs, and let such an arrival not move the departure. Verify with integration tests for a day after the gathering, a stored day outside it and a cleared day.
- [x] 2.2 Check first and last day in `GatheringForm` on saving with the existing texts. Verify with integration tests that empty days, a first day in the past and a last day before the first send nothing and that a running gathering still saves.
- [x] 2.3 Refuse a last day to answer that is too late, with the new text in both catalogs, and treat a cleared one as no deadline. Verify with integration tests for both.

## 3. Selects

- [x] 3.1 Add `client/src/components/ui/select.tsx` with the command line tool of shadcn, in the look of the menus and with the nonce, and add `SelectField`. Verify with integration tests that the empty value reaches the form as empty and that a coarse pointer gets a native select.
- [x] 3.2 Use `SelectField` in `MemberForm`, `LanguageSetting`, `LanguageSwitcher` and `Overview` and adapt the tests that use these selects. Verify that the integration tests and the end-to-end tests of these pages pass.
- [x] 3.3 Extend `client/e2e/overlays.e2e.ts` by a select that opens and closes. Verify that it passes without a violation of the policy.

## 4. Documentation and devices

- [x] 4.1 Add the rule to the section "User interface" of `docs/arc42/08-cross-cutting-concepts.md`. Verify that `python3 dev/markdown_links.py` prints nothing.
- [x] 4.2 Look at the changed pages at 390 px and 1280 px, in light and dark and on both kinds of pointer. Verify that both kinds of a closed field have the same height, edge and text size.
- [x] 4.3 Choose, clear and save a day in both forms in Chrome on Android, once with TalkBack. Verify that the field keeps its size and that TalkBack names the field, its value and its error. Name the checks that stay open in the pull request.
