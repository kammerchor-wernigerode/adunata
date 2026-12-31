# Proposal

## Why

Two texts that an organizer reads before a mail goes out can be wrong. The question of "Cancel gathering" takes the number of mails from the last loaded overview. When that overview is old and holds 0, the question announces no mail, yet the confirmation mails every notified member and nobody can take that back. The step "Check" of the selection for a project says that the old link of an asked member stops working, also when that link was revoked and works no longer.

## What Changes

- The question of "Cancel gathering" requests the overview anew each time it opens. Until the answer arrives it says "Everyone who has a mail about it is informed by mail.", in German "Alle, die eine Mail dazu haben, werden per Mail informiert.". Then it names the number, or has no description when nobody gets a mail. When the request fails or its answer holds no number, the general sentence stays, without a message about the failure.
- The text about asked members in the step "Check" ends with "An old link stops working then.", in German "Ein alter Link funktioniert dann nicht mehr.", which holds with and without a working link.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `gatherings`: where the question before a cancellation takes its number from and what it says until then. The scenarios about the counted members and about a cancellation by someone else follow, because the question now sends a request when it opens.
- `user-interface`: the question before cancelling a gathering may change its description once after it opened, and opening a question sends no request of the action rather than no request at all. The number of mails in that question joins the loads that fail without a message.
- `projects`: the text about asked members in the step "Check".

## Impact

- Client: `InvitationActions.tsx` and `CancelGathering.tsx` below `client/src/routes/_organizer/gatherings/$gatheringId/-components/`, and `client/src/components/DestructiveQuestion.tsx`.
- Texts: `project-invite-check-asked` in `server/locales/en.ftl` and `server/locales/de.ftl`.
- Tests of these parts and one row in `docs/arc42/08-cross-cutting-concepts.md`.
- No change to the API, the database, the dependencies or to who gets a mail.
