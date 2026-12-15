## 1. Server: links and asked members

- [x] 1.1 Add a public function to `project_links` that clears the hash and the asked state of given members, and call it from `projects::save_line_up` right after the rows of `line_ups` are deleted, in the same transaction
- [x] 1.2 Add `POST /api/projects/{id}/members/{memberId}/revocation` to `project_links`, which locks the project and clears the hash of a member who is asked or in the line-up, with 204, 401 and 404
- [x] 1.3 Add `DELETE /api/projects/{id}/asked/{memberId}` to `project_links`, which locks the project, sets `asked = false`, clears the hash and deletes the rows of `asked_declines` of this project and member, with 204, 401 and 404
- [x] 1.4 Widen `GET /api/projects/{id}/asked` to `AskedMember` with names, `active`, `declineCount` and the `MailState` of the newest mail of the project, sorted by last name, first name and id
- [x] 1.5 Widen `GET /api/projects/{id}/line-up/{memberId}` to also answer for an asked member, with `asked`, `link` and `declines` read through public functions of `project_links`, and 404 for a member who is neither
- [x] 1.6 Count and list only the stored declines at gatherings that still lie in the project, in `GET /api/projects/{id}/asked` and in the widened entry

## 2. Server: "Invite again"

- [x] 2.1 Let `invite_members` take asked members among `memberIds`, deduplicate the ids, keep skipping asked members without `memberIds` and choose the kind of mail per member under the lock of the project
- [x] 2.2 Give `project_mail` the kind of mail and add `project-mail-again-subject`, `project-mail-again-preheader` and `project-mail-again-request` to both catalogs, with the sentence of `reminder-mail-reply-button` or `reminder-mail-reply-link` and their `-ensemble` variants after `project-mail-join`
- [x] 2.3 Update the descriptions of the operations in the OpenAPI annotations

## 3. Server tests

- [x] 3.1 An asked member receives no reminder of a gathering of the project
- [x] 3.2 "Invite again" replaces the link in the transaction of the mail and the old link answers 404, one send with both kinds, a member named twice and a send without `memberIds`
- [x] 3.3 The mail "Invite again" in both parts and both languages, with and without the name of the ensemble, without a description, with only gatherings that have neither ended nor been cancelled and one `VEVENT` per named gathering
- [x] 3.4 "Revoke link" and "Stop asking" queue no mail and make the link answer 404, "Stop asking" deletes the declines and keeps the record of named gatherings, and both routes answer 401 and 404
- [x] 3.5 Taking out alone and through a save of the line-up ends the asked state and the link, also after the member is added again
- [x] 3.6 The widened list of asked members and the widened entry, and the session tests in `api.rs` for the new routes
- [x] 3.7 A decline at a gathering that left the project is neither counted nor listed

## 4. Client

- [x] 4.1 Regenerate the API client with `pnpm run generate`
- [x] 4.2 Add the sentence about the link to the consequence in `RemoveFromLineUp.tsx` while the member has an active link
- [x] 4.3 Add `ProjectAsked.tsx` with the `Collapsible`, its trigger, sentence, button and list, and render it after `ProjectLineUp` on the page of a project
- [x] 4.4 Let asked members be ticked in `ChoiceStep` and `MemberRow` with `invite-asked` and `invite-invited-again`, keep them out of the preselection and add the sentence of `project-invite-check-asked` to the step "Check"
- [x] 4.5 Let the page of one member serve an asked member with its line below the heading, the declines in the section "Gatherings", `ProjectLinkSection.tsx` and `AskedLineUp.tsx` with "Add to the line-up" and "Stop asking"
- [x] 4.6 Show "{name} is no longer asked." on the page of the project through `useArrivalNotice('askedStopped')`
- [x] 4.7 Add the client keys of design.md to both catalogs
- [x] 4.8 Hide "Invite again" in `ProjectAsked.tsx` without an active asked member and show `LoadFailed` with "Try again" when the asked members fail to load
- [x] 4.9 Read the entry after a 201 of "Add to the line-up" and name success only when the member stands in the line-up, and read the member again after a failed "Stop asking"
- [x] 4.10 Invalidate the entries under `/api/projects/{id}/line-up/` after a send of the selection

## 5. Client tests

- [x] 5.1 Integration tests of the section "Asked" with 0, 1, 18 and 60 asked members, folded and open, order, declines, failed mail and missing button without a gathering that takes responses and without an active asked member, and a failed load with "Try again"
- [x] 5.2 Integration tests of the selection: no shortcut ticks an asked member, "Invite again" ticks every active asked member and shows only them, the labels and the sentence of the step "Check"
- [x] 5.3 Integration tests of the page of one member: asked, inactive asked, in the line-up with and without a link, the sentence of consequence with an active link, "Invite again" with its notice and a count of 0, "Revoke link", "Add to the line-up" and "Stop asking" with withdrawal, pause, outcome and failure, an addition that leaves the member asked and the reading of the member after a failed "Stop asking"
- [x] 5.4 End-to-end checks in `client/e2e/project.e2e.ts` that the page of a project scrolls only vertically with the section "Asked" folded and open, 60 asked members and a name of 100 characters, at 320 px and at 390 px with text at 200 %

## 6. Documentation

- [x] 6.1 Update the rows of `project_links` and `projects` in `docs/arc42/05-building-block-view.md`
- [x] 6.2 Update "Inviting members to a project" in `docs/arc42/06-runtime-view.md` for "Invite again" and for taking out that ends the link
- [x] 6.3 Update "Personal links" and the reads across modules in `docs/arc42/08-cross-cutting-concepts.md`
- [x] 6.4 Update "Asked member" and "Link to a project" in `docs/arc42/12-glossary.md`
