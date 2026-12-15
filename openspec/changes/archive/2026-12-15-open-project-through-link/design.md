## Context

See proposal.md for the motivation. The change builds on the unarchived changes `add-projects` and `add-project-line-up`, whose code is merged.

- `server/src/secret.rs` creates a secret of 256 bits with `generate`, hashes it with `hash` and reads it from `Authorization: Bearer` with `from_authorization`.
- `PersonalLink` in `server/src/invitations.rs` resolves `invitations.secret_hash` and answers 404 for an unknown or revoked secret. `responses.rs` serves `GET /api/invitation`, `PUT /api/invitation/response` and `GET /api/invitation/calendar` through it, with `link_state`, `attendees`, `offers_calendar`, `store` and `stored`.
- `invitations::place_line_ups` inserts invitations, not notified and without a secret, for every active member of a line-up at gatherings that are neither cancelled nor ended. `projects::add_members` locks the project row `FOR UPDATE`, then `gatherings::lock_open_in_projects`, then inserts into `line_ups` and places the members.
- `responses::expire` clears comments and calls `invitations::delete_of_gatherings_ended_before`.
- `api.rs` lists the operations that answer without a session in a test that calls every other operation without one and expects 401.
- On the client, `client/src/routes/invitation/` holds the response page with `-personalLink.ts`, `Attendees.tsx` with the fixed id `attendees-heading`, `CalendarDownload.tsx`, `ResponseSummary.tsx` and `ownAnswer.ts`. `ResponseForm.tsx` in `client/src/components/` renders its question as an `h2` that labels the status choice. `ProjectDescription.tsx` and `DeleteProject.tsx` sit in `client/src/routes/_organizer/projects/-components/`. `RootLayout` shows no navigation to a visitor without a session.
- The client integration tests run in jsdom, so only the end-to-end tests can measure layout, colours and reflow. Those run the release binary against PostgreSQL in Docker Compose and reach no server function.

## Goals / Non-Goals

**Goals:**
- Asked members, links to projects and stored declines as data, with server code that creates and revokes links for the tests.
- The routes behind a link to a project, joining the line-up by an answer and the page at `/project` with its invalid state, as the issue words them.

**Non-Goals:**
- Everything the issue lists as out of scope, which #211, #216, #217, #218 and #219 build. No route and no page of organizers creates, lists or revokes asked members or links, and no mail carries a link to a project.

## Decisions

### Rules the issue settled
The change keeps every decision of the issue as it stands: the asked member, what a link to a project is, the page behind it with its states, texts, sizes and focus, the page of an invalid link, the sentence of "Delete project" and the tests. Intake settled one reading, which this change keeps too. Revoking a link exists only as server code that the tests call. Its button and the revocation when a member leaves the line-up or the asked members are #218.

### Tables
Migration `0014_open_projects_through_links.sql` creates two tables.
- `project_links` with `project_id` and `member_id`, both with a foreign key `ON DELETE CASCADE` and together the primary key, `secret_hash BYTEA UNIQUE`, which is null once the link is revoked, `asked BOOLEAN NOT NULL` and `created_at`. A row holds the one link of a member to a project and whether the member is asked.
- `asked_declines` with `project_id`, `member_id`, `gathering_id`, `comment` of at most 2000 characters and `changed_at`. The primary key spans all three ids. `(project_id, member_id)` references `project_links` and `gathering_id` references `gatherings`, both `ON DELETE CASCADE`.

Deleting a project therefore deletes its links, asked members and declines, and deleting a member or a gathering removes what refers to it. Alternative: derive "asked" from a row in `project_links` without a row in `line_ups`. Rejected, because the issue names a member who is neither asked nor in the line-up, whose link must fail, and a derived state cannot hold that member. Alternative: one table per concept, links apart from asked members. Rejected, because the issue stores the asked member with the hash of the link, and a member of the line-up who keeps the link is the same row with `asked` false.

### Module `project_links`
A new feature module `server/src/project_links.rs` writes both tables. It holds the extractor `ProjectLink`, which takes the secret from `Authorization: Bearer`, finds the row by `secret::hash`, and answers 404 unless the hash matches, the member is asked or in the line-up and the project is not past. A project is past once the last day of its last gathering, counting cancelled ones, lies before the date of the instance. A project without a gathering is never past, as `Project.past` already says. The extractor yields the project id, the member and whether the member is in the line-up.

