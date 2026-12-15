## Context

See proposal.md for the motivation. The change builds on the unarchived changes `add-projects`, `choose-whom-to-invite` and `order-gathering-list-by-project`, whose code is merged.

- `invite_members` in `server/src/invitations.rs` stores an invitation with the hash of a new secret and queues its mail in one transaction, under the lock of the gathering row that `gatherings::find_for_update` takes. `rotate_and_enqueue` serves resend and reminder. `remind_pending` reminds every invitation without a response whose `secret_hash` is set. `cancel_gathering` mails every invitation of the gathering. `revoke` sets `secret_hash` to `NULL`, which `Invitation.link_active` and `OverviewRow.link_active` report.
- `server/src/gatherings.rs` writes `gathering_projects` in `create` and `change`. `create` locks the named projects with `FOR SHARE` before it inserts. `change` locks the gathering row first and the named projects afterwards. `join_error` refuses a join of a cancelled gathering and of one with an invited member.
- `server/src/projects.rs` serves the project and its gatherings. Its gatherings split into `upcoming`, the gatherings that are neither cancelled nor ended, and `pastAndCancelled`.
- `server/src/members.rs` changes `active` in `update` and in `grant_organizer`, which the command to grant the organizer role calls.
- `server/src/database.rs` tests data migrations with `MIGRATOR.run_to(n, …)` against an older schema, as `stored_locations_become_one_place_each` does.
- On the client, the overview of a gathering consists of `Overview.tsx`, `OverviewSummary.tsx` with `RemindPending.tsx`, `InvitationRow.tsx` with `MailNotice.tsx`, and `InvitationActions.tsx` with `CancelGathering.tsx`. The invite page under `$gatheringId/invite/` holds `ActionBar.tsx`, the sticky bar whose `ResizeObserver` sets `scroll-padding-bottom`, and `matchesName` in `choice.ts`. The page of a project reads its notices with `useArrivalNotice`. `joinPlaces` in `client/src/l10n/places.ts` joins names as places are joined.

## Goals / Non-Goals

**Goals:**
- The line-up as data of a project, with the invariant that every active member of the line-up stands at every gathering of the project that is neither past nor cancelled.
- The state "not notified yet" for an invitation, and "Notify members" to send the invitation mail later.
- The pages and sections of issue #212 with their texts, sizes and focus.

**Non-Goals:**
- Everything the issue lists as out of scope, which #210, #211 and #213 to #219 build.
- A gathering that the line-up filled has `invited` true, so it cannot join a second project until #217 changes the rule of joining.
- The route `invite/` of a gathering in a project still opens by its address. Sending from it fails with `inProject`, and the page shows its error. #213 redirects it.

## Decisions

### Rules the issue settled
The change keeps every decision of the issue as it stands: the rules of the line-up, the state "not notified yet", "Notify members", the reminder and the cancellation rules, the migration, the section "Line-up", the page "Edit line-up", the overview of a gathering in a project, the page of one invitation, the specs and the glossary, the tests and every quoted text. Intake settled two points, which this change keeps too. The refusal of `POST /api/gatherings/{id}/invitations` for a gathering in a project is new behaviour. A member who is inactive during the migration enters the line-up and gets no new invitation.

### Table `line_ups` and column `notified`
Migration `0013_give_projects_a_line_up.sql` adds `invitations.notified BOOLEAN NOT NULL DEFAULT true`, so every existing invitation is notified, and then drops the default, so every insert names the state. It creates `line_ups` with `project_id` and `member_id`, both `BIGINT NOT NULL` with a foreign key `ON DELETE CASCADE`, the primary key on both and an index on `member_id`. Deleting a project or a member removes its rows and leaves every invitation. The module `projects` writes `line_ups`, because the line-up is data of a project. Alternative: derive "notified" from a row of `mail_outbox` with the `invitation_id`. Rejected, because a resend after a failure and the retention of mail make that a guess, and a column states the fact.

### Placing the line-up
`invitations` gains one public function, `place_line_ups`, which inserts an invitation with `notified = false` and no secret for each pair of a given gathering and an active member of a line-up of one of its projects, optionally limited to given members. It skips a gathering that is cancelled or ended on the date of the instance and a pair that has an invitation, with `ON CONFLICT DO NOTHING`, and returns the members it placed. Every rule of the invariant has this one place:
- `gatherings::create` and `change` call it for the gathering after `write_projects`, when the gathering joins a project.
- Adding to the line-up calls it for the open gatherings of the project and the added members.
- `members::update` and `members::grant_organizer` call it for a member who turns active, with the open gatherings of the member's projects.

