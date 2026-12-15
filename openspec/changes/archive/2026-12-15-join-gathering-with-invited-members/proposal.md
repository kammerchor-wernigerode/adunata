## Why

An ensemble that starts with projects already has gatherings with invited members and responses. Today only a gathering without invited members can join a project, so an organizer would have to cancel such a gathering, create it again and ask everyone again. Joining also changes who stands at the gathering and cannot be taken back, so the organizer needs to see the numbers and names before anything happens.

## What Changes

- A gathering with invited members may join a project while it is neither cancelled nor ended. The server no longer refuses such a join with the code `invited`.
- Joining handles each invited member by the response at this gathering. A member who accepted or accepted tentatively enters the line-up of the project and stands at its other open gatherings. A member who declined or never answered becomes asked in the project and no longer stands at the gathering, and a decline stays stored as the decline of the asked member. A member whom a line-up of a project of the gathering holds stays as is. The active line-up of the project comes to the gathering. Joining sends no mail.
- An organizer may tick two projects in one step. The rules then apply to both projects.
- Joining cannot be taken back. Leaving the project later keeps everyone at the gathering and brings nobody back.
- **BREAKING** for personal links: the old link to the gathering of a member who became asked opens the page of that member in the project and works as the member's link to the project. With two projects it opens the project that begins earliest. A link to a project the member had before keeps working. A newer mail of the project, a revocation and the end of the project stop the old link too. Every other secret still fails with status 404 on the routes of the other kind.
- The page behind the old link names the move: "{title} now belongs to {name}.".
- The field "Projects" of a gathering with invited members lists every current project and loses the sentence that only a gathering without invited members can join a project. "Save" opens the step "Check the change" instead of saving when a ticked project joins.
- The step "Check the change" names the consequences per newly ticked project with numbers, the names of the members who leave the gathering and that the change cannot be taken back. "Save and add to the project" saves the form and joins in one transaction. The server refuses the save when the outcome changed since the step opened, and the step then shows the new numbers.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `projects`: joining a gathering with invited members, the step "Check the change", the old link to a gathering that leads to a project and the notice on arrival through it.
- `invitations`: "Personal link" lets the old link of a member who became asked open the project.
- `gatherings`: "Joining and leaving projects" accepts a gathering with invited members, and "Field of the projects" lists every current project for it and opens the step.

## Impact

- Server: `gatherings.rs` (join with invited members, the check route, the confirmation on save, the lock order), `invitations.rs` (removing the members who become asked from the gathering and handing over their link and decline), `project_links.rs` (the old links to a project, resolving them, ending them with a newer mail or a revocation), `projects.rs` (`join_line_up` for the members who accepted), `responses.rs` (the notice on the page behind a link to a project), `validation.rs` (a new error code, `invited` dropped), a migration for the old links, the catalogs in `server/locales/`.
- API: a new route that checks a join, a new field of `GatheringInput` that confirms it, a new field of `ProjectPage` for the notice, the new error code `changed`.
- Client: `GatheringForm.tsx`, `ProjectsField.tsx`, a new component for the step, the response page `routes/invitation/index.tsx`, the page `routes/project/index.tsx` and the overview of a gathering for the notice after saving.
- Documentation: arc42 sections 05, 06 and 08.
