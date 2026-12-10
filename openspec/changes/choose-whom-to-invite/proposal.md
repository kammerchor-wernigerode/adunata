## Why

The overview of a gathering offers one large button that mails every active member who is not invited yet, and hides the choice of single members in a collapsed list without search. Most gatherings are for a part of the ensemble, one press sends up to 60 mails and a sent mail cannot be called back. An organizer who wants the people of an earlier gathering has to tick them one by one from memory.

## What Changes

- **BREAKING** for organizers: the overview loses the button "Invite all {count} active members not invited yet" and the collapsed list "Choose members to invite". A link "Invite members", or "Invite more members" once someone is invited, opens a new page instead.
- A new page below the gathering lets an organizer choose members in the step "Choice" and confirm in the step "Check". Each step has its own entry in the history and survives a reload.
- The step "Choice" has a search, the views "All" and "Selected", a status line, "Clear all ticks" and the combobox "Apply a preselection". A preselection ticks the invitees of another gathering or all active members and never removes a tick.
- The step "Check" names the count and the names per section and warns that a sent mail cannot be called back before it sends.
- After sending, the overview opens with "{count} members invited." as a success alert that takes the focus.
- The shadcn component `command` joins `client/src/components/ui/`.
- The server stays as it is. The client always sends `memberIds`.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `invitations`: "Invite active members" replaces the action "invite all" by the choice with preselections and the step "Check".
- `responses`: "Gathering without invitations", "Failures on the overview" and "Invitation buttons of the overview at enlarged text" follow the new link.

## Impact

- Client: `client/src/routes/_organizer/gatherings/$gatheringId/` gets the route `invite/` with its components. `InvitationActions.tsx` shows the link, `InviteMembers.tsx` goes away. `SearchField` gets an optional placeholder. `client/src/router.ts` gets the history state of the page.
- Catalogs: `server/locales/en.ftl` and `server/locales/de.ftl` lose `invitations-invite-all`, `invitations-choose` and `invitations-invite-chosen` and gain the texts of the page.
- Dependencies: `command` of shadcn brings `cmdk`, MIT licensed.
- Docs: the runtime view of inviting in `docs/arc42/06-runtime-view.md`.
- Server, API and database: no change.