So `gatherings`, `projects` and `members` depend on `invitations`, besides the dependencies of `invitations` on `gatherings` and `members`. ADR 0007 restricts no direction, as with `access` and `members`. Alternative: each caller writes its own `INSERT` into `invitations`. Rejected, because three copies of the rule drift apart, and the data model gives each table one module that writes it.

### A member who becomes active again
The issue is silent on it. The invariant says that a member of the line-up stands at every open gathering of the project, and "Edit line-up" offers no checkbox for a member who is in the line-up already. Without placing, a member deactivated for a while would miss the gatherings created meanwhile with no way back. Activating a member therefore places the member, not notified, through the member form and through the command that grants the organizer role, and sends no mail.

### Order of locks
Every writer locks project rows before gathering rows before invitation rows, so two writers never wait on each other in a circle:
- Adding to the line-up locks the project row `FOR UPDATE`, then the open gatherings of the project `FOR UPDATE` in the order of their ids, then inserts into `line_ups` and places the added members.
- `change` in `gatherings.rs` calls `deleted_projects`, which locks the named projects `FOR SHARE`, before `find_for_update`, in the order `create` already has.
- Deleting a project locks its row through the `DELETE`.
- The member form locks the member row `FOR NO KEY UPDATE`, which lets a writer that holds a gathering insert a row that references the member, such as a mail in the outbox. A member who turns active then locks the projects of the member's line-ups `FOR UPDATE` in the order of their ids and their open gatherings after them. The update lock on a project conflicts with the share lock of a gathering that joins it, so the activation and the join wait for each other, and the member stands at the joined gathering either way. The command that grants the organizer role places a member only when it makes the member active, so it never waits for a gathering while it holds the row of an organizer. The form takes the guard of the last organizer, which locks every active organizer `FOR NO KEY UPDATE` before the member row, only for a change that removes an active organizer. The lock mode lets two guards exclude each other, while a writer that inserts a row that references an organizer never waits for a guard. `FOR UPDATE` would conflict with that writer's key-share lock and let a deletion and a writer of a line-up deadlock. Such a change never places the member. The form decides between the two paths by a read without a lock and starts again when the locked row shows that a concurrent change of the member made the other path the right one. So no path holds the rows of the organizers while it waits for a gathering.

The share lock of a joining gathering and the update lock of a line-up change on the same project row make them wait for each other, so a member added while a gathering joins is placed at it either way. Risks names the one race the order leaves open. The gathering lock keeps a cancellation from passing between the check of the gathering and the insert.

### API
- `GET /api/projects/{id}/line-up` returns `LineUpMember` with `memberId`, `firstName`, `lastName`, `sectionId` and `active`, sorted by last name and first name, ignoring case. It answers 404 for an unknown project.
- `POST /api/projects/{id}/line-up` takes `{ "memberIds": [...] }` and answers 201 with `Invited { count }`, the number of added members who gained an invitation. It ignores ids of inactive and unknown members and of members in the line-up already, and answers 404 for an unknown project. The client shows "Line-up saved." when the count is 0. Alternative: count the members added. Rejected, because a member who already stood notified at every gathering through another project is not "not notified yet".
- `POST /api/gatherings/{id}/notifications` answers 201 with `Invited { count }`, 404 for an unknown gathering and 422 with `cancelled` or `ended` at `gathering`, as a resend does. It takes the lock of the gathering and rotates each invitation of an active member that is not notified through `rotate_and_enqueue` with `MailKind::Invitation`, which sets `notified`.
- `POST /api/gatherings/{id}/invitations` answers 422 with the new code `inProject` at `gathering` when the gathering lies in a project.
- `Gathering` gains `invitationCount`. The form passes it in `savedGathering`, and the page of the project builds the second sentence of its notice from it. At creation every invitation comes from a line-up, so the count is the number of members of the line-up who stand at it.
- `Invitation` gains `notified`. `OverviewRow` gains `notified` and `active`, the state of the member.

