# Tasks

## 1. Recipients of the cancellation mail

- [x] 1.1 Add a `pub` function to `server/src/project_links.rs` that returns the distinct members to whom a mail of any project named a gathering, without joining `gathering_projects`, and verify it with a test that covers two projects naming the gathering and a gathering that left the project.
- [x] 1.2 Add one function to `server/src/invitations.rs` that returns the recipients of the cancellation mail as the design describes, and let `queue_cancellation_mails` queue one mail per recipient, with the invitation id only for a notified invitation under `Belonging::Invitation`. Verify with integration tests for every scenario of "Cancel gatherings" in the delta spec, including one mail per member, taken out members, an inactive asked member and a named member whose invitation is not notified.
- [x] 1.3 Verify with integration tests the scenarios "Notified members get the cancellation mail", "Asked members get the cancellation mail" and "No mail through a line-up alone" of "Mail on deleting an open gathering".
- [x] 1.4 Update the utoipa descriptions of `POST /api/gatherings/{id}/cancellation` and `DELETE /api/gatherings/{id}` to name the asked members, regenerate `client/openapi.json` and the code in `client/src/api/generated` as `CONTRIBUTING.md` describes, and verify `pnpm run check:generated` passes.

## 2. Waiting cancellation mails survive a deletion

- [x] 2.1 Add a function to `server/src/mail.rs` that detaches the waiting mails of the given invitations that were queued at a given time, and call it from the deletion before the row of the gathering goes, with the `cancelled_at` of the gathering. Verify with integration tests the scenarios "Waiting mail of the invitations goes" and "Waiting cancellation mail of a cancelled gathering goes" of "Delete gatherings", whose outcome is now that the mail stays and is delivered, replacing the test of the old outcome.
- [x] 2.2 Update the section "Deleting a gathering" in `docs/arc42/06-runtime-view.md` and the entry "Cancellation" in `docs/arc42/12-glossary.md` as the design describes, and verify `python3 dev/markdown_links.py` prints nothing.

## 3. Count in the overview

- [x] 3.1 Add the field `cancellationMails` to `Overview` in `server/src/responses.rs`, counted with the recipient function of task 1.2 for a gathering neither cancelled nor ended and 0 otherwise. Regenerate `client/openapi.json` and the generated client, and verify with integration tests the scenarios "Asked members in the count" and "Count of a cancelled or ended gathering".
- [x] 3.2 Let `DeleteGathering.tsx` take the number of mails from `cancellationMails` of the overview instead of counting notified rows, and verify with `delete-gathering.integration.test.tsx` that an overview with 10 notified rows and `cancellationMails` 12 shows "12 members get the cancellation mail. All responses are lost." and that `cancellationMails` 0 without a response shows no sentence.
- [x] 3.3 Let `InvitationActions.tsx` ask the question for everyone who has a mail also when `cancellationMails` of the overview exceeds its rows, and verify with `invitation-actions.integration.test.tsx` the scenario "Question for asked members after leaving the project" of the capability `responses`.
