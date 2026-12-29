# Proposal

## Why

A sign-in mail can arrive although Adunata already deleted its link. The mail waits in the outbox while the mail server is down, and the organizer loses the role or gets a new mail address in the meantime. The person then opens a link that Adunata refuses. Issue #597 reports this for the loss of the role.

## What Changes

- When a member loses the organizer role, by a revocation or by a deactivation, Adunata deletes every sign-in mail to the member that still waits, together with the unused links.
- The same holds when the mail address of an organizer changes. Today the waiting mail goes to the new address with a link that no longer works.
- A sign-in mail that was sent or that failed stays. Every other mail to the member stays too.
- A sign-in mail gets a reference, so that Access can name it to Delivery. The export of the data of a member shows this reference in `about`, where it shows `null` today.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `organizer-access`: Adds that a waiting sign-in mail goes with the unused links of its member.
- `mail-delivery`: Adds which mails such a withdrawal touches and how it meets a delivery in progress, and excepts such mail from the rule that waiting mail follows its member.
- `member-data-export`: `about` names a sign-in mail as `sign-in/<id>`.

## Impact

- Server: the revocation of the role and the reaction to the events of Roster in Access, one new event of Roster, the order of the receivers in the binary, the hourly deletion of sessions and links, which skips rows that another action holds, and the description of `about` in the OpenAPI document.
- Client: only the code generated from the OpenAPI document. No page and no text changes.
- Database: no migration. The column for the reference and its index exist.
- Documentation: sections 5, 6, 8, 10 and 11 of arc42 and the guide on personal data.
