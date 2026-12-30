# Proposal

## Why

Organizers plan a season before every detail is fixed, but a gathering looks final as soon as it is stored. They write the reservation into the text fields instead, so "probably in Hannover and Celle" becomes a place with an odd name.

## What Changes

- The form of a gathering gets two checkboxes, one for start and end and one for the places, that mark them as not fixed yet.
- The word "Probably", in German "Voraussichtlich", stands before marked days and before marked places wherever a page or a mail names them, for organizers and members. In a line with the month, the month comes first.
- Setting or clearing a mark on a gathering that members know counts as a change, with the existing question about a mail and the existing change mail.
- The calendar file says `STATUS:TENTATIVE` for marked days and holds the word before marked places.
- The API carries both marks, and the export of member data holds the marks that a member heard last.
- Out of scope: a gathering without days and a gathering that is hidden from its members.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `gatherings`: marks of a gathering, their checkboxes, the place line, the rows of the list and the cancellation mail.
- `user-interface`: the word for a mark, where it stands and which parts stay without it.
- `localization`: the word may stand before a place in a German text.
- `invitations`: marks in the invitation mail and the reminder mail.
- `projects`: marks on the pages and in the mails of a project.
- `responses`: marks on the overview, the response page and in the calendar file.
- `gathering-changes`: a changed mark counts as a change, and the change mail shows it.
- `member-data-export`: the marks that a member heard last.

## Impact

- Database: one migration adds two columns each to `planning.gatherings` and `participation.heard_schedules`.
- Server: the contexts Planning and Participation, the texts of the mails, the calendar file, both catalogs and the OpenAPI document.
- Client: the form of a gathering, the shared components and hooks that write days and places, and the generated API code.
- Documentation: sections 5, 8 and 12 of `docs/arc42/`. No new dependency.
