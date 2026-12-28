# Tasks

## 1. Shared layout

- [x] 1.1 Define the widths and thresholds of two groups as named values and a variant per threshold in `client/src/index.css`, and make the room beside the sidebar in `OrganizerFrame` the container they query, only while the sidebar stands there. Verify that `frame.e2e.ts` and `navigation.e2e.ts` pass
- [x] 1.2 Add `TwoGroups.tsx` in `client/src/components/` with the three pairs of widths, `display: contents` below the threshold and the condition on the right group, and let `NarrowColumn` give up its limit while two groups stand side by side in it. Verify through the tests of groups 2 and 3
- [x] 1.3 Extend the rule for the band in `Section.tsx` to the first section of the second group. Verify with an end-to-end test that measures a band of 8 px on the page of an invitation and on the page of one member at 390 px
- [x] 1.4 Update sections 8 and 12 of `docs/arc42/` as the design lists. Verify that `python3 dev/markdown_links.py` prints nothing

## 2. Pages with cards

- [x] 2.1 Put the page of one invitation into two groups, with title of the gathering and status above them in the reading width. Verify in a new `client/e2e/two-groups.e2e.ts` the scenarios of `responses`, with a cancelled gathering as the case without a right group
- [x] 2.2 Put the page of one member in a project into two groups. Verify the scenarios of `projects` for a member of the line-up and for an asked member

## 3. Form of a gathering

- [x] 3.1 Put the form into two groups inside its card with the line between them. Verify the scenarios of `gatherings` at 1183 px, 1184 px and 1920 px, without projects and with only past projects, and that the existing test of the order of "Projects" and "Title" passes unchanged
- [x] 3.2 Verify with end-to-end tests the place of the notice after "Save & add another", the order of the focus, the one group of the step "Check the change" and that ticks and entered text survive a change from 1280 px to 1000 px and back
- [x] 3.3 Give the form of a gathering in `frame.e2e.ts` its new expectation, because the served data holds a project. Verify that the file passes

## 4. Page of a project

- [x] 4.1 Put the page into two groups and let `main` and footer reach as far as the right one. Verify the scenarios of "Two groups on the page of a project" at 1727 px, 1728 px, 1920 px and 2560 px
- [x] 4.2 Keep the left group in view while it fits the window. Verify the scenarios of "Gatherings of a project stay in view"

## 5. Integration check

- [x] 5.1 View the four pages at 390 px, 1183 px, 1184 px, 1727 px, 1728 px, 1920 px and 2560 px, and with text at 200 % at 1280 px and 2560 px, each in light and dark, the form also without projects. Verify that no page scrolls sideways and that sidebar and left edge keep their place
- [x] 5.2 Provide a line for the description of the pull request that names the test of the form of a gathering with a screen magnifier as open. Verify that the summary of the work holds it