The functions that create a link and revoke one live in `project_links::testing` under `#[cfg(test)]`, as `invitations::testing` does, because no route calls them yet and any warning fails the build. Creating a link for a member and project stores the hash of a new secret in place of the old one, so a newer link replaces the older. It sets `asked` unless the member is in the line-up. #216 and #218 move them out of `testing` when their routes call them.

The module further offers the stored declines of an asked member, stores a decline, hands the declines of a member over when the member leaves the asked state, and deletes or clears declines for the retention.

### Routes
`responses` serves the routes behind a link to a project, as it serves those behind a link to a gathering, because it owns the response page, `store`, `attendees` and the calendar route. All three take `ProjectLink`, and `api.rs` adds them to the operations without a session.
- `GET /api/project` answers `ProjectPage` with `name`, `description`, `firstName`, `inLineUp` and `gatherings`, a list of `ProjectPageGathering` by first day. Each holds `id`, `title`, `places`, `firstDay`, `lastDay`, `lastDayToAnswer`, `state` as `LinkState`, `otherProjects`, `response`, `attendees` and `calendar`. For an asked member the list holds every gathering of the project, `response` holds the stored decline or the response of an invitation the member has there through another project, and `attendees` is always null. For a member of the line-up the list holds the gatherings with an invitation of the member, and `attendees` follows the rule of the response page.
- `PUT /api/project/gatherings/{id}/response` takes `ResponseValues` and answers 200 with the stored values, 404 for a gathering the link does not open and 422 with the codes of `PUT /api/invitation/response`. An asked member gets `deadlinePassed` also for a decline.
- `GET /api/project/gatherings/{id}/calendar` answers the calendar file of that gathering under the rule of `offers_calendar`, and 404 otherwise. This settles the open question of the issue: the gathering id travels in the path and the secret in the header, as for every personal link.

The client tells the first Yes of an asked member from `inLineUp` before the save and the saved status, so the answer carries no extra field.

### Answering through a link to a project
Every answer runs in one transaction that first locks the project row `FOR UPDATE` and reads the state of the member again, so two cards that save at once wait for each other. A member of the line-up then stores the response at the own invitation. A Yes or Maybe of an asked member always joins the line-up, also at a gathering where the member already stands through another project. A decline of an asked member goes to the invitation the member has at that gathering through another project, and without one to `asked_declines`.

A new public function of `invitations` records an answer through a link to a project. For a gathering and a member it inserts the invitation when there is none, marks it notified, gives it the hash of a fresh secret when it was not notified yet and has none, and returns its id, so `responses` stores the response there. Joining calls it for the answered gathering and for each handed-over decline, which covers an inactive member whom `place_line_ups` skips.

Joining keeps the order of locks of `add_members`: the project, then `gatherings::lock_open_in_projects`, then invitations. A new public function `projects::join_line_up` inserts into `line_ups`, calls `place_line_ups` and is what `add_members` calls for its members too. `project_links` sets `asked` to false and hands over the declines. `join_line_up` stores each handed-over decline through one public function of `responses`, which owns the table of responses, so `projects` depends on `responses` and `project_links`. Each decline at a gathering that is neither cancelled nor ended becomes the response No with its comment, and the other declines go. The answered gathering gets its response. Every invitation that holds such an answer counts as notified, see below. The other gatherings keep the invitations from `place_line_ups`, not notified yet. Alternative: write the join in `responses`. Rejected, because `line_ups` belongs to `projects` and placing belongs to `invitations`.

An inactive asked member who answers Yes joins the line-up and stands only at the answered gathering and at the gatherings of the stored declines, because `place_line_ups` places no inactive member and the line-up rules give an inactive member no new gathering. The member's own answer is no placement by the line-up. The issue is silent on it.

An asked member whom an organizer adds by hand leaves the asked state in `add_members`, and the stored declines become No as on joining. Without that they would vanish from the page that the member then sees as a member of the line-up. The issue is silent on it.

