# Tasks

## 1. List of the dialog "Invite asked members again?"

- [x] 1.1 Add an end-to-end test to `client/e2e/invite-again.e2e.ts` for the scenario "Two members with long names", with `openQuestion`, `namedMembers` and `expectButtonsInView`. Set 320 × 568 px before the dialog opens. Check that the title and both buttons are in view, that the dialog has no content to scroll and that the list has. Move the focus to the second checkbox and check that it and its focus mark are visible as a whole and the buttons are still in view. Share the measurement of the focus mark with the test of 60 members instead of copying it. Finish with `expectToFit`. Verify that the test fails on the assertion about the scrolling dialog before task 1.3.
- [x] 1.2 Add a check for the scenario "Short list" with one and with two members at 390 × 844 px. Verify that the lower edge of the list equals the lower edge of its last row and that the list has no content to scroll. This check passes before and after task 1.3 and fails with a fixed least height of 8 rem.
- [x] 1.3 Change `client/src/routes/_organizer/projects/-components/AskedChoice.tsx` so that the list may shrink for any number of members and its least height follows the number of members, as the design describes. Verify that all tests in `client/e2e/invite-again.e2e.ts` pass, including the one with 60 members.
