# Tasks

All components are in `client/src/routes/_organizer/gatherings/$gatheringId/-components/` unless a path says otherwise.

## 1. Button in the staffing block

- [x] 1.1 Add `client/e2e/overview.e2e.ts` with a test that serves a gathering without a project, one pending member and a section named 100 times the letter W through `page.route`, following `client/e2e/sections.e2e.ts`. At 320 px, at 390 px with text at 200 % and at 1280 px it checks, once the fonts have loaded, that the page is not wider than the screen, that the button of the section holds the whole name without overflow and that it stays inside the screen. It checks the section name in the row of the member in the same way, with the rows grouped by status as the overview opens. At 1280 px it also checks that the button ends left of the sentence. Verify that it fails on an assertion about the width before 1.2.
- [x] 1.2 Add `wrap-anywhere` to the button with the name of a section in `Staffing.tsx`, keep `hyphens-none` and replace `min-h-8` with `h-auto min-h-11 py-1`. Verify that the test of 1.1 passes.
- [x] 1.3 Add a check to `checkStaffing` in `client/e2e/invitation.e2e.ts` that each word of a section name stands on one line at 390 px with text at 200 %, for example through the client rectangles of a `Range` per word, and keep the existing checks. Verify that it passes and that it fails with `break-all` in place of `wrap-anywhere`.

## 2. Chip in the filters

- [x] 2.1 Extend the test with the chip of the section, with "More filters" open at the two narrow sizes and with the open groups at 1280 px. It checks that the chip holds the whole name and its number without overflow, stays inside the content of the page and that the page is not wider than the screen. Verify that it fails before 2.2.
- [x] 2.2 Move `wrappingChip` from `client/src/routes/_organizer/members/-components/SectionFilters.tsx` to `client/src/components/ui/radio-group-chip.tsx` next to `chipOnPage`, import it in `SectionFilters.tsx`, lower the count of that file in `dev/comments-baseline.json` with `python3 dev/comments.py --update` and give it to the chips of the sections and "No section" in `OverviewFilters.tsx`. Verify that the test of 2.1 and `client/e2e/member-list.e2e.ts` pass.
- [x] 2.3 Extend the test so that every line of the name stands inside the rounded edge of the chip and the check mark of the chosen chip is 0.875rem wide. Then replace `rounded-full` with `rounded-4xl` in `chipClassName` and add `shrink-0` to the check mark in `client/src/components/ui/toggle-group.tsx` and in `client/src/components/ui/radio-group-chip.tsx`. Verify that the test fails before and passes after.

## 3. Count and heading of a group

- [x] 3.1 Extend the test at all three sizes with the filter of the section on and with "Section" chosen in "Group by". It checks that button, chip, count and heading show the whole name, that the check mark of the button is 1rem wide and that the page is not wider than the screen. Verify that it fails before 3.2.
- [x] 3.2 Add `wrap-anywhere` to the count in `Overview.tsx` and to the heading of a group in `OverviewList.tsx`. Verify that the test of 3.1 passes.

## 4. Integration

- [x] 4.1 Run `pnpm run e2e` in `client/` and verify that every end-to-end test passes, because `factory/checks.sh` does not run them.
