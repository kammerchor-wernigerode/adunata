# Tasks

## 1. Data and links on the server

- [x] 1.1 Add `server/migrations/0014_open_projects_through_links.sql` with `project_links` and `asked_declines` as design.md describes; verify with `cargo test` in `server/`
- [x] 1.2 Add the module `server/src/project_links.rs` with the extractor `ProjectLink`, the reading and storing of declines and `testing` with the functions that create and revoke a link, and register it in `server/src/main.rs`; verify with integration tests in it for each scenario of "Asked members of a project", "Link to a project", "Expiry of a link to a project", "Invalid links to a project" and the scenario "Deactivated member" of "Link to a project of a member who changes": the secret has 64 hexadecimal characters and only its hash is stored, an asked member stands at no gathering of the project except through another project and no mail is queued, a member of the line-up who gets a link stays not asked, a newer link replaces the older, a link after the last day answers 404 and works again once a later gathering joins, a project without a gathering keeps the link working, a revoked link, a link to a deleted project and a link of a member who is neither asked nor in the line-up answer 404 while links to gatherings keep working, and a deactivated member keeps the link
- [x] 1.3 Update the data model, "Authentication and authorization" and "Personal links" in `docs/arc42/08-cross-cutting-concepts.md` and add "Asked member" and "Link to a project" to `docs/arc42/12-glossary.md` and widen "Personal link" and "Invitation" there, as design.md describes; verify that every link of both files resolves

## 2. Routes behind a link to a project

- [x] 2.1 Add `GET /api/project` to `server/src/responses.rs` with `ProjectPage` and `ProjectPageGathering` as design.md describes, holding no attendees and no counts for an asked member; verify with integration tests that an asked member gets every gathering and no other name or count in the JSON, that a member of the line-up gets only the gatherings at which the member stands with attendees and without another member's period, beds, car, free seats, ride or comment, and that the request needs no session
- [x] 2.2 Add `GET /api/project/gatherings/{id}/calendar` under the rule of `offers_calendar`; verify with integration tests that a member who accepted gets the file of that gathering and that a gathering the link does not open answers 404
- [x] 2.3 Add `PUT /api/project/gatherings/{id}/response` for a member of the line-up and for the decline of an asked member, with the lock of the project row, the refusals of design.md and the response at an invitation the asked member has through another project; verify with integration tests that the response shows in the overview, its CSV file and the response page of the member's link to the gathering, that declining every gathering keeps the member in the line-up, that a decline keeps the member asked without an invitation, that a decline at a gathering where the asked member stands through another project goes to that invitation and shows in its overview, that Yes after the deadline answers `deadlinePassed` for a member of the line-up and a decline does for an asked member, and that a gathering the link does not open answers 404
- [x] 2.4 Make both directions of secrets fail: verify with integration tests that the secret of a link to a project answers 404 on `GET /api/invitation`, `PUT /api/invitation/response` and `GET /api/invitation/calendar`, and the secret of a link to a gathering on the three routes of a project
- [x] 2.5 Add the three routes to the operations without a session in `server/src/api.rs`; verify with the test there that calls every other operation without a session
- [x] 2.6 Verify with an integration test using `test_logs.rs` that the log holds no secret after a member opens the page and saves a response through a link to a project

## 3. Joining the line-up and notified answers

- [x] 3.1 Add `projects::join_line_up` and let `add_members` call it, with the order of locks of design.md; verify with the existing tests of the line-up in `server/src/projects.rs`
- [x] 3.2 Add the function of `invitations` that records an answer through a link to a project, inserting the invitation when there is none, marking it notified and giving it the hash of a fresh secret when it has none; verify with integration tests for each scenario of "Answer through the link notifies" and of the delta of `invitations`: after a member answers through a link to a project the overview row is notified with an active link, no mail is queued, and a cancellation of the gathering queues a mail for the member
- [x] 3.3 Join an asked member on the first Yes or Maybe in `PUT /api/project/gatherings/{id}/response` and hand over the stored declines; verify with integration tests that a decline followed by Yes leaves No, Yes and an invitation not notified yet at three gatherings with no new mail, that a decline at a gathering cancelled meanwhile creates no invitation there, that two Yes saved at once leave the member in the line-up once with both responses, that Yes at a gathering where the asked member stands through another project joins the line-up and stores Yes at that invitation, and that an inactive asked member stands only at the answered and the declined gathering
- [x] 3.4 Let `add_members` take asked members out of the asked state and turn their declines into No; verify with an integration test that an asked member added by hand keeps the link, gets the view of a member of the line-up and holds No at the declined gathering
- [x] 3.5 Verify with an integration test that deleting a project deletes its asked members, their declines and their links, keeps every invitation and queues no mail
- [x] 3.6 Add the section "Answering through a link to a project" to `docs/arc42/06-runtime-view.md` and `project_links` with its dependencies to `docs/arc42/05-building-block-view.md`; verify that every link of both files resolves

