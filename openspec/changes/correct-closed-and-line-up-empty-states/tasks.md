# Tasks

## 1. Overview of a closed gathering

- [ ] 1.1 Add `overview-closed-nobody` to `server/locales/en.ftl` and `server/locales/de.ftl` with the texts of the requirement "Closed gathering without invitations", and use it in `client/src/routes/_organizer/gatherings/$gatheringId/-components/OverviewContent.tsx` in place of `gatherings-cancelled-invitees`. Adapt the tests that quote "Nobody was invited." for the overview in `overview.integration.test.tsx`, `invitation-actions.integration.test.tsx` and `client/src/app/lastState.integration.test.tsx`, and check the German text in one of them. Verify that these tests pass and that the tests in `gatherings.integration.test.tsx`, which quote it for the list of gatherings, pass unchanged.
- [ ] 1.2 Add a test to the block "gathering in a project" of `invitation-actions.integration.test.tsx` that opens a gathering whose only invited member is taken out, cancels it and finds "Nobody is at this gathering." without "Nobody was invited.", without the list "Taken out" and without the heading "At this gathering". Verify that it fails on an assertion with the old text and passes with the new one.

## 2. Page "Line-up at this gathering"

- [ ] 2.1 Add `taken-out-nobody` to both catalogs with the texts of the scenario "Nobody in the line-up", and use it in `client/src/routes/_organizer/gatherings/$gatheringId/line-up/index.tsx` in place of `line-up-empty`. Adapt the test of the empty line-up in `line-up.integration.test.tsx` and check the German text there. Verify that it passes and that the tests in `projects.integration.test.tsx`, which quote "Nobody is in the line-up yet." for the page of a project, pass unchanged.
- [ ] 2.2 Add a test to `server/src/line_ups.rs` for a project whose line-up holds only an inactive member and that gets a gathering afterwards. It reads `/api/gatherings/<id>/line-up` as an empty list and the line-up of the project with that member. The client shows the sentence of 2.1 for exactly this empty list. Verify that the test passes.
