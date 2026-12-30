# Tasks

## 1. Texts with one name

- [x] 1.1 Change the texts of the table in `design.md` that need no number of projects in `server/locales/de.ftl`, including `project-mail-reminder-preheader` with its form for two gatherings and `project-mail-reminder-titles-more`. Leave `server/locales/en.ftl` as it is. Update the German texts in the client tests that assert them, such as `join-check.integration.test.tsx`, `invite.integration.test.tsx`, `sections.integration.test.tsx`, `member.integration.test.tsx`, `project.integration.test.tsx`, `overview.integration.test.tsx` and both `line-up.integration.test.tsx`. Verify that these tests pass.
- [x] 1.2 Update the German texts of the mails in `server/src/invitations.rs` and `server/src/project_links.rs`: the cancellation sentence with one, several and no place, the requests, the three subjects and the three preheaders of the reminder, and the request and the preheaders of the mail "Notify line-up". Verify that the cancellation tests also find the places in the head of the mail and that the tests pass.

## 2. Texts with one or several projects

- [x] 2.1 Pass the number of names as `count` to `gathering-part-of` in `GatheringList.tsx`, `PartOfProjects.tsx`, `routes/_public/invitation/index.tsx` and `server/participation/adapters/src/gathering_head.rs`, and give the German text its two forms. Verify with the updated tests in `overview.integration.test.tsx`, `gatherings.integration.test.tsx`, `invitation.integration.test.tsx`, `server/src/invitations.rs` and `server/src/change_mails.rs` that one and two projects read as `user-interface` says.
- [x] 2.2 Do the same for `project-also-in` in `GatheringList.tsx` and `ProjectCard.tsx`, `line-up-nobody-text` in `InvitationActions.tsx` and `line-up-member-stays` in `RemoveFromLineUp.tsx`. Verify that a German test covers one and two projects for each of the three texts.
- [x] 2.3 Pass the number of named projects as `projects` to the preview in `ProjectsPreview.tsx`, give `projects-preview-join` its forms for one and several projects and put `projects-preview-join-both` and `projects-preview-join-several` into the plural. Verify with `projects-field.integration.test.tsx`, including two projects without a shared member in German.

## 3. Rule

- [x] 3.1 Add the unit test over the German catalog to `server/src/localization.rs` as `design.md` describes. Verify that it passes, and that it fails and names the line when `invite-gathering` reads `zu { $title }, { $span }` for a try.
- [x] 3.2 Read every text of `server/locales/de.ftl` with `name`, `others` or `place` once more for a name of a gathering, a project, a section or a place behind a preposition or an article. Verify that none is left and that the build report says why the test leaves these variables out.
