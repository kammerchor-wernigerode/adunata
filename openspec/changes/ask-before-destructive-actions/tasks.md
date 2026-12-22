# Tasks

## 1. Question component

- [x] 1.1 Add the shadcn component `alert-dialog` with the command line tool of shadcn, give it the look of `dialog.tsx` as design.md names it, and verify that `pnpm run build` and `pnpm run lint` finish without a warning and that `package.json` gains no dependency
- [x] 1.2 Add the token `--destructive-hover` to `client/src/index.css`, the variant `destructive` to `client/src/components/ui/button.tsx` and the pairs of its label against `--destructive` and `--destructive-hover` to `client/e2e/contrast.e2e.ts`, and verify that the contrast test passes in the light and in the dark scheme
- [ ] 1.3 Build `client/src/components/DestructiveQuestion.tsx` on `alert-dialog` and `useDialogSubmission` as design.md describes, with "Back" as the cancel button and a plain button with the variant `destructive` as the confirming button
- [ ] 1.4 Write an integration test of the component that fails on an assertion for each of these: the press sends no request, the focus starts on "Back", Enter there sends nothing, Escape closes and returns the focus to the trigger, a press outside keeps the question open, two quick presses send one request, Escape during the request keeps it open, status 500 keeps it open with the alert and the focus on the confirming button, a new opening shows no alert, the text stays when the props change while it is open, Tab keeps the focus on one of the two buttons, the dialog has the title as its accessible name and the description as its accessible description, and a question without a sentence of consequence has no description
- [ ] 1.5 Add the titles of the eight actions and the two descriptions of the cancellation to `server/locales/en.ftl` and `server/locales/de.ftl` with the wording of the delta specs, and verify that the tests of the catalogs pass

## 2. Members

- [ ] 2.1 Change `DeleteMember.tsx` to the question, show a refusal inside the dialog, treat status 404 as deleted and remove `onCountdown` and `onRefused` from `MemberForm.tsx`
- [ ] 2.2 Replace the tests of the period in `members.integration.test.tsx` by tests of the question, the confirmation, "Back", the refusal of the last organizer with the focus on "Back" and no reason after a new opening, and status 404, and verify that they pass

## 3. Sections

- [ ] 3.1 Change `DeleteSection.tsx` to the question with the text about the members and the hint about unsaved ticks as its description, and remove `onCountdown` from `SectionForm.tsx`
- [ ] 3.2 Replace the tests of the period in `sections.integration.test.tsx` by tests of the question, unsaved ticks, ticks back as stored and members that fail to load while the question is open, with the focus on "Try again" after "Back", and verify that they pass

## 4. Projects

- [ ] 4.1 Change `DeleteProject.tsx` to the question and remove `onCountdown` from `ProjectForm.tsx`, and replace the tests of the period in `projects.integration.test.tsx`
- [ ] 4.2 Change `RemoveFromLineUp.tsx` to the question and remove its region for the failure, and replace its tests in `member.integration.test.tsx`
- [ ] 4.3 Change `AskedLineUp.tsx` to the question, keep it mounted while the question is open and close it when the member joined the line-up meanwhile, and replace its tests in `member.integration.test.tsx`, including status 404, after which the page shows the view of a member of the line-up without an error and with the focus on the main heading
- [ ] 4.4 Verify that the integration tests of the projects pass

## 5. Gatherings

- [ ] 5.1 Change `DeleteGathering.tsx` to the question and remove `deletingId` and its `fieldset` from the overview of a gathering
- [ ] 5.2 Change `CancelGathering.tsx` to the question with the title "Cancel {title}?" and the two descriptions, keep its trigger on the page and move the focus to "Cancelled" after the cancellation
- [ ] 5.3 Replace the tests of the period and of the lock in `delete-gathering.integration.test.tsx`, `invitation-actions.integration.test.tsx`, `overview.integration.test.tsx` and `gatherings.integration.test.tsx` by tests of both questions, including the description that keeps its text when the overview loads again and the focus on "Cancelled" after a cancellation, and verify that they pass
- [ ] 5.4 Change `TakeOffGathering.tsx` to the question, keep it mounted while the question is open, keep the accessible name "Take off this gathering: {name}" of its trigger, replace its tests in `invitation.integration.test.tsx` and verify that they pass

## 6. Removal of the withdraw period

- [ ] 6.1 Delete `useWithdrawPeriod.ts`, its integration test and `WithdrawButtons.tsx`, and verify with `grep -ri withdraw client/src` that no use is left
- [ ] 6.2 Remove the keys of the period and of the old question of the cancellation from both catalogs as design.md lists them, and verify that the tests of the catalogs pass and that no component reads a removed key
- [ ] 6.3 Replace `client/e2e/withdraw.e2e.ts` by an end-to-end test of the question that covers a deletion from press to the alert on the list, the focus on "Back" and Enter there, the forced colours, a name of 100 characters at 320 px and at 390 px with text at 200 %, and a question that opens and closes without a `securitypolicyviolation` event
- [ ] 6.4 Change the steps of `client/e2e/line-up.e2e.ts` that use the pause button to the question and verify that the end-to-end tests pass

## 7. Documentation and checks

- [ ] 7.1 Update the two rows of the table of the rules of the client in `docs/arc42/08-cross-cutting-concepts.md` as design.md names them, and verify that `python3 dev/markdown_links.py` prints nothing
- [ ] 7.2 Run `factory/checks.sh` in the root of the checkout and verify that it passes
- [ ] 7.3 Run `openspec validate ask-before-destructive-actions --strict` and verify that the change is valid
