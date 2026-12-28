# Tasks

## 1. Header of pages without navigation

- [x] 1.1 Add end-to-end tests to `client/e2e/language.e2e.ts` for the scenario "Product name on a narrow screen", at 320 px and at 360 px in English and in German, with `hasTouch: true` and without `isMobile`. Answer `**/api/legal-links` with an empty object, wait for the fonts and check one line of text, the select beside the name on the same row and no horizontal scrolling. Verify that the English test at 320 px fails on an assertion before task 1.3.
- [x] 1.2 Add an end-to-end test to the same file for the scenario "Product name with the link to the gatherings", in German at 412 px with `hasTouch: true` and `isMobile: true` and with a session. Check that the link is visible, that the name has one line and that nothing scrolls horizontally. Verify that it fails on an assertion before task 1.3.
- [x] 1.3 In `client/src/app/PageHeader.tsx` give the name `basis-19` instead of `basis-14` and the outer row `gap-x-3` instead of `gap-x-6`, as `design.md` decides. Verify that the new tests pass and that the existing tests in `client/e2e/language.e2e.ts` pass unchanged, including the one of the long name.
- [x] 1.4 In `client/src/app/EnsembleName.tsx` give the product name, and only that one, `min-w-min wrap-normal`, as `design.md` decides. Add an end-to-end test to `client/e2e/language.e2e.ts` for the scenario "Product name in wider letters", with spaced letters at 320 px. Verify that it fails on an assertion without the classes and that the test of the long name passes unchanged.
