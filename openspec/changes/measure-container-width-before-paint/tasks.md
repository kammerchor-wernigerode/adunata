# Tasks

## 1. Measure before the first paint

- [x] 1.1 Change the fakes `wideContainers()` in `client/src/testing/wideContainers.ts` and `containersOf()` in `client/src/routes/_organizer/projects/projects.integration.test.tsx` so that a measured element reports the faked width also outside `observe`, and verify that the members, overview and projects integration suites still pass against the current hook
- [x] 1.2 Add an integration test that renders a caller of `useWidthInRem` into an element 1280 px wide at a root font size of 16 px with an observer that never reports, and expects the wide form as soon as `render` returns, and verify that it fails against the hook at the base commit
- [x] 1.3 Measure the element in the ref callback of `useWidthInRem` as `design.md` describes and keep the observer for later changes, and verify that the test of 1.2 passes and that the test of 1.4 fails against the hook at the base commit
- [x] 1.4 Add an end-to-end test to `client/e2e/member-list.e2e.ts` that checks on every animation frame at a viewport of 1280 px whether a button "More filters" exists, as `design.md` describes, and verify that it passes and that no frame found the button
- [x] 1.5 Add integration tests for the scenarios "Wide member list", "Wide overview of a gathering", "Wide line-up of a project" and "Narrow container" of the delta spec where the suites do not cover them yet, and verify that the wide cases never find "More filters" and the narrow cases find it closed
- [x] 1.6 Add a test for the scenario "Day strip and day labels without width" and verify that a strip of 3 days shows 3 cells and labels of 14 days name only the first and the last day at width 0

## 2. Follow the root font size

- [x] 2.1 Observe one shared hidden element of the width `1rem` with the observer of each hook instance, measure the hook's own element on every callback and read the root font size fresh, as `design.md` describes, and extend the fakes so that their spy answers `1rem` for the sentinel, and verify that the suites of 1.1 still pass
- [x] 2.2 Add an integration test for the scenarios "Larger text in the same container" and "Smaller text again" that changes the root font size between 16 px and 32 px and fires only the observer of the sentinel, and verify that the member list switches to the closed disclosure "More filters" and back

## 3. Documentation

- [x] 3.1 Add a rule to the table of the section "User interface" in `docs/arc42/08-cross-cutting-concepts.md`. It says that every layout which follows its container gets the width from the hook `useWidthInRem`, which measures before the first paint and again when the container or the root font size changes, and gives as reason that content does not jump. It repeats no requirement of the capability `user-interface`. Verify that `python3 dev/markdown_links.py` prints nothing
- [x] 3.2 Update the doc comment of `useWidthInRem` so that it no longer says the width is 0 until the browser has measured it
