# Tasks

## 1. Shared hook

- [x] 1.1 Split the free-focus test in `client/src/hooks/useFocusAfterSave.ts`. The exported `focusRestsOn` counts the focus as free when nothing has it or when the focused element contains the pressed button. `focus` and `focusPressed` also count an element of the same form as free. Verify: the existing focus tests in `members.integration.test.tsx`, `projects.integration.test.tsx`, `sections.integration.test.tsx`, `gatherings.integration.test.tsx` and the response tests still pass.
- [x] 1.2 Let `client/src/hooks/useSubmission.ts` call `useFocusAfterSave` with `pending`, take the id of the pressed button as second argument of `submit` and pass it to `returnTo` of the hook after a failure. Pass the id through `useDialogSubmission.ts`. Update the doc comment of `useSubmission`. Verify: `pnpm run lint` and `pnpm run build` pass.

## 2. Controls

Each task gives the pressed button an id from `useId`, passes it to `submit` and adds an integration test next to the existing ones of that page. The test presses the button with `pressWithFocusOnBody` from `client/src/testing/app.tsx`, answers the request with status 500 and asserts the focus with `waitFor`, as the focus tests of `members.integration.test.tsx` do.

- [x] 2.1 "Send {count} invitations" in `client/src/components/invite/CheckStep.tsx` on both invite pages. Tests in `gatherings/$gatheringId/invite/invite.integration.test.tsx` and `projects/$projectId/invite/invite.integration.test.tsx`.
- [x] 2.2 "Save" on both line-up pages. Tests in both `line-up.integration.test.tsx`.
- [x] 2.3 "Send sign-in link" and "Sign in" in `RequestSignIn.tsx` and `ConfirmSignIn.tsx`. Tests in `routes/sign-in/sign-in.integration.test.tsx`.
- [x] 2.4 "Save and add to the project": remove the focus effect of `JoinCheckStep.tsx` and let `GatheringForm.tsx` call `focus` of `useFocusAfterSave` with its id after a failed save from the step. Verify: the focus tests in `join-check.integration.test.tsx` still pass.
- [x] 2.5 `CancelGathering.tsx`, `MailNotice.tsx` and `TakenOutList.tsx`. Tests in `$gatheringId/overview.integration.test.tsx` or the existing test file of each.
- [x] 2.6 "Resend" and "Revoke link" on the page of an invitation. Tests in `invitations/$invitationId/invitation.integration.test.tsx`, including the scenario "Focus moved during the request".
- [x] 2.7 "Add to the line-up" in `AskedLineUp.tsx` and "Invite again", "Resend" and "Revoke link" in `ProjectLinkSection.tsx`. Tests in `projects/$projectId/members/$memberId/member.integration.test.tsx`.
- [x] 2.8 The send buttons of `NotifyMembers.tsx`, `RemindPending.tsx` and `RemindLineUp.tsx`. Tests assert the dialog stays open, the focus is on the send button and, for "Notify", that a second press before the button is disabled sends one request.
- [x] 2.9 "Try again" in `LoadFailed.tsx` and `RouteError.tsx`. The action of `LoadFailed.tsx` returns `false` when the load failed again. Both run their retry through the hook `useRetry`, which focuses "Try again" of an instance that mounts anew while the retry runs or after it failed. Tests in `components/RouteError.integration.test.tsx` and in the test file of a page that shows `LoadFailed`, one of them with a thrown fetch error.
- [x] 2.10 "Sign out" in `AccountMenu.tsx` passes the id of the menu trigger. Test in `components/AccountMenu.integration.test.tsx` asserts the focus on the trigger.

## 3. Width and documentation

- [x] 3.1 Add `max-w-reading` to the region with `role="alert"` in `AskedLineUp.tsx`. Verify: the class stands on that region as in `RemoveFromLineUp.tsx`.
- [x] 3.2 Update the rule about `useFocusAfterSave` in the section "User interface" of `docs/arc42/08-cross-cutting-concepts.md` so it covers every control that disables its pressed button during a request and names `useSubmission`. Verify: `python3 dev/markdown_links.py` prints nothing.
