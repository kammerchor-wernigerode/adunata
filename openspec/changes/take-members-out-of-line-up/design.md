## Context

See proposal.md for the motivation. The change builds on the unarchived changes `add-projects`, `choose-whom-to-invite`, `order-gathering-list-by-project`, `add-project-line-up` and `pause-withdraw-period`, whose code is merged.

- `invitations` in `server/migrations/0002_invite_members_to_gatherings.sql` holds one row per gathering and member with `UNIQUE (gathering_id, member_id)`. `responses` and `mail_outbox` refer to it with `ON DELETE CASCADE`. `0013_give_projects_a_line_up.sql` added `notified` and the table `line_ups`.
- `resolve` in `server/src/invitations.rs` finds an invitation by the hash of its secret and builds `PersonalLink`. `link_state` in `server/src/responses.rs` derives `LinkState` from the gathering alone.
- `place_line_ups` in `server/src/invitations.rs` inserts an invitation, not notified, for each active member of a line-up at each given gathering that is neither cancelled nor ended, with `ON CONFLICT DO NOTHING`. `gatherings::create` and `change`, `projects::add_members` and `members::update` and `grant_organizer` call it.
- Reads over every invitation of a gathering: `COLUMNS` (`invited`, `invitation_count`) and `LISTED` in `server/src/gatherings.rs`, `of_gathering`, `notify_members`, `cancel_gathering` and `remind_pending` in `server/src/invitations.rs`, and `attendees` and `build_overview` in `server/src/responses.rs`. The CSV file reads `build_overview`. Organizer routes on one invitation are `resend_invitation` and `revoke` in `invitations.rs` and `answer_for_member` in `responses.rs`.
- On the client, the page "Edit line-up" is `client/src/routes/_organizer/projects/$projectId/line-up/index.tsx` with `-components/LineUpRow.tsx`. The section "Line-up" of a project is `ProjectLineUp.tsx` with `LineUpNames.tsx`. The overview section "At this gathering" is `InvitationActions.tsx` with `AddMember.tsx`. The page of one invitation is `gatherings/$gatheringId/invitations/$invitationId/index.tsx`. The response page is `client/src/routes/invitation/index.tsx`. `useWithdrawPeriod` and `WithdrawButtons` hold the withdraw period, and `WithdrawButtons` hardcodes `member-delete-undo`. `ActionBar`, `SearchField`, `matchesName`, `usePausedValue`, `useArrivalNotice` and `RadioGroupChip` are shared.

## Goals / Non-Goals

**Goals:**
- A marker for a taken out invitation that keeps the old link resolvable and keeps placing from undoing a removal by hand.
- One public function per rule in `invitations`, as `place_line_ups` is for placing.
- The pages, sections, texts, focus and sizes of issue #214 as the specs state them.