### An answer through the link notifies
The issue gives "not notified yet" only to the gatherings the member did not answer. An invitation answered through a link to a project therefore turns notified, so "notified" now means that a mail named the gathering or that the member answered it through the link. The delta of `invitations` modifies "Not notified invitations" and "Notified invitations" of `add-project-line-up` for it. A notified invitation has a link of its own by the requirement "Personal link", and `MailNotice.tsx` warns "link revoked" for a notified invitation without one. The function above therefore gives such an invitation the hash of a fresh secret when it was not notified yet and has none. No mail carries that secret. A notified invitation without a secret has a link that an organizer revoked, and it stays revoked, so the overview keeps warning "link revoked" until a resend. A resend replaces it with one that a mail carries. So the overview shows the answer without a warning, the page of one invitation offers resend and revoke as usual, and cancelling the gathering mails the member who accepted it. An answer that passes its checks, a decline of an asked member included, then locks the open gatherings of the project and runs the checks and the read of the member's invitation again under that lock. So a cancellation or a placement through another project at the same moment either comes first and the answer sees it, or waits and then sees the answer, and a cancellation mails the member who accepted. A refused answer takes no lock of a gathering. `join_line_up` keeps taking the lock of the open gatherings itself, so no caller can skip it, and a caller that holds it already loses no time. `add_members` reads which members are active only under these locks. Alternative: leave the answered invitation not notified. Rejected, because a cancellation would then not reach a member who accepted, and "Notify members" would invite the member to a gathering already answered. Alternative: notified without a secret, and the client hides the warning for it. Rejected, because the page of one invitation would then say "link revoked" for a link that never existed.

### Retention
`responses::expire` asks `project_links` to clear the comments of declines and to delete declines at gatherings whose last day lies before the dates it already computes, in the same transaction. The asked member stays.

### The page at `/project`
The route `client/src/routes/project/index.tsx` has `staticData: { width: 'reading' }` and reads the secret with `useFragmentSecret`. Its parts sit in `client/src/routes/project/-components/`. The page follows the response page. Its first `Section` holds the `h1` through `PageTitle`, the muted line from `formatSpan` and `gatherings-count` over the gatherings in the data, a live region, the paragraph, `ProjectDescription` and the status line. The cards follow as `ProjectCard`, one `Section` each with `aria-labelledby`, then `PastGatherings` as a `Collapsible`.

Every card keeps its own view state, keyed by the secret and the gathering id, as the response page keeps it per secret, so a refetch after one card saves replaces no draft of another card. A card renders `ResponseForm` with the question "Are you coming to {title}?" as the name of the status choice but not as a visible heading, because the card already shows the title as `h2`. `ResponseForm` gains two props for this: one that keeps the question only as the accessible name, and one that puts the focus on the chosen option when "Change response" opens the form. The summary of a saved card is a paragraph with `tabIndex={-1}` that takes the focus after the save.

The cards take the shared parts that now serve two routes, which therefore move:
- `ProjectDescription.tsx` to `client/src/components/`.
- `ownAnswer.ts` to `client/src/lib/`.
- `authorization` from `-personalLink.ts` to `client/src/lib/personalLink.ts`, which both routes import.
- `CalendarDownload.tsx` to `client/src/components/`, taking the function that loads the file, so the card passes the route of the project.
- The groups and the counts of `Attendees.tsx` become `AttendeeGroups.tsx` in `client/src/components/`. The response page wraps it in its section with a heading id from `useId`, and a card wraps it in a `Collapsible` whose trigger reads `attendees-heading`. This settles the open question of the issue about the fixed id.

The page of an invalid link is the page of the response page with another text. It becomes `InvalidLink.tsx` in `client/src/components/`, which takes the text and adds the contact sentence. Both routes use it. A failed load throws to `RouteError`, as the response page does. The grid of the variant `choice` of `RadioGroup` alone would put "Yes" and "Maybe" side by side above "No" between 12.5 and 19 rem. The prop of `ResponseForm` for a card therefore also gives the status choice one column below 19 rem of the width of its form, so "Yes", "Maybe" and "No" stand one below the other there. The response page keeps its grid. The cards carry a border that forced colours draw in `CanvasText`.

### Sentence of "Delete project"
The issue gives the sentence "This also removes the line-up, the asked members and the links to the project." without a condition, and only the gatherings decide the second sentence. No page of organizers knows asked members or links yet, so the sentence always stands. `DeleteProject.tsx` therefore no longer reads the line-up, and its error with a retry for a line-up that fails to load goes with it. The key `line-up-delete-consequence` gives way to `project-delete-removes`.

### Names of keys
New catalog keys start with `project-link-`, such as `project-link-asked`, `project-link-line-up`, `project-link-answered`, `project-link-question`, `project-link-joined`, `project-link-past`, `project-link-no-response` and `project-link-invalid`. The page reuses `project-full-description`, `project-also-in`, `gatherings-count` and the keys the issue lists.

### Tests
Server integration tests in the `integration` modules create asked members and links through `project_links::testing`. They cover the secret and its hash, the log after opening and saving, both directions of 404 between the kinds of links, the gatherings and the data per kind of member, declines, joining with declines, two joins at once, the inactive asked member, adding by hand, notified invitations with their cancellation, expiry, revocation, a newer link, deletion of the project, a member neither asked nor in the line-up, the retention and the sentence of the session test in `api.rs`.

