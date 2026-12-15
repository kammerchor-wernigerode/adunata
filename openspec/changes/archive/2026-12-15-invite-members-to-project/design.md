# Design

## Context

See proposal.md for the motivation. The change builds on the unarchived changes `add-projects`, `add-project-line-up`, `choose-whom-to-invite`, `extend-project-line-up`, `open-project-through-link`, `take-members-out-of-line-up` and `add-mail-preheader`, whose code is merged.

- `server/src/project_links.rs` holds the extractor `ProjectLink`, the declines and `leave_asked`. Creating a link exists only as `project_links::testing::create`, an upsert of `project_links` with a new secret hash. `client/e2e/project.e2e.ts` writes links with SQL.
- `projects::join_line_up` locks the gatherings of the project that have not ended with `gatherings::lock_unended_in_projects`, inserts into `line_ups`, calls `invitations::place_line_ups`, which inserts invitations with `notified = false` and no secret, and hands over the declines through `invitations::answered_through_project_link`. `save_line_up` (adding by hand) and the first Yes or Maybe through a link both call it after `projects::lock`.
- `invitations::invite_members` builds the mail about a gathering with `invitation_mail`. `mail::heading`, `mail::button`, `mail::muted`, `mail::legal_footer` and `mail::escape_html` are public helpers of the frame. `Mail` has `preheader`, `invitation_id`, `calendar` and `ensemble_name`. `mail::enqueue` puts the name of the ensemble before the plain text of every mail. Delivery attaches the calendar file as `gathering.ics`.
- `calendar::file` writes one `VCALENDAR` with one `VEVENT` from a `Gathering` and its `Revision`, which `gatherings::find_with_revision` reads.
- `localization` offers `date_span`, `full_date` and `place`. The catalogs hold `invitation-mail-greeting`, `invitation-mail-button`, `invitation-mail-personal`, `invitation-mail-calendar`, `invitations-sent` and `invite-title`.
- `invitations::taken_off_at` tells taken off by hand (`taken_out = 'gathering'`) from taken out by leaving a line-up (`taken_out = 'line_up'`), which joining a line-up undoes.
- On the client, the selection of a gathering lives in `client/src/routes/_organizer/gatherings/$gatheringId/invite/` with `ChoiceStep`, `CheckStep`, `MemberRow`, `Preselection` and `choice.ts` under `-components/`. They take a `Gathering` and a set of invited members. The history state `invite` keeps the ticks. `NotifyMembers.tsx` shows a button with `aria-disabled` and its classes. `ProjectLineUp.tsx` renders the section "Line-up" with "Edit line-up". The page of a project shows arrival alerts with `useArrivalNotice`.

## Goals / Non-Goals

**Goals:**
- Every decision of the issue under "Decisions", as intake scoped it, with the texts in English and German.
- The answers to the open questions: names, the record of named gatherings, the mail state of a member in a project, the name of the attachment and the line of a begun gathering.

**Non-Goals:**
- Everything the issue lists as out of scope, which #215, #217, #218 and #219 build: the section "Asked", "Invite again", ticking an asked member, "Revoke link", "Stop asking", the reminder of a project and "Resend" of a member of the line-up.
- Preheaders of the other mails and any change to the mail about a single gathering.
- Reading the mail state of a member in a project. Only #218 shows it, so this change only records the project at each mail.
- A cancellation mail to an asked member at a gathering that a mail of the project named. The cancellation mail belongs to an invitation, and an asked member has none there. #268 builds it.

## Decisions

### Rules the issue settled
The change keeps every decision of the issue as it stands: the rules of asking and notifying, the action and the selection with their texts, the route with its 422 and its skips, the mail with its subject, preheader, thirteen parts, spacing and plain text, the calendar file with its sentence and the seven tests, with the one reading of "taken out" that the next decision gives. Intake settled the open question of a begun gathering: its row reads "The gathering has begun.", in German "Das Treffen hat begonnen.", in place of the line of the deadline, whether or not it has a deadline.

