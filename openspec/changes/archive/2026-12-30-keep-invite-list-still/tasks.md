# Tasks

## 1. Mixed state of the checkbox

- [x] 1.1 Give `client/src/components/ui/checkbox.tsx` a look for `indeterminate`: the fill, edge and foreground of the ticked state and `MinusIcon` in place of `CheckIcon`. Verify in the browser that the mixed, ticked and empty states differ in the light and the dark colour scheme and with forced colours, and that ticked and empty look as before
- [x] 1.2 Keep the system colour for disabled text on the edge and the minus sign of a disabled checkbox in the mixed state under forced colours. Verify the computed colours in the browser

## 2. Head of the list

- [x] 2.1 Replace the message `invite-clear` in `server/locales/en.ftl` and `server/locales/de.ftl` with one for "Select all shown", in German "Alle angezeigten auswählen". Verify that `grep -rn "invite-clear" client/src server/locales` prints nothing and that `taken-out-clear` is unchanged
- [x] 2.2 In `client/src/participation/invite/ChoiceStep.tsx` replace the button with the head above the `ul`, as `design.md` describes, and remove `clear` and the `ref` and `tabIndex` of the status line. Derive the state from `rows`, `tickable` and `ticked`, and apply a press as one update that clears the notices. Verify with the tests of 2.3 and 2.4
- [x] 2.3 In `client/src/routes/_organizer/gatherings/$gatheringId/invite/invite.integration.test.tsx` replace the test of "Clear all ticks" with tests for the scenarios of the delta spec `invitations`, except the one about positions, and let tests that count every checkbox address the rows. Verify that the file passes
- [x] 2.4 In `client/src/routes/_organizer/projects/$projectId/invite/invite.integration.test.tsx` add a test for the scenario "Tick an asked member through the head of the list" and adapt the tests that count or walk every checkbox. Verify that the file passes
- [x] 2.5 Add a browser test to `client/e2e/frame.e2e.ts`, with its mocked server, that compares the position of the head and of each row before and after the first tick on `/gatherings/5/invite` and `/projects/7/invite` at 1280 px and 390 px. The mock puts every member into the line-up of project 7, so the test answers `projects/7/line-up` with an empty list. Verify that it passes, and that it fails on an assertion when an element above the list shows only while a member is ticked
- [x] 2.6 In `client/src/participation/invite/` let the status line and the note of an asked member take the room of the longest text a tick can change them to, as `design.md` describes. Add a browser test to `client/e2e/frame.e2e.ts` that applies a preselection on `/projects/7/invite` at 390 px, ticks a member and presses the checkbox in the head, in English and in German, with asked members whose names have different lengths. Verify that it passes, and that it fails on the comparison of the positions without the room of the status line and without that of the note
- [x] 2.7 Let a press that clears drop the ticks of members who have lost their check box, as `design.md` describes. Verify with a test in `client/src/routes/_organizer/gatherings/$gatheringId/invite/invite.integration.test.tsx` that fails without it
