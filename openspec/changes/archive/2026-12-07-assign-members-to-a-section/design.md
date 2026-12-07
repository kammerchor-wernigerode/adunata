## Context

`server/src/members.rs` keeps the members with first name, last name, mail address, language and the flags active and organizer. `server/src/sections.rs` keeps the sections in table `sections` (migration `0008_create_sections.sql`) and deletes one with a plain `DELETE`. Today no table refers to `sections`, as the data model in `docs/arc42/08-cross-cutting-concepts.md` says. The member routes require an organizer session. `invitations::PersonalLink` loads a whole `Member`, but the response page sends only the fields of `InvitationPage`, which holds the first name and no other member data. The client shows members in `client/src/routes/_organizer/members/index.tsx` and edits them in `-components/MemberForm.tsx`, which already uses `NativeSelect` for the language.

## Goals / Non-Goals

**Goals:**
- Store one section or none per member and let an organizer set it on the form of a member.
- Show the section in the member list.
- Keep members when their section is deleted.
- Keep the section away from everyone but organizers.

**Non-Goals:**
- The filter group "Section" of the member list, member counts on the list of sections, the list "Members" in the form of a section and deletion texts that name members. Each comes with an issue of its own.
- Showing sections on the overview of a gathering, several sections per member, divisions of a section and projects.

## Decisions

### Decisions taken from the issue

- A member has one section or none, so every count counts a member once.
- The section of a member is personal data. An ensemble processes it on the ground of legitimate interest, because it cannot plan a rehearsal without it.
- Only organizers see the section of a member. The response page and the data the server sends for a personal link never hold it.
- The form of a member gets the select "Section" after the language. Its first option is "No section". The sections follow in their order. The hint reads "Only organizers see the section." Without a section the field is hidden.
- The member list shows the section as plain text, never as a label. In a wide container it stands between name and mail address. In a narrow container it stands before the mail address on the second line. A member without a section shows nothing there.
- Deleting a section leaves its members without a section. Their invitations and responses stay.
- The German texts are "Register", "Kein Register", "Nur Organisatoren sehen das Register." and "Dieses Register gibt es nicht mehr. Wähle ein anderes."

### A nullable foreign key with `ON DELETE SET NULL`

A new migration `0009_assign_members_to_sections.sql` adds `members.section_id BIGINT NULL REFERENCES sections (id) ON DELETE SET NULL`. Existing rows get `NULL`. The database then holds the rule that a deleted section leaves its members without one, so `sections.rs` needs no change to its deletion and knows nothing about members. A join table was the alternative. It would allow several sections per member, which the issue puts out of scope.

Not architecturally significant: the column is an internal detail of the schema that no operator or running instance notices beyond the feature itself.

### `sectionId` on the API of the members

`Member`, `NewMember` and `MemberChange` gain `sectionId`, an optional id that serializes as `null` without a section. The client looks up the name in the list of sections it loads anyway, so the member API needs no name and stays one table. `NewMember` takes the section too, because the form of a new member offers the select.

Not architecturally significant: it extends an internal API between client and server of the same release.

### Unknown section is a field error

A save with a `sectionId` that names no section answers 422 with the code `invalid` at the field `sectionId`, the same shape as every other field error in `validation.rs`. The server detects it from the foreign key violation of the insert or update, so a section deleted between loading the form and saving it is caught too. The form shows "This section no longer exists. Choose another one." at the field "Section" and reloads the sections.

Not architecturally significant: it follows the existing pattern of field errors.

### The personal link stays free of the section

`PersonalLink` keeps loading the whole `Member` for the server's own use, and `InvitationPage` keeps its fields. A test of the invitation page asserts that its JSON for a member with a section has no key `sectionId` and does not contain the name of the section. Mails build their text from first name, gathering and link only, and stay so.

Not architecturally significant: no behaviour an operator sees changes.

## Affected arc42 sections

- `08-cross-cutting-concepts.md`, data model: the diagram gains the relation from `sections` to `members`, the row of `members` names the section and the row of `sections` no longer says that it has no relations to other tables. The paragraph below the table says that deleting a section sets the section of its members to none instead of deleting them.

No decision record is drafted, because no decision is architecturally significant.

## Risks / Trade-offs

- A migration on `members` touches every row. → The column is nullable without default, so Postgres adds it without rewriting the table.
- New personal data could leak through a route outside the organizer routes. → Only the member routes serialize `Member`, and the test of the personal link guards the one other path that loads it.
