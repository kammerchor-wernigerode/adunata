## Why

Organizers keep the list of asked members of a project, and the reviews of that work left gaps. The page of a member says "link works" for a past project whose link no longer opens, "Back" after a send lets an organizer mail the same members a second time, and the page "Edit line-up" does not say that removed members lose their link. A few states of the section "Asked" and of "Add to the line-up" are wrong, and some tests prove less than their names say.

## What Changes

- The server reports the state of the link of a member to a project as `active`, `revoked` or `expired`, in place of the boolean `active`, with the same expiry rule that refuses the link when a member opens it. **BREAKING** for the field `link.active` of `GET /api/projects/{id}/line-up/{memberId}`, which only the client of Adunata reads.
- The page of a member in a past project shows "link expired", in German "Link abgelaufen", and no "Revoke link". The sentence "The link to the project stops working then." is missing there.
- Each member of `GET /api/projects/{id}/line-up` carries whether the link to the project works now, and the status line of the page "Edit line-up" ends with "{count} links to the project stop working" for the members ticked for removal whose link works.
- After a send in the selection of members for a project, "Back" from the page of the project shows the choice without the ticks of the members just invited.
- The section "Asked" opens once the line-up has loaded empty, also after a failed first load, and stays folded while the line-up fails to load.
- A failed load of the asked members shows its alert inside the section "Asked" under the heading "Asked". When the asked members fail while the section "Line-up" shows its error, because the line-up or the sections fail, the page shows one alert in the section "Line-up" whose "Try again" loads the failed lists and the asked members again.
- After "Add to the line-up" the page reads the member again on every path, also when the check after the save fails or throws.
- The notice about skipped asked members in the selection for a project counts against the same list of asked members as the ticks.
- Tests close the gaps the reviews found: the invalidation after a send, the waits of two tests of the section "Asked", the positive control of a server test and the sizes 1 and 18 with the row of the longest content in the browser tests. The doc comment of `sql` in `client/e2e/project.e2e.ts` gives its real reason.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `projects`: the state of the link on the page of one member and in the reads of the line-up, the status line of the page "Edit line-up", "Back" after a send in the selection for a project, the notice about skipped asked members, the opening and the error of the section "Asked", "Add to the line-up" after a failed check and the sizes of the section "Asked".

## Impact

- Server: `server/src/project_links.rs` (`ProjectLinkState`, `link_state`, `resolve`), `server/src/projects.rs` (`LineUpMember`, `line_up`), the OpenAPI document and both locale files.
- Client: the generated API client and its mocks, `projects/$projectId/members/$memberId/-components/ProjectLinkSection.tsx`, `RemoveFromLineUp.tsx` and `AskedLineUp.tsx`, `projects/$projectId/line-up/index.tsx`, `projects/$projectId/invite/index.tsx`, `components/invite/ChoiceStep.tsx`, `projects/-components/ProjectAsked.tsx` and `ProjectLineUp.tsx`.
- Tests: `server/src/project_links.rs`, `projects.integration.test.tsx`, `member.integration.test.tsx`, `line-up.integration.test.tsx`, `invite.integration.test.tsx` and `client/e2e/project.e2e.ts`.
- Documentation: the paragraph on links to projects in `docs/arc42/08-cross-cutting-concepts.md`.
- No migration, no new dependency and no change to mails.