### Taken out means taken off by hand
The issue says that a mail of the project names no gathering where the member is taken out. `invitations.taken_out` holds `gathering` for a member taken off by hand and `line_up` for a member who left a line-up. The change reads "taken out" as `gathering` only. Joining a line-up places a member taken out with `line_up` there again, and the page behind the link closes only gatherings taken off by hand to an asked member, as "Taken out member and the link to a project" says. Alternative: the literal reading with both values. Rejected, because a member who left the line-up is taken out with `line_up` at every gathering of the project and could then never be invited again, although "Member who left the line-up" asks for exactly that.

### Record of the named gatherings
Migration `0016_invite_members_to_projects.sql` creates `project_mail_gatherings` with `project_id`, `member_id` and `gathering_id`, all three the primary key. `(project_id, member_id)` references `project_links` and `gathering_id` references `gatherings`, both `ON DELETE CASCADE`, with an index on `gathering_id`. A row says that a mail of the project to this member named this gathering. Deleting a project, a member or a gathering deletes the rows. `project_links` writes the table, as it writes `asked_declines`. `responses::expire` deletes the rows of gatherings that ended before the date of `response-days`, in the same call as the declines, because the row is personal data of a gathering whose invitations are gone. Alternative: read the named gatherings from the outbox. Rejected, because delivery drops the content of a mail. Alternative: a column on `project_links` with an array of gathering ids. Rejected, because it would keep ids of deleted gatherings.

### Mail state of a member in a project
The same migration adds `mail_outbox.project_id BIGINT REFERENCES projects (id) ON DELETE CASCADE` with an index on `(project_id, member_id, id)` that covers only rows with a project, and `Mail` gains `project_id: Option<i64>`, which `enqueue` stores. The mail state of a member in a project is the state of the newest row of `mail_outbox` with that `project_id` and `member_id`, as `of_gathering` reads it per invitation. This change writes the column and no route reads it, because only the section "Asked" of #218 shows it. Deleting a project deletes its waiting mails, whose links stop working with the project anyway. Alternative: a reference from the outbox to `project_links`. Rejected, because the project and the member are on the row already and the plain reference keeps the outbox free of the composite key.

### Where the code lives
`project_links` serves the two new routes and builds the mail, because it owns the links and the asked members that the mail creates. It therefore depends further on `projects` for `lock` and `name_and_description`, on `gatherings`, `invitations`, `calendar`, `mail`, `localization`, `configuration`, `access` and `validation`. `projects` depends on `project_links` already, and [ADR 0007](../../../../docs/decisions/0007-modular-monolith.md) restricts no direction. Alternative: `invitations`, which builds the other invitation mails. Rejected, because the mail of a project creates no invitation and `invitations.rs` is the largest module already.

### Routes
- `GET /api/projects/{id}/asked` answers the ids of the asked members of the project as a list of numbers, 401 without a session and 404 for an unknown project. #218 may widen it.
- `POST /api/projects/{id}/invitations` takes `InvitationRequest` from `invitations` and answers 201 with `Invited`, 401, 404 for an unknown project and 422 with `field_error("project", ErrorCode::NoOpenGathering)`. `validation::ErrorCode` gains `NoOpenGathering`, serialised as `noOpenGathering`. Without `memberIds` it invites every eligible active member, as the route of a gathering does.

### The transaction that invites
One transaction, in the order of locks of every writer of a line-up:
1. `projects::lock` the project, else 404.
2. `gatherings::lock_unended_in_projects` for the project.
3. Read each gathering of the project that has neither ended nor been cancelled with `gatherings::find_with_revision`, ordered by first day and id. These are the gatherings to name. When none of them takes responses, that is when every one has begun or has a passed deadline, roll back and answer 422.
4. For each chosen member: skip an inactive member, a member of the line-up of the project and a member whose row in `project_links` has `asked` true. Drop from the gatherings to name each gathering where the member is taken off by hand, read as `taken_out = 'gathering'`. A gathering where the member is taken out only by leaving a line-up stays, because joining the line-up places the member there again. Skip the member when no gathering is left.
5. Upsert `project_links` with the hash of a new secret and `asked` true, which revives a member who left the line-up, insert the rows of `project_mail_gatherings` with `ON CONFLICT DO NOTHING`, mark the existing invitations of the member at the named gatherings notified as below and queue the mail with `project_id` set.