## 4. Retention

- [x] 4.1 Let `responses::expire` clear the comments of stored declines and delete stored declines after the periods of their gathering; verify with integration tests that a decline at a gathering that ended 31 days ago lost its comment, one at a gathering that ended 366 days ago is gone and the member stays asked
- [x] 4.2 Name the stored declines of asked members in the descriptions of `comment-days` and `response-days` in `docs/operating/configuration.md` and in "Retention of personal data" of `docs/arc42/08-cross-cutting-concepts.md`; verify that every link resolves

## 5. Contract and catalogs

- [x] 5.1 Regenerate `client/openapi.json` and the client API; verify with `pnpm run check:generated` in `client/` and the test `the_client_holds_the_current_document`
- [x] 5.2 Add every new text of the issue to `server/locales/en.ftl` and `server/locales/de.ftl` with the prefix `project-link-`, and replace `line-up-delete-consequence` with `project-delete-removes`; verify with the catalog tests of `server/src/localization.rs`

## 6. Shared parts of the client

- [x] 6.1 Move `ProjectDescription.tsx` and `CalendarDownload.tsx` to `client/src/components/`, `ownAnswer.ts` to `client/src/lib/` and `authorization` to `client/src/lib/personalLink.ts`, let `CalendarDownload` take the function that loads the file, split `AttendeeGroups.tsx` out of `Attendees.tsx` with a heading id from `useId`, and add `InvalidLink.tsx`; verify with `pnpm run test:integration` in `client/`, whose tests of the response page and the page of a project stay green
- [x] 6.2 Give `ResponseForm` the props for a question that only names the status choice and for the focus on the chosen option; verify with a client integration test that the choice is a `radiogroup` with that name and no heading, and that the option takes the focus
- [x] 6.3 Let `DeleteProject.tsx` always show "This also removes the line-up, the asked members and the links to the project." before the sentence of the gatherings, without reading the line-up; verify with the client integration tests of the section for 4, one and no gathering

## 7. Page at `/project`

- [x] 7.1 Add `client/src/routes/project/index.tsx` with the head, the paragraphs with the contact sentence, the description, the status line, the cards, "Past ({count})", the page of an invalid link and `RouteError` on a failed load; verify with client integration tests for both paragraphs, the status line with four and with one open gathering, the past gatherings with "Your response: No" and "No response", the invalid page with its text and contact and a failed load
- [x] 7.2 Add `ProjectCard` in `client/src/routes/project/-components/` with every state of design.md and the specs; verify with client integration tests for an open card with Yes and with No, a saved card of an asked member and of a member of the line-up with "Who is coming", the first Yes with "With it you are now in the line-up." and the paragraph that switches, deadline passed for both kinds of members, begun, cancelled, "also in", a failed save that keeps the values and two open cards where one saves
- [x] 7.3 Move the focus to the summary after a save and to the chosen option after "Change response"; verify with client integration tests that the first Yes leaves the focus on the summary with "With it you are now in the line-up." and that "Change response" leaves it on the chosen option
- [x] 7.4 Expose the Compose project from `client/e2e/global-setup.ts` and add `client/e2e/project.e2e.ts`, which writes asked members, a line-up and links by SQL as design.md describes; verify with `pnpm run e2e` in `client/` that the page with 1, 4 and 12 gatherings of 1, 3, 7 and 14 days and a name of 100 characters scrolls only vertically at 320 px, at 390 px with text at 200 % and at 1280 px, passes axe in light and dark, stacks "Yes", "Maybe" and "No" in a narrow card and keeps the borders of the cards in forced colours
- [x] 7.5 Offer "Add to calendar" on every card for which the server sends `calendar`, also after the deadline, once begun and when cancelled; verify with a client integration test of the three closed states
- [x] 7.6 Show "Who is coming" on every card of a member of the line-up for which the server sends attendees, keep "Add to calendar" while the response changes, and keep the cards with their drafts when the page fails to reload, with the error in the live region; verify with client integration tests

## 8. Integration

- [x] 8.1 Run `factory/checks.sh` in the root of the checkout and verify that it passes
