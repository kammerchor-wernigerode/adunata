# Proposal

## Why

An organizer cannot send a cancellation again after its mail failed for good. The invited member then never learns from Adunata that the gathering does not take place. The overview of the cancelled gathering already shows "mail failed" in the row of that member, but the row offers no action. Issue #492 holds the findings and the decisions.

## What Changes

- The row of an invited member whose cancellation mail failed offers "Resend", in German "Neu senden", until the cancelled gathering has ended. The button sends the cancellation again.
- The new endpoint `POST /api/invitations/{id}/cancellation-mail` queues the cancellation for the member of one invitation. Only an organizer may call it. It refuses a gathering that is not cancelled or has ended.
- Adunata builds the mail again from the data of the cancelled gathering. It creates no link and revokes none.
- A resent cancellation withdraws an earlier mail about the same invitation that still waits, as every newer mail about an invitation does.
- The deletion of a cancelled gathering keeps a resent cancellation that still waits, as it keeps the first one today.
- `POST /api/invitations/{id}/resend` stays as it is and still refuses a cancelled gathering.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `invitations`: an organizer can resend the cancellation to a notified invited member, with the refusals of the endpoint. The refusal of resends for a cancelled gathering now names resends of an invitation only.
- `responses`: the row of the overview offers "Resend" for a failed mail of a cancelled gathering too.
- `gatherings`: the rule for the outbox after a deletion covers a resent cancellation.

## Impact

- Server: the domain, application and adapters of Participation, the release of messages in the domain and application of Delivery, the time of queueing in its adapter and one new code of the API in the crate `web`.
- API: one new endpoint and the error code `notCancelled`. `client/openapi.json` and the generated client change with it.
- Client: `MailNotice.tsx` in the overview and `CancelGathering.tsx`, which both write a queued mail into the loaded overview. No new text, because label and accessible name of the button stay.
- Documentation: `docs/arc42/08-cross-cutting-concepts.md`.
- No migration, no setting and no dependency. `docs/operating/personal-data.md` stays true, because a failed mail still loses its recipient and its content.
