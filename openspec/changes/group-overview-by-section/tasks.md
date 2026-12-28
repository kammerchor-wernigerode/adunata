# Tasks

## 1. Grouping at the start

- [x] 1.1 Start the grouping in `client/src/routes/_organizer/gatherings/$gatheringId/-components/Overview.tsx` with `section` and keep the fallback to `status` without a section. Verify with a new integration test in `overview.integration.test.tsx` that the overview opens with "Section" in "Group by" and the headings of the sections, and that the existing test of the headings by status still passes for an ensemble without a section.
- [x] 1.2 Add an integration test that chooses "Status" while sections exist, fetches the overview again with a visible change in its data and finds "Status" and its headings still there. Verify that it passes, and that a fresh render of the page after the choice shows "Section" again.
- [x] 1.3 Adapt the integration tests in the group "sections of the overview" of `overview.integration.test.tsx`. The test of the section between name and status chooses "Status" first. The tests that chose "Section" rely on the start instead, also the one in which the last section disappears. Verify that the whole file passes.

## 2. End-to-end tests

- [x] 2.1 Adapt `client/e2e/overview.e2e.ts`. The tests that check the section in the row of a member or the columns of a row beside the sidebar choose "Status" in "Group by" first, and the test of the long name in the heading no longer chooses "Section". Verify that the file passes.
- [x] 2.2 Let `showSectionsInOverview` in `client/e2e/invitation.e2e.ts` choose "Status" in "Group by" after each load of the overview, because it checks the section in every row. Verify that the file passes.
- [x] 2.3 Search the other files in `client/e2e/` that open the overview for checks that depend on a grouping and let each choose the grouping it needs. Verify that these files pass.