Holding the lock of the project keeps a join through the link, a save of the line-up and a second press apart, so the checks of step 4 hold until the commit. The upsert is a new public function, such as `project_links::ask`, that always sets `asked` true and only runs for a member outside the line-up. `testing::create` stays as it is, because tests also use it to give a member of the line-up a link, which `ask` never does.

### Notifying through the mail of a project
A new public function of `invitations`, such as `notified_by_project_mail(connection, member_id, gathering_ids)`, marks every invitation of the member at those gatherings that is not taken out and not notified as notified and gives it the hash of a fresh secret when it has none, as `answered_through_project_link` does, so the overview shows no "link revoked". A notified invitation keeps its link, so a link that an organizer revoked stays revoked. The route calls it for the named gatherings when it queues the mail. `invitations::place_line_ups` calls it after it inserts, once per member, for each pair of gathering and member that its insert created or let stand again and that `project_mail_gatherings` records in any project, as long as the gathering still lies in that project, read through `project_links::named_at`. The insert places nobody at a cancelled or ended gathering, so those stay without an invitation. An invitation that an organizer takes back by hand is no such pair and stays "not notified yet", so "Notify members" mails it. So joining, a member who turns active and a gathering that joins a project all get the same outcome, whichever came first, the mail or the line-up, and whichever project sent the mail. So the rule holds for a member who joins through the link and for a member whom an organizer adds by hand, because both received the mail. A gathering that joined the project after the mail has no row and stays "not notified yet". The issue names only joining through the link. Adding by hand gets the same outcome, because the notification is the mail, not the way of joining.

### The mail
A function in `project_links` builds `Mail` from the member, the project name, the named gatherings with their revisions, the link `/project#<secret>` and `mail::Instance`. It follows the order and spacing of the issue with the helpers of `mail`: `mail::heading` for the `h1`, `mail::muted` for the span line, the personal note and the calendar sentence, `mail::button` for the button, `<hr style="margin: 24px 0 16px;">` as in `invitation_mail` and `mail::legal_footer`. A row of a gathering is a cell of a presentation table with the place line in the muted italic style of `html_head`, the title at 18 px inside a `strong` with the weight 600, which "Type" of `user-interface` allows in a mail, the full date in body text and the line of the deadline in muted text, with 16 px below each row, as the prototype of the redesign draws it. The mail has no day strip, no place in its head and no description, neither of the project nor of a gathering. The calendar file still carries the descriptions of the gatherings, as the single file does.

Subject, span line and calendar sentence count the gatherings named to this member, which differ from the count of the page when the member is taken off a gathering by hand. The page line and the step "Check" count the gatherings of the project that have neither ended nor been cancelled.

The line of a gathering: "The gathering has begun." once `begun`, else "The deadline has passed." once `deadline_passed`, else "Answers until the end of {day}" with `{day}` from `date_span(day, day)` when `last_day_to_answer` is set, else none. The plain text part follows the HTML part line for line with the link in place of the button and `---` in place of the rule.

### Name of the ensemble in the plain text
The issue says that the plain text follows the HTML part "without the head of the ensemble", and its example starts with the name of the project. `mail::enqueue` puts the name of the ensemble before the plain text of every mail, as "Name of the ensemble in the plain text part" of `mail-delivery` requires. The mail of a project keeps that requirement, so the plain text starts with the name of the ensemble when the operator set one. The example of the issue shows an instance without the name, and the HTML frame above the card has no counterpart in the plain text. Alternative: suppress the name for this mail. Rejected, because it would break a requirement for every mail that the issue does not ask to change.

### The calendar file
`calendar.rs` gains a function, such as `calendar::file_of_all(&[(Gathering, Revision)])`, that writes one `VCALENDAR` with one `VEVENT` per gathering. `file` and the new function share one private function that writes the lines of an event, so `UID`, `SEQUENCE` and every other property match by construction. A unit test compares each event with the event of `file`.