### Who gets which mail
- `rotate_and_enqueue` sets `notified = true` with the new secret, so resend and "Notify members" notify, and an invitation counts as notified once its mail is queued.
- `remind_pending` selects only notified invitations and, for a gathering with projects, only those of active members. A notified invitation of an inactive member without a project keeps its reminder.
- `cancel_gathering` mails only notified invitations, also of inactive members. `ResponseCounts` gains `notified`, so the row of a cancelled gathering counts the members who received the cancellation. The question before a cancellation names only members with a mail for a gathering in a project, for one that keeps an invitation that is not notified and while the invitations are not known because the overview has not loaded or failed. It keeps the wording it opened with, so it never promises a mail that goes nowhere and the organizer confirms what they read.
- `invite_members` stores `notified = true`.
- Resend stays possible for every invitation on the overview and on the page of one invitation, also for an inactive member who is not notified, because it is a deliberate act of an organizer on one member. The rule that an inactive member gets no notification applies to the line-up, "Notify members" and the reminder, which reach many members at once.
- A revocation of an invitation that is not notified finds no secret and changes nothing.

### Migration
The same migration fills the line-ups. For every invitation at a gathering in a project it inserts the pair of project and member into `line_ups`, also for an inactive member. Then it inserts an invitation with `notified = false` for every active member of a line-up at every gathering of the project whose `cancelled_at` is null and whose last day is not before `CURRENT_DATE - 1`, skipping a pair that has an invitation. A migration is plain SQL and cannot read the time zone of the instance, and the date of the database session may lie a day ahead of the date of the instance or a day behind it. The migration therefore counts a gathering that ended yesterday by the date of the database as open, so no gathering that is still open for the instance misses its line-up. The price is that a gathering that ended yesterday for the instance may gain its line-up, not notified. Nobody receives a mail, and "Notify members" refuses an ended gathering, so the only trace is a row "not notified yet" at a past gathering. Alternative: fill the line-ups at start-up in Rust with the time zone of the instance. Rejected, because a second path of migration for one edge of one day costs more than the edge.

### Order of archiving
The deltas of `projects`, of "Joining and leaving projects" in `gatherings`, of "Deleting a project" and "Create a gathering from a project" and of "Type" in `user-interface` modify requirements that the change `add-projects` adds. "Gathering without invitations" in `responses` copies the text of the change `choose-whom-to-invite`. The delta of "Rows of the gathering list" in `gatherings` modifies the requirement as the change `order-gathering-list-by-project` leaves it. `add-projects`, `choose-whom-to-invite` and `order-gathering-list-by-project` therefore archive before this change.

### Page "Edit line-up"
The route `client/src/routes/_organizer/projects/$projectId/line-up/index.tsx` validates the search parameter `gathering` as a number, which names the overview it was opened from. Its loader reuses `loadProject`, which redirects a deleted or unknown project to the gathering list. It reads the project, `GET /api/members`, `GET /api/sections`, the line-up and the gatherings of the project, whose `upcoming` list gives the count of the sentence about the whole project. The ticks and the view live in the state of the component, because the page has no second step and the issue asks for no reload that keeps them. The view "Line-up" shows the members of the line-up and the ticks taken when the view was chosen, as the view "Selected" of the invite page does, so a row does not vanish under the pointer. The status line counts the members of the line-up against the listed members, which are the active members and the inactive members of the line-up. `usePausedValue` speaks it after 500 ms. `ActionBar.tsx` moves to `client/src/components/` and `matchesName` to `client/src/lib/matchesName.ts`, because two routes use them now. The choice "Show" is a `RadioGroup` of `RadioGroupChip`, as on the overview and the invite page. "Save" and "Cancel" navigate to the page of the project or to the overview of the gathering. "Save" passes the count in the new history state `lineUpSaved`.

### Section "Line-up" and the notices of a project
`ProjectLineUp.tsx` in `client/src/routes/_organizer/projects/-components/` stands below `ProjectGatherings`. It reads the line-up and the sections and groups by section in their order, with the group without a section last. The groups stand in a grid with `repeat(auto-fill, minmax(14rem, 1fr))` in the container of the page. Without sections the list uses CSS columns of 14 rem, and in a narrow container two columns from 9 rem. Each name carries `min-w-0` and `wrap-anywhere`, as the issue asks. The page of the project reads `lineUpSaved` with `useArrivalNotice` next to `saved` and `savedGathering`. `DeleteProject.tsx` reads the line-up and starts its sentence with "This also removes the line-up." while the line-up has a member. For a project without a gathering and with a line-up that sentence stands alone. The issue gives it no case of its own, and saying nothing would hide what the deletion removes. For the same reason a line-up that fails to load shows the error with a retry in the section "Delete project", as `ProjectLineUp` does, instead of leaving the sentence out. A line-up gone with its project shows nothing, because the page then leaves for the gathering list.