Client integration tests drive the page against the generated mocks: every state of a card, the status line, the past gatherings, both paragraphs, the focus after the first Yes and after "Change response", a failed save, two open cards, the page of an invalid link and the sentence of "Delete project".

The end-to-end test `client/e2e/project.e2e.ts` cannot call server code, and no route creates a link. It writes the asked member, the line-up and the hash of a secret it chose with SQL into the database of the test stack, through `psql` in the Compose service of PostgreSQL. The global setup exposes the name of the Compose project for this. It checks 320 px, 390 px with text at 200 %, 1280 px, 1, 4 and 12 gatherings, gatherings of 1, 3, 7 and 14 days, names of 100 characters, light and dark with axe and the borders of the cards in forced colours. Alternative: a route or command that creates links for tests. Rejected, because the issue wants no interface that creates them.

### Order of archiving
The delta of `projects` modifies "Project data" of the change `add-projects` and "Line-up of a project" and "Deleting a project" as the change `add-project-line-up` leaves them. The delta of `invitations` modifies "Not notified invitations" and "Notified invitations", which `add-project-line-up` adds. `add-projects` and `add-project-line-up` therefore archive before this change.

### Significance
- The link to a project as a second kind of personal link: not significant, because it follows ADR 0011 unchanged, with a secret of 256 bits in the fragment, only its hash stored and the secret only in `Authorization: Bearer`.
- Its expiry at the end of the project: not significant, because members notice it and no operator does.
- Tables `project_links` and `asked_declines`: not significant, because they extend the data model through a migration that runs at start-up as every migration does.
- The module `project_links` and its dependencies: not significant, because they follow the modular monolith of ADR 0007, which restricts no direction.
- Which invitations count as notified, and a secret that no mail carries for an answered invitation: not significant in the sense of [ADR 0001](../../../../docs/decisions/0001-record-architecture-decisions.md), because they change no structure, quality attribute, dependency, interface or construction technique. They are rules of the domain, which the delta of `invitations` holds, and ADR 0011 covers the secret itself unchanged.
- Declines in the retention: not significant, because they follow the periods the operator sets already.
- Every other decision is not significant, because only members and organizers on pages notice it.

No decision is significant, so the change drafts no record.

### Architecture documentation
- `docs/arc42/05-building-block-view.md`: add `project_links` to the diagram and the table with its responsibility, interface and dependencies, add the dependencies of `responses` and `projects` on it, of `responses` on `projects` and of `projects` on `responses`, and name the routes behind a link to a project at `responses`.
- `docs/arc42/06-runtime-view.md`: a section "Answering through a link to a project" with the sequence of opening, declining and joining the line-up with its locks.
- `docs/arc42/08-cross-cutting-concepts.md`: add `project_links` and `asked_declines` to the diagram and the table of the data model with `project_links` as their writer, say in the row of `invitations` that notified also covers an answer through a link to a project, extend the reads across modules, say in "Authentication and authorization" that the routes behind a link to a project answer without a session, describe the link to a project with its extractor and expiry and the secret of an answered invitation in "Personal links", and add the declines to "Retention of personal data".
- `docs/arc42/12-glossary.md`: add "Asked member" and "Link to a project", widen "Personal link" so it names both kinds, and say in "Invitation" that an answer through a link to a project also gives an invitation its link and makes it notified.
- `docs/operating/configuration.md`: the description of `response-days` and `comment-days` names the stored declines of asked members.

## Risks / Trade-offs

- [Every answer through a link to a project locks the project row] → Answers are short transactions of single members, and the lock keeps a join and a decline of the same member apart.
- [An answered invitation holds the hash of a secret that nobody received] → The secret has 256 bits and exists nowhere, so the link opens nothing in practice. A resend or a revocation replaces it.
- [A decline at a gathering that left the project stays until the member joins or the retention deletes it] → The page and the join consider only gatherings of the project, so the row has no effect.
- [The end-to-end test writes SQL] → It writes only rows that the migration defines, and the server integration tests cover the server code that creates them.

## Migration Plan

The migration adds two empty tables. After it ran, the previous binary refuses to start, because its guard in `server/src/database.rs` rejects a database with migrations it does not know. Rolling back therefore follows "Updates" in `docs/operating/installation.md`, which restores the backup taken before the update.