### Name of the attachment
The attachment keeps the name `gathering.ics`. Calendar programs read the events and ignore the name of the file, and another name would need a new column in the outbox, a change of `mail.rs` and a delta of "Calendar attachment" in `mail-delivery`. Alternative: `project.ics`. Rejected for that cost.

### Catalog keys
New server keys start with `project-mail-`: `project-mail-subject`, `project-mail-preheader`, `project-mail-request`, `project-mail-join`, `project-mail-deadline`, `project-mail-deadline-passed`, `project-mail-begun` and `project-mail-calendar`, each with a selector on the count where the text has a form for one. New client keys start with `project-invite-` for the subtitle, the sentence below the disabled button, the two sentences and the forms of the step "Check" and the sentence of skipped asked members, and `invite-asked` and `invite-in-line-up` for the labels of the rows. The page reuses `invite-title`, `invite-check-title` and `invitations-sent`. The span line of the mail joins the span and `gatherings-count`, which has its form for one already. The subtitle of the page gets a form for one gathering, "to {name} with one upcoming gathering", in German "zu {name} mit einem kommenden Treffen", because the issue gives a form for one in the subject and the step "Check" and the plural reads wrong for one.

### The selection on the client
The route `client/src/routes/_organizer/projects/$projectId/invite/index.tsx` has `staticData: { width: 'reading' }` and `validateSearch` with `step`, as the route of a gathering. Its loader redirects to the page of the project when no gathering of `listProjectGatherings` takes responses. It reads the project, its gatherings, its line-up with `useListLineUp`, the asked members, the members, the sections, the list of gatherings and the projects.

`ChoiceStep`, `CheckStep`, `MemberRow`, `Preselection` and `choice.ts` with its test move to `client/src/components/invite/`, because two routes use them now. Their props widen:
- `ChoiceStep` takes a map from member id to the label of a member without a check box, in place of the set `invited`, the target of "Cancel" in place of the gathering, and a function or text for the sentence of skipped members after the sentence of applied members.
- `MemberRow` shows the label it gets in place of the fixed "invited".
- `CheckStep` takes the sentence of the count and an optional part below it, in place of the gathering, and shows `invite-check-everyone` only where the route passes it. The route of a project passes the list of gatherings with title and days from `formatSpan`, and no sentence "These are all active members who are not invited yet.", because the issue gives no text for a project and that text is wrong there.
- `Preselection` gets the projects without the own project, because its line-up holds only members without a check box.

The route of a gathering keeps its behaviour and its tests.

After a successful send the route navigates to `/projects/$projectId` with the state `invited`, and the page of the project shows `invitations-sent` through `useArrivalNotice('invited')` in its success alert with `data-arrival-focus`. It invalidates the asked members, the line-up and the gatherings of the project.

### The action on the page of a project
`ProjectLineUp.tsx` shows "Invite members" before "Edit line-up". With a gathering that takes responses it is a `Button` with the default variant as a `Link` to the selection. Without one it is a `Button` with `aria-disabled="true"`, the classes for the disabled look of `NotifyMembers.tsx`, an `onClick` that prevents the action and `aria-describedby` pointing to the paragraph "Create an upcoming gathering first." below it. It reads the gatherings with `useListProjectGatherings`, which `ProjectGatherings.tsx` on the same page reads too, so both share the cached query.

