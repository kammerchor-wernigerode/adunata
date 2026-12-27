# Proposal

## Why

After an outage of the mail server a member can receive an older mail after a newer one about the same gathering or project. The link in the older mail may no longer work, or an invitation arrives after its cancellation. A mail now waits up to 24 hours with the default settings, so this can happen within hours instead of minutes.

## What Changes

- A new invitation mail or reminder withdraws every mail about the same invitation that still waits for that member.
- A new mail of a project to a member withdraws every waiting mail of that project to that member. Waiting mails to other members stay.
- The cancellation of a gathering withdraws the waiting invitation mail and the waiting reminder of each member who gets the cancellation mail.
- Each withdrawal happens in the transaction that queues the newer mail. Sent and failed mails stay.
- A member whose invitation mail never arrived still gets the cancellation mail.
- "Invite again" no longer lets a waiting mail with a replaced link go out.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `mail-delivery`: a newer mail withdraws the waiting mails to the same member about the same invitation or project.
- `gatherings`: a cancellation withdraws the waiting mails about the invitation.
- `projects`: the requirement for "Invite again" says that a waiting mail of the project is withdrawn instead of sent.

## Impact

- Application of Delivery: one more use case. The repository and the schema stay as they are.
- Participation: one more method on the port `Messages`, its adapter and the three places that queue mails about invitations, projects and cancellations.
- Tests of the server that count on an earlier waiting mail after a newer one was queued.
- `docs/arc42/`: the sections on concurrency and mail delivery and the building block Delivery.
- Pool of the server: 20 instead of five connections to the database, because more actions wait for a delivery. The installation guide names the number.
- No change to the API, the client, the settings or the dependencies.
