## Why

An organizer can define the sections of the ensemble, but no member belongs to one. Adunata therefore cannot say who sings or plays in which section. This change is the first slice of issue #161: it stores the section of a member and lets an organizer set it on the form of a member. Every later part of the issue, such as the filter of the member list and the bulk list in the form of a section, builds on it.

## What Changes

- A member has one section or none. A migration adds a nullable reference from `members` to `sections`, and every existing member starts without a section.
- The API of the members carries the section as `sectionId` on reading, adding and changing a member. A save that names a section that does not exist is refused at the field `sectionId` with the code `invalid`.
- Deleting a section leaves its members without a section. Their invitations and responses stay. The deletion keeps its current texts.
- The form of a member gets the select "Register" after the language, with the first option "Kein Register", the sections in their order and the hint "Nur Organisatoren sehen das Register." The field is hidden while no section exists.
- The member list shows the section of each member as plain text, between name and mail address in a wide container and before the mail address on the second line in a narrow one.
- Only organizers see the section. The response page, the data of a personal link and every mail never hold it.
- "Member data" of `member-roster` names the section in place of the sentence that Adunata stores no other personal data.

Left for later issues: the filter group "Register" of the member list, member counts on the list of sections, the list "Mitglieder" in the form of a section and deletion texts that name members.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `member-roster`: the member data gains a section, the form of a member gains the select "Register" and the member list shows the section.
- `ensemble-sections`: deleting a section leaves its members without a section.

## Impact

- `server/migrations/`: a new migration adds `members.section_id`.
- `server/src/members.rs`: `Member`, `NewMember`, `MemberChange`, the queries and the validation of the section.
- `server/src/invitations.rs` and `server/src/responses.rs`: unchanged in behaviour, but a test proves that the data of a personal link holds no section.
- `client/src/routes/_organizer/members/`: the form and the list, with the generated API client.
- `server/locales/de.ftl` and `server/locales/en.ftl`: new texts.
- `docs/arc42/08-cross-cutting-concepts.md`: the data model names the relation from members to sections.
