# Proposal

## Why

A project has two ways to invite members. Organizers can prepare a shortlist and send the invitations from it, or they can use "Invite members", in German "Mitglieder einladen", which cannot save a choice without a mail. An organizer who takes the second way cannot prepare anything with the team.

## What Changes

- **BREAKING** The button "Invite members" and its page go for projects. Organizers invite new members through the shortlist only.
- The old address `/projects/<id>/invite` opens the page of the project.
- "Invite again", in German "Erneut einladen", in the section "Asked" opens the dialog "Invite asked members again?", in German "Angefragte erneut einladen?". It lists the active asked members with ticks that an organizer can clear, and invites exactly the ticked ones.
- After a failed send the dialog stays open with its ticks and the error, and the page reads its data again.

"Stop asking", "Invite again" on the page of one member, the page "Invite members" of a gathering, the routes of the server and the texts of the mails stay as they are.

## Capabilities

### New Capabilities

None. The dialog belongs to the asked members of a project.

### Modified Capabilities

- `projects`: loses the requirements about the page and its button, gains the dialog and the old address.
- `invitations`: the rules of the steps "Choice" and "Check" hold for gatherings only.
- `user-interface`: the scenarios that name the page of a project go or name another page.

## Impact

- Client: `client/src/routes/_organizer/projects/`, `client/src/participation/invite/`, the state of the history in `client/src/router.ts` and the tests that open the page.
- Texts: both catalogs in `server/locales/`. No other change of the server and none of the API.
- Documentation: `docs/operating/personal-data.md` and `docs/arc42/12-glossary.md`.
- No migration, no setting and no new dependency.
- Order of the archive: this change edits requirements that `keep-project-shortlist`, `send-invitations-from-shortlist`, `correct-texts-before-mails` and `drop-product-name-from-texts` add or change, so those are archived first.
