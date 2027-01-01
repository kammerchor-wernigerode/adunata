# Proposal

## Why

Organizers have to know before a project how many printed copies and how many digital copies of the sheet music it needs. Adunata does not record which form a member uses, so organizers ask around for each project.

## What Changes

- A member gets a sheet music form, which is paper, digital or not specified. It holds for every project. Existing members start as not specified.
- Organizers set it in the form of a member, in the select "Sheet music", in German "Notenform".
- The section "Line-up" on the page of a project sums up the forms of its members in one line, such as "Sheet music: 15 on paper, 7 digital, 3 not specified". Without any recorded form in the line-up the line is missing.
- The export of a member holds the form.
- Only organizers see the form. Personal links, links to a project and mails never hold it.

Out of scope are a form per project, both forms for one member, an entry by the members themselves, counts of shortlisted or asked members, counts per section, the form in the member list and a change of several members at once.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `member-roster`: A member has a sheet music form or none, and the form of a member offers it.
- `projects`: The section "Line-up" on the page of a project shows how many members use which form.
- `member-data-export`: The member record holds the sheet music form.

## Impact

- Database: one nullable column in `roster.members`.
- API: `sheetMusicForm` in the members, in the line-up of a project and in the export. Requests without the key stay valid.
- Server: the contexts Roster and Participation and the export in the binary.
- Client: the form of a member, the section "Line-up" of a project and the generated API code.
- Documentation: the guide about personal data, the building block view, the cross-cutting concepts and the glossary.
- No new dependency.