**Non-Goals:**
- Everything the issue lists as out of scope: the section "Link to the project" on the page of one member with its actions (#218, #219), "Resend" for one member of the line-up and fixed places below a section. What the link to a project, which `open-project-through-link` brought, shows of a gathering where the member is taken out is in scope, see "Taken out member and the link to a project".
- New work on the pause of the withdraw period beyond the wording of its announcement.

## Decisions

### Decisions of the issue and of intake
The change keeps every decision of the issue as it stands: the rules of taking out, the page of one member in a project, unticking on "Edit line-up", the section "This gathering", the overview of a gathering in a project, the page "Line-up at this gathering", the sizes, the specs, the tests and every quoted text. Intake settled these points, which the change keeps too:
- The link state `takenOut` stands right after cancelled and before ended.
- After a single "Take off this gathering" the overview opens with "{name} was taken off this gathering.", in German "{name} ist von diesem Treffen genommen.", with `data-arrival-focus`.
- The new buttons use the shared withdraw period with "Pause the time". Its spoken pause sentence gets a wording that fits a removal.
- The section "This gathering" shows only for a member whom a line-up of a project of the gathering holds.
- A member taken out of the line-up and added again stands again at the gatherings of the project. A gathering the member was taken off by hand keeps the member taken out until "Take back".
- The notice after "Save" on "Edit line-up" names the removed members next to the joined ones. The notice after "Save" on "Line-up at this gathering" names members taken back when there are any. "Save" without a change returns without a notice.
- Names of tables, columns, routes, fields, keys and components are for this design. English texts the issue does not quote follow the German ones.
- "Clear all ticks" has an edge and the page "Line-up at this gathering" takes the listing width, although the issue asks for a button without an edge and the reading width. "Main action" of `user-interface` gives every button but the main action an edge, and "Two page widths" gives a page with a list of rows the listing width.
- The English accessible names of "Take off this gathering" and "Take back" read "Take off this gathering: {name}" and "Take back {name}" instead of the issue's "Take {name} off this gathering" and "Take {name} back". Those split the visible label, which breaks Label in Name (WCAG 2.5.3), so a voice user who says the label would not reach the button. The German names of the issue, "{name} von diesem Treffen nehmen" and "{name} wieder aufnehmen", contain their visible label as one run, ignoring case, and stay.

### Marker `invitations.taken_out`
Migration `0015_take_members_out.sql` adds `invitations.taken_out TEXT CHECK (taken_out IN ('gathering', 'line_up'))`, null for a member who stands at the gathering. `gathering` marks a member taken off this gathering by hand, `line_up` one taken out by leaving a line-up. The row and its `secret_hash` stay, so `resolve` still finds the old link, and the unique pair keeps `place_line_ups` from inserting the member again. Taking out deletes the response through the module that writes `responses`, so a taken out invitation never holds a response, and drops the waiting mail of the invitation through the module that writes `mail_outbox`, except at a cancelled gathering, whose waiting mail tells of the cancellation.

Alternatives: deleting the invitation turns the old link into the page of an invalid link and lets the next placing put the member back. A separate table of taken out pairs needs every reader to join it, while the column sits in the row every reader already has. One boolean cannot tell a removal by hand from leaving the line-up, which intake needs.

### Placing clears only `line_up`
`place_line_ups` first turns every invitation marked `line_up` of a member it would place back into a standing invitation, with `notified = false` and `secret_hash = NULL`, and counts that member as placed. It leaves `gathering` alone. So adding a member to the line-up again, a gathering joining another project of the member's line-up and an activation all bring a member back who left a line-up, and nothing brings back a member taken off by hand. The rule keeps its one place.

### Take back clears the link
"Take back" sets `taken_out`, `notified` and `secret_hash` to null and false, for either mark. The member then stands as one placed from a line-up, without a link until the next notification, which the issue asks for. The old link opens the page of an invalid link afterwards, like any replaced link. Taking back an inactive member is allowed, because it is a deliberate act on one member, as resend is.

### Cancelled gatherings on leaving the line-up
The issue says a member taken out of the line-up no longer stands at any gathering of the project that has not ended. A cancelled gathering that has not ended is such a gathering, so the member is taken out there too and the response there is deleted, while its waiting mail, which tells of the cancellation, stays. The link shows the cancellation first, because cancelled precedes `takenOut`. The count of acceptances that lapse counts only gatherings that still take place, because a response at a cancelled gathering lapsed with the cancellation already: every gathering of the project that is neither cancelled nor ended, where the member stands and no other project of the gathering has the member in its line-up, as the counts behind each name and the rows of the page of one member do. Saving a line-up, joining it through a link to a project and an activation lock the gatherings that have not ended, cancelled ones included, so that two of them that share a cancelled gathering see the rows of the line-up the other left when one checks whether another line-up holds the member.

### Who appears on the line-up at a gathering
"Line-up at this gathering", the list "Taken out" and the section "This gathering" read the members whom a line-up of a project of the gathering holds and who have an invitation there, standing or taken out. A member of the line-up without an invitation there, such as one inactive when the gathering was created, has no row and does not count in "of 25". A member taken off by hand who left the line-up afterwards drops out of the list "Taken out", and the server ignores a take back for that member, because the rules say such a member stands at no gathering of the project.

### Plain invitation of a taken out member
A gathering that leaves its last project, by "Delete project" or by unticking the project in its form, keeps its taken out rows. The list of invitations leaves them out, so the invite page offers the member. `invite_members` therefore turns a taken out pair back into a standing one with a new secret and `notified = true` through `ON CONFLICT (gathering_id, member_id) DO UPDATE … WHERE invitations.taken_out IS NOT NULL`, queues the mail and counts the member. Without that the member would be offered and never invited, with no way back, because "Take back" exists only in a project.

### Organizer routes on a taken out invitation
Resend, revoke and saving a response on the member's behalf answer 404 for a taken out invitation, as for an unknown one. Without that rule a resend would give the member a working link again and a saved response would stand at a gathering the member is not at. The page of one invitation redirects already, because its loader finds no row in the overview.

### One requirement for "counts nowhere"
The spec adds "Taken out member counts nowhere" in `responses` and lists every place, instead of copying a dozen requirements into the delta to add "not taken out" to each. Each reader filters `taken_out IS NULL`: `COLUMNS` and `LISTED` in `gatherings.rs`, `of_gathering`, `notify_members`, `cancel_gathering` and `remind_pending` in `invitations.rs`, `attendees` and the two queries of `build_overview` in `responses.rs`. `invited` and `invitationCount` of `Gathering` count standing members, so a gathering whose members are all taken out may join a project like one without invitations.

### Everyone taken out
The overview keeps its empty state "Nobody at this gathering yet" once every member is taken out, because nobody stands there. That state shows "Edit the line-up at this gathering" and the list "Taken out" too, so the members can come back.

### API
- `POST /api/projects/{id}/line-up` takes `{ "memberIds": [...], "removedMemberIds": [...] }`, the second optional and empty by default, in one transaction. It answers 201 with `LineUpSaved { count, removed }`, the added members who gained an invitation and the members taken out of the line-up. Ids of members outside the line-up in `removedMemberIds` change nothing. A member id in both lists changes nothing either: the member is neither added nor taken out, so a contradictory request never deletes a response. The page of one member posts only `removedMemberIds`. The notice after saving names the removals the server made, so a stale page that clears a member another organizer took out already claims no removal. Alternative: a `DELETE` route per member. Rejected, because "Save" must apply joins and removals together.
- `LineUpMember` gains `lapsingAcceptances`, the accepted and tentative responses that lapse when the member leaves the line-up, at gatherings that are neither cancelled nor ended.
- `GET /api/projects/{id}/line-up/{memberId}` returns `LineUpEntry` with `memberId`, `firstName`, `lastName`, `active` and `gatherings`. Each gathering carries `id`, `title`, `firstDay`, `lastDay`, `cancelled`, `ended`, `invitationId`, `status`, `notified`, `takenOut` and `keptBy`, the names of the other projects of the gathering whose line-up holds the member. It answers 404 when the project is unknown or the line-up does not hold the member.
- `GET /api/gatherings/{id}/line-up` returns `GatheringLineUpMember` with `invitationId`, `memberId`, `firstName`, `lastName`, `sectionId`, `active`, `status`, `notified` and `takenOut`, sorted by last name, and 404 for an unknown gathering.
- `POST /api/gatherings/{id}/line-up` takes `{ "takeOff": [...], "takeBack": [...] }` with invitation ids and answers 200 with `GatheringLineUpChanged { takenOff, takenBack }`, 404 for an unknown gathering and 422 with `cancelled` or `ended` at `gathering`. It ignores ids that do not fit, such as an invitation of another gathering or of a member outside the line-ups, and an invitation id in both lists. "Take off this gathering", "Take back" and "Save" of the page all use it.
- `LinkState` gains `takenOut`. `ErrorCode` gains `takenOut`, which the route behind the link answers to a response. A response through a link whose invitation was deleted after the link resolved answers 404, like an unknown link.

### Modules and locks
`invitations` writes `invitations`, so it owns the new functions: `take_out_of_line_up` for the members leaving a project, `take_off` and `take_back` for one gathering, and the reads of the line-up at a gathering, of a member's gatherings in a project and of the acceptances that lapse. They call a new public function of `responses` that deletes the responses of given invitations and one of `mail` that drops waiting mail of given invitations. `invitations` already reads `line_ups`, `gathering_projects` and `responses`. `projects` serves the two project routes and calls `invitations`.

The order of locks stays project, then gathering, then invitation:
- Saving the line-up, joining it through a link to a project and an activation lock the project rows, then every gathering of the projects that has not ended, cancelled ones included, `FOR UPDATE` in the order of their ids. Saving deletes the rows of `line_ups`, takes the removed members out and places the added ones at the open gatherings among them. Deleting the rows first lets the check for another project see the line-ups as they end up.
- The line-up at a gathering locks the projects of the gathering `FOR SHARE` in the order of their ids, then the gathering through `find_for_update`, then the invitations. The share lock waits for a concurrent change of one of these line-ups, so a take off never acts on a membership that is being removed.
- Two organizers who take one member out of two projects that share a gathering both lock that gathering before they delete from `line_ups`. The second waits and then sees the line-up the first left, so the member never stays at the shared gathering without a line-up.

### PersonalLink and link state
`resolve` reads `taken_out` and `PersonalLink` gains `taken_out`. `link_state` takes it and returns `TakenOut` after `Cancelled`. `invitation_page` returns no response and no attendees for it, and `calendar_file` answers 404 because `offers_calendar` also requires a link that is not taken out. `answer` refuses with `takenOut`.

### Client
- `client/src/routes/_organizer/projects/$projectId/members/$memberId/index.tsx` with `-components/` for the section "Gatherings" and the removal. Its loader runs `loadProject` and fetches `LineUpEntry`, and a 404 there throws `redirect` to the page of the project. `LineUpNames` takes the project id and renders each name as a `Link`.
- "Edit line-up" starts `ticked` with the ids of the line-up. Joins are ticked ids outside the line-up and removals are line-up ids without a tick. `LineUpRow` always renders the checkbox.
- `WithdrawButtons` takes the label of the withdraw button as a prop. `DeleteMember` and `DeleteSection` pass `member-delete-undo`. The removals pass the new label. `withdraw-paused` changes its text in both catalogs.
- The page of one invitation gets a component for "This gathering" in `-components/` next to it, which reads `GET /api/gatherings/{id}/line-up` to know whether the member is in a line-up. Its section "Personal link" shows the state of the newest mail only for a notified invitation, so a member taken back reads "not notified yet" without the state of an earlier mail.
- `InvitationActions` gains the link to the new page next to `AddMember` and a component for the list "Taken out" with its status and alert regions, and reads the new arrival notices.
- `client/src/routes/_organizer/gatherings/$gatheringId/line-up/index.tsx` follows the page "Edit line-up" with `ActionBar`, `SearchField`, `matchesName`, `usePausedValue` and `RadioGroupChip`. Its loader redirects to the overview for a gathering without a project, cancelled or ended. "Clear all ticks" is a `Button` with the variant `outline`, and the page takes the listing width. The status line carries `tabIndex={-1}`.
- `HistoryState` changes `lineUpSaved` to `{ joined: number; removed: number }` and gains `lineUpRemoved` with a name, `takenOff` with a name and `gatheringLineUpSaved` with `{ takenOff: number; takenBack: number }`.
- The response page renders `closed('takenOut')` without the own response.

### Texts the issue does not quote
The issue quotes the main forms. These forms follow its German texts and are worded here:
- After "Save" on "Edit line-up" with removals: "3 were removed.", in German "3 sind herausgenommen.", and "One was removed.", in German "Einer ist herausgenommen.", after the notice of saving.
- After "Save" on "Line-up at this gathering": "One member of the line-up taken out.", in German "Ein Mitwirkender herausgenommen.", and for members taken back "2 are back at this gathering, not notified yet.", in German "2 stehen wieder an diesem Treffen, noch nicht benachrichtigt.", or "One is back at this gathering, not notified yet.", in German "Einer steht wieder an diesem Treffen, noch nicht benachrichtigt."
- The sentence of consequence on the page of one member with one acceptance: "One acceptance lapses.", in German "Eine Zusage verfällt."
- The status line of "Edit line-up" goes on with the acceptances that lapse, "3 acceptances lapse" or "one acceptance lapses", as intake asks, in the words of the page "Line-up at this gathering".
- The status line of "Line-up at this gathering" in the singular: "one is taken out", in German "einer wird herausgenommen". It names no members taken back, because the issue's line has three parts and the row says "comes back, not notified yet".
- The pause of the withdraw period: "The time stands still. Nothing happens until you let it run.", in German "Die Zeit steht. Nichts geschieht, bis du sie weiterlaufen lässt."
- The section "Gatherings" of a project without a gathering reuses "No gatherings yet", in German "Noch keine Treffen".

### Catalog keys
New keys of the page of one member start with `line-up-member-`, those of taking off a gathering, taking back and the new page with `taken-out-`, and the closed state uses `invitation-closed-taken-out-title` and `invitation-closed-taken-out`. The pages reuse `line-up-in`, `member-inactive`, `notify-not-notified`, `project-no-gatherings`, `line-up-empty-search`, `invite-search`, `invite-reset-search`, `members-filter`, `members-filter-all`, `member-save`, `member-cancel` and `error-unexpected`.

### Taken out member and the link to a project
The link to a project of `open-project-through-link` reads the invitation of its member through `invitations::id_of`, which returns only an invitation where the member stands. A gathering where the member is taken out is therefore closed to the link: the page leaves it out, and its answer and calendar file answer 404. An asked member who joins by answering goes through `join_line_up` and `place_line_ups`, so the member stands again where the member was taken out by leaving the line-up and stays taken out where taken off by hand, as for an organizer who adds the member.

### Order of archiving
The delta of `projects` modifies requirements of `add-projects` and `add-project-line-up`. "Withdraw instead of confirm" in `user-interface` modifies the text of `pause-withdraw-period`. The delta of `projects` also modifies "Line-up of a project", which `open-project-through-link` modifies too, and its text builds on that change. The delta of `projects` also modifies "Members in the section "Line-up"", which `extend-project-line-up` modifies too, and its text builds on that change with the counts behind each name and the folded groups. `add-projects`, `choose-whom-to-invite`, `order-gathering-list-by-project`, `add-project-line-up`, `pause-withdraw-period`, `open-project-through-link` and `extend-project-line-up` therefore archive before this change.

### Significance
- The column `invitations.taken_out` and its migration: not significant, because they extend the data model as `notified` did, and an operator notices no new behaviour of the instance.
- The new dependency of `invitations` on `responses`: not significant, because ADR 0007 restricts no direction in the modular monolith.
- Every other decision is not significant, because only organizers and members notice it on pages and links.

No decision is significant, so the change drafts no record.

### Architecture documentation
- `docs/arc42/05-building-block-view.md`: the row of `invitations` names taking members out and back, and the diagram and the paragraph of dependencies gain `invitations` on `responses`.
- `docs/arc42/06-runtime-view.md`: a section "Taking members out" with the sequence of saving the line-up with removals and the steps of taking off and back at one gathering.
- `docs/arc42/08-cross-cutting-concepts.md`: the row of `invitations` in the data model names the marker of a taken out member, and "Personal links" says that the link of a taken out invitation still resolves to a page without a form and that taking back clears it.
- `docs/arc42/12-glossary.md`: the entry "Line-up" says "unless taken out there", and a new entry "Taken out" names a member who keeps the invitation row at a gathering but does not stand there.

## Risks / Trade-offs

- [A reader forgets the filter `taken_out IS NULL`] → The server tests of the issue cover each place that counts, and the scenarios of "Taken out member counts nowhere" name each one.
- [Leaving the line-up deletes a response at a cancelled gathering that the warning does not count] → The cancellation made the response lapse already, and the page of one member shows such a gathering as cancelled without a response, so the warning counts only what still takes place.
- [Lock waits between a change of the line-up and a take off at one of its gatherings] → Both are short transactions of organizers, and the order of locks prevents a deadlock.

## Migration Plan

The migration adds one nullable column with a check and fills nothing. After it ran, the previous binary refuses to start, because its guard in `server/src/database.rs` rejects a database with migrations it does not know. Rolling back therefore follows "Updates" in `docs/operating/installation.md`, which restores the backup taken before the update.