### Overview of a gathering in a project
- `NotifyMembers.tsx` next to `RemindPending.tsx` builds the button and the dialog from the shadcn `Dialog`. `DialogContent` takes `onOpenAutoFocus` to put the focus on "Back". The names come from the rows of the overview that are active and not notified, joined with `joinPlaces`, with more than twelve behind a `Collapsible` "Show names". After the server accepts, the summary shows the notice as an `Alert` of the kind success with `tabIndex={-1}`, which takes the focus once the overview has reloaded.
- `OverviewSummary.tsx` counts the remind button from rows that are pending, notified, with an active link and, in a project, active. It counts the notify button from rows that are active and not notified.
- `MailNotice.tsx` renders nothing for a row that is not notified. `InvitationRow.tsx` shows "not notified yet" muted below "Pending" and, in a project, "Inactive".
- `InvitationActions.tsx` names the section "At this gathering" for a gathering in a project, shows no link to invite and offers "Add member" through a new `AddMember.tsx`, one link per project with the projects that `Gathering.projects` names, in their order by name. Each link carries `h-auto min-h-11 py-2 whitespace-normal`, as the issue asks, and opens `/projects/<id>/line-up?gathering=<id>`. It shows the notice of `lineUpSaved` where it shows the notice of `invited`. It switches the empty state to "Nobody at this gathering yet".
- `CancelGathering.tsx` asks the question for a gathering in a project.
- The page of one invitation shows "not notified yet" for a row that is not notified and hides "Revoke link".

### Names of keys
Catalog keys of the line-up start with `line-up-` and those of "Notify members" with `notify-`. The pages reuse `member-save`, `member-cancel`, `member-inactive`, `status-pending`, `overview-remind-back`, `error-unexpected` and `gathering-saved`.

### Significance
- Table `line_ups` and column `invitations.notified`: not significant, because they extend the data model through a migration as `add-projects` did, and an operator notices no new behaviour of the instance.
- The migration that fills the line-ups: not significant, because it runs at start-up like every migration and its rollback is the restore of the backup that "Updates" in `docs/operating/installation.md` describes.
- The new dependencies of `gatherings`, `projects` and `members` on `invitations`: not significant, because they follow the modular monolith of ADR 0007, which restricts no direction.
- Fewer reminders and cancellations for members who are not notified: not significant, because only organizers and members notice it, not an operator.
- Every other decision is not significant, because only organizers on pages notice it.

No decision is significant, so the change drafts no record.

### Architecture documentation
- `docs/arc42/05-building-block-view.md`: draw the dependencies of `gatherings`, `projects` and `members` on `invitations`, extend the paragraph about the dependencies, and name the line-up in the rows of `projects` and `invitations`.
- `docs/arc42/06-runtime-view.md`: the section "Inviting members" gains the refusal for a gathering in a project and a second sequence for placing the line-up and "Notify members", which store invitations without a mail and queue the mail later.
- `docs/arc42/08-cross-cutting-concepts.md`: add `line_ups` to the diagram and the table of the data model, with `projects` as its writer, add `notified` to the description of `invitations`, extend the sentence of reads across modules, and say in "Personal links" that an invitation that is not notified has no link.
- `docs/arc42/11-risks-and-technical-debt.md`: the risk about modules that read tables of other modules names a number that no longer matches the data model, and `invitations` now reads `line_ups` and `gathering_projects`. Let the sentence point to the data model without a number.
- `docs/arc42/12-glossary.md`: add the entry "Line-up", which names the members who take part in a project, each of whom stands at every gathering of the project that is neither past nor cancelled. The entry "Invitation" says that an invitation gets its personal link with its first mail.

## Risks / Trade-offs

- [A not notified invitation at a gathering that ended the day before the update] → The migration counts one day more as open than the date of the database, so that no open gathering misses its line-up. The row shows "not notified yet" and nobody receives a mail.
- [A member whose response stands at a gathering in two projects counts for both] → The issue decides it. One invitation carries one response.
- [Resend reaches an inactive member who is not notified] → It needs a deliberate act on that one member, and the bulk actions skip inactive members.
- [A line-up member added while a gathering is deleted] → A deleted gathering takes its invitations with it through the foreign key, so nothing stays behind.
- [Lock waits between a line-up change and a gathering of the same project] → Both are short transactions of organizers, and the order of locks prevents a deadlock.

## Migration Plan

The migration adds a column and a table and fills both in one transaction. After it ran, the previous binary refuses to start, because its guard in `server/src/database.rs` rejects a database with migrations it does not know. Rolling back therefore follows "Updates" in `docs/operating/installation.md`, which restores the backup taken before the update.
