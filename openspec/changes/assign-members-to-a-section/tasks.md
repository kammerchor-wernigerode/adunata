## 1. Server

- [ ] 1.1 Add migration `server/migrations/0009_assign_members_to_sections.sql` with the nullable column `members.section_id` referencing `sections (id)` with `ON DELETE SET NULL`
- [ ] 1.2 Add `section_id` to `Member`, `NewMember`, `MemberChange` and `COLUMNS` in `server/src/members.rs`, and to the insert and update queries
- [ ] 1.3 Refuse a foreign key violation on `section_id` with 422, code `invalid` at the field `sectionId`, never a server error
- [ ] 1.4 Test in `server/src/members.rs`: add and change with a section, remove the section, unknown section refused, a new member defaults to no section
- [ ] 1.5 Test in `server/src/sections.rs`: deleting a section leaves its members without a section and keeps them
- [ ] 1.6 Test in the response routes: the data of a personal link for a member of a section holds no `sectionId` and not the section's name

## 2. Client

- [ ] 2.1 Regenerate the API client in `client/src/api/generated/`
- [ ] 2.2 Add the select "Register" after the language in `client/src/routes/_organizer/members/-components/MemberForm.tsx` with `NativeSelect`, the sections from the list of sections in their order, the hint and the hidden field without sections
- [ ] 2.3 Map the error `invalid` at `sectionId` to its message in `memberErrorMessage.ts`
- [ ] 2.4 Show the section's name as plain text in the rows of `client/src/routes/_organizer/members/index.tsx`, between name and mail address in a wide container and before the mail address in a narrow one
- [ ] 2.5 Add the German and English texts to `server/locales/de.ftl` and `server/locales/en.ftl`
- [ ] 2.6 Extend `members.integration.test.tsx` for the select, its hidden state, the error message and the section in the list

## 3. Documentation

- [ ] 3.1 Update the data model in `docs/arc42/08-cross-cutting-concepts.md`: the relation from `sections` to `members`, the rows of both tables and the effect of deleting a section
