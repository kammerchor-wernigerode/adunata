# Proposal

## Why

After an organizer corrects the mail address of a member, every link in the old mailbox keeps working. A personal link is the only proof of who answers, and an unused sign-in link gives access to the organizer functions. Today an organizer has to resend or revoke each invitation by hand to close this.

## What Changes

- A change of the mail address of a member stops every personal link to a gathering or a project and every unused sign-in link that went to the old address.
- The sessions of an organizer stay.
- When at least one link would stop working, the form of the member asks in a dialog before it saves. The dialog names the number of links and offers to save and send new links, to save without sending and to cancel.
- New links go out with the mails that exist today, wherever Adunata can send such a mail.
- `PUT /api/members/{id}` takes the optional field `newLinks` and answers 409 with the number of links while the decision is missing.
- A change of only the name, or of only upper and lower case in the address, stops no link and asks nothing.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `member-roster`: the question before a change of the address and the answer of the route while the decision is missing
- `invitations`: links to gatherings stop and are replaced after a change of the address
- `projects`: links to projects, with old links to gatherings, stop and are replaced after a change of the address
- `organizer-access`: unused sign-in links stop and sessions stay after a change of the address

## Impact

- Server: the crates of Roster, Participation and Access, the read of waiting mail in Delivery and the wiring in `server/src/roster.rs`. No migration and no new dependency.
- API: `PUT /api/members/{id}` and the generated client in `client/src/api/generated/`.
- Client: `MemberForm.tsx` and a new dialog next to it, with new entries in `server/locales/en.ftl` and `server/locales/de.ftl`.
- Documentation: `docs/arc42/05-building-block-view.md`, `docs/arc42/08-cross-cutting-concepts.md`, `docs/arc42/10-quality-requirements.md`, `docs/arc42/11-risks-and-technical-debt.md` and `docs/operating/personal-data.md`.