### Tests
Server integration tests in the `integration` module of `project_links`:
- The mail names only gatherings that have neither ended nor been cancelled, has no description and no day strip, and holds the lines of the deadline, the begun line and the calendar sentence in both parts and both languages, with one and with several gatherings.
- The calendar file holds one `VEVENT` per named gathering with the `UID` and `SEQUENCE` of the single file, as a unit test in `calendar.rs` and in the queued mail.
- The preheader stands hidden at the start of the HTML part and is missing from the plain text part.
- A second send to the same members queues no mail.
- A second mail of the project to a member makes the first link invalid.
- Inviting without a gathering that takes responses answers 422 and creates nothing. The client test checks the disabled button with its reason.
- A member who joins through the link carries no "not notified yet" at the gatherings the mail named and carries it at a gathering added afterwards. The tests of `join_line_up` such as `decide_first_then_yes` keep their outcome, because their members got no mail. More tests cover "Added by hand after the mail", "Line-up of another project after the mail", "Member who turns active after the mail", a gathering that joins a project after a mail of another project, "Taken back by hand after the mail", "Cancelled named gathering" and "Ended named gathering".
- The skips, the member taken off by hand, the member who left the line-up, the list of asked members, the record and its retention, and the session test in `api.rs` for the two routes.

Client integration tests for the route of a project in `client/src/routes/_organizer/projects/$projectId/invite/` drive the rows, the preselection with skipped asked members, the step "Check" with one and several members and gatherings, the send with its alert and focus and the failed send. A test of the page of a project covers the enabled and the disabled button.

### Order of archiving
The delta of `projects` modifies "Asked members of a project" and "Joining the line-up by answering" of `open-project-through-link`, "Line-up stands at the gatherings" as `take-members-out-of-line-up` leaves it and "Section "Line-up" on the page of a project" of `add-project-line-up`. The delta of `invitations` modifies "Not notified invitations" and "Notified invitations" as `open-project-through-link` leaves them. `add-projects`, `add-project-line-up`, `choose-whom-to-invite`, `extend-project-line-up`, `open-project-through-link`, `take-members-out-of-line-up` and `add-mail-preheader` therefore archive before this change.

### Significance
- The table `project_mail_gatherings` and the column `mail_outbox.project_id`: not significant, because they extend the data model through a migration that runs at start-up as every migration does.
- The new dependencies of `project_links`: not significant, because they follow the modular monolith of ADR 0007, which restricts no direction.
- The mail of a project with its link: not significant, because it follows ADR 0011 for personal links unchanged and uses the outbox as every mail does.
- The record in the retention: not significant, because it follows the period `response-days` that the operator sets already.
- Every other decision is not significant, because only members and organizers notice it on pages and in mails.

No decision is significant, so the change drafts no record.

### Architecture documentation
- `docs/arc42/05-building-block-view.md`: the row of `project_links` names the two routes and the mail of a project and its new dependencies, and the paragraph on dependencies adds them.
- `docs/arc42/06-runtime-view.md`: a section "Inviting members to a project" with the sequence of the transaction, its locks and the mail, and the step of placing that marks named gatherings notified.
- `docs/arc42/08-cross-cutting-concepts.md`: add `project_mail_gatherings` to the diagram and the table of the data model with `project_links` as its writer, `mail_outbox.project_id`, the reads across modules, that notified also covers a mail of a project in the row of `invitations`, the link to a project from a mail in "Personal links" and the record in "Retention of personal data".
- `docs/arc42/12-glossary.md`: "Asked member" says that the first mail of the project makes a member asked, and "Invitation" says that a mail of a project also notifies.
- `docs/operating/configuration.md`: the description of `response-days` names the record of the gatherings that mails of projects named.

## Risks / Trade-offs

- [The pull request touches `docs/operating/`, so it waits for a person] → The retention must name every kind of personal data it deletes, and the change sends mail and replaces links, which deserves a look by a person anyway.
- [The member list of the selection and the gatherings may change between the page and the send] → The server decides again under the lock of the project, skips who is no longer eligible and counts only who it invited.
- [An invitation notified by a mail of a project holds the hash of a secret that no mail carried] → The secret has 256 bits and exists nowhere, as for an answer through the link. A resend replaces it.
- [The attachment of a mail with several events is named `gathering.ics`] → Calendar programs import by content, so members notice nothing beyond the file name.

## Migration Plan

The migration adds an empty table and a nullable column. After it ran, the previous binary refuses to start, because its guard in `server/src/database.rs` rejects a database with migrations it does not know. Rolling back therefore follows "Updates" in `docs/operating/installation.md`, which restores the backup taken before the update.
