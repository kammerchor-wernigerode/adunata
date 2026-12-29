# Proposal

## Why

When an organizer changes the days, the times or the places of a gathering, no member learns of it. A member who accepted keeps the old day in their mail and their calendar, and the only way to tell them today is "Resend" for each member, which sends the text of the invitation. Issue #497 holds the decisions for a mail about the change.

## What Changes

- A save of a gathering that changes its days, its times, a time zone or its places can tell the members by mail. A change of the title, the description or the deadline alone tells nobody, and neither does a change of a cancelled gathering.
- Before such a change is saved, a dialog asks the organizer whether the members get a mail. It names how many members get it and that it leaves in 5 minutes. The organizer saves and sends, saves without a mail or cancels.
- `PUT /api/gatherings/{id}` takes the decision of the organizer in the new field `notifyMembers`. Without a decision it answers such a change with status 409 and the number of members, and stores nothing.
- The mail goes out 5 minutes after the last change of the gathering. A further change within that time starts the 5 minutes again, and the one mail that then goes out shows the newest state.
- A new mail, the change mail, uses the frame, the head, the greeting and the closing parts of the invitation mail. It adds "Changed:" to the title, a sentence that names what changed, one line with the earlier value for each changed part and a part about the answer of the member.
- The change mail compares the gathering with the state that the member heard last. A member who heard the current state gets no mail, so a change that an organizer takes back before the mail leaves reaches nobody.
- The change mail carries a new personal link for a member who can answer through it. Adunata stores the new link when it composes the mail, so the old link works during the 5 minutes.
- The change mail carries the calendar file of the gathering, which replaces the older entry in a calendar.

## Capabilities

### New Capabilities

- `gathering-changes`: Tells members by mail when the days, the times or the places of a gathering change: which changes count, who gets the mail, the question to the organizer before the save, the waiting time and the content of the mail.

### Modified Capabilities

- `gatherings`: "Edit gatherings" names the question that a save can raise and points to `gathering-changes`.
- `member-data-export`: the export holds what the member has yet to hear about a changed gathering.

## Impact

- Server, Planning: the domain of a gathering announces a changed schedule, the proposal carries the decision of the organizer, and a new port asks how many members a change would tell.
- Server, Participation: two new tables, a reaction to the new event, a use case that sends the due change mails, the change mail itself and a rule that every mail about a gathering clears what its member has yet to hear.
- Server, binary: a timer that calls the use case for due change mails, and migration `0032`.
- API: the field `notifyMembers` in the body of `PUT /api/gatherings/{id}` and the answer 409 with a body of its own. `client/openapi.json` and the generated client change with it.
- Client: a dialog in the form of a gathering, built on the dialog that asks about new links after a change of a mail address.
- Catalogs: new texts for the mail and the dialog in `server/locales/en.ftl` and `server/locales/de.ftl`.
- Documentation: `docs/arc42/05-building-block-view.md`, `docs/arc42/08-cross-cutting-concepts.md`, `docs/operating/personal-data.md` and the status of `docs/decisions/0026-calendar-file-attached-to-mails-about-a-gathering.md`.
- Operation: migration `0032` raises the oldest version of the schema, so the release before no longer starts on the database.
- No new dependency and no new setting.
