## Why

The section "Line-up" on the page of a project lists names but not how each member answered, so the artistic director opens every overview to find who declined. On a phone a line-up of 60 members fills many screens before the rest of the page shows. An organizer who invites to a gathering without a project cannot take over the line-up of a project, and an organizer who ticks a project in the form of a gathering does not learn how many members will stand at it after saving.

## What Changes

- Behind each name in the section "Line-up" stands, muted, how the member stands across the gatherings of the project that are neither cancelled nor ended and where the member stands, such as "3 yes, 1 no", in German "3 Ja, 1 Nein". Parts with 0 are left out, and a not notified invitation counts as pending.
- In a narrow container each group of the section folds behind a trigger from a line-up of 24 members on. The device remembers the choice of each group.
- The field "Apply a preselection" of the invite page gains the group "Line-up of a project" as its first group. Its search field reads "Search project or gathering".
- `/gatherings/<id>/invite` redirects to the overview for a gathering that lies in a project.
- A preview below the field "Projects" of the form of a gathering says how many members of the ticked line-ups stand at the gathering after saving, or that everyone stays when the gathering leaves a project.
- The line-up API gains the counts of each member, and each project gains the number of active members in its line-up.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `projects`: the counts behind each name, the folded groups of the section "Line-up" and the preview below the field "Projects". The capability comes from the unarchived changes `add-projects` and `add-project-line-up`.
- `invitations`: the shortcut "Line-up of a project" and the redirect of the choice for a gathering in a project.
- `gatherings`: the field "Projects" no longer rules out a preview when a gathering leaves a project.
- `user-interface`: the preview below the field "Projects" has an edge in the text colour.

## Impact

- Server: `server/src/projects.rs` adds the counts to `LineUpMember` and `activeLineUpCount` to `Project`. The OpenAPI document and the generated client change with them. No migration.
- Client: `ProjectLineUp.tsx` and `LineUpNames.tsx` on the page of a project, a new storage helper for the folded groups, `Preselection.tsx`, `ChoiceStep.tsx` and the route of the invite page, and `ProjectsField.tsx` with a new preview in the form of a gathering.
- Catalogs: new keys in `server/locales/en.ftl` and `server/locales/de.ftl`, and a new text for `invite-preselection-placeholder`.
- Documentation: the reads across modules in `docs/arc42/08-cross-cutting-concepts.md`.
