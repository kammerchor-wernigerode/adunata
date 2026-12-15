# Design

## Context

See proposal.md for the motivation. The change builds on the unarchived changes `add-projects`, `add-project-line-up`, `choose-whom-to-invite`, `extend-project-line-up`, `open-project-through-link`, `take-members-out-of-line-up`, `invite-members-to-project`, `pause-withdraw-period` and `close-projects-wave-gaps`, whose code is merged.

- `server/src/project_links.rs` owns `project_links` with `secret_hash` and `asked`, `asked_declines` and `project_mail_gatherings`. `resolve` accepts a link while its hash matches, its member is asked or in the line-up and the last gathering of the project has not ended. `ask` upserts a new hash with `asked = true`. `invite_members` behind `POST /api/projects/{id}/invitations` skips asked members and members of the line-up, names the gatherings that have neither ended nor been cancelled without those taken off by hand, records them, notifies invitations there and queues `project_mail`. `GET /api/projects/{id}/asked` answers ids only. Revoking a link exists only as `testing::revoke`.
- `projects::save_line_up` behind `POST /api/projects/{id}/line-up` serves "Edit line-up" and "Remove from the line-up" on the page of a member. It deletes rows of `line_ups` and calls `invitations::take_out_of_line_up`, and the row of `project_links` stays untouched. Adding calls `join_line_up`, which ends the asked state and hands the declines over as No through `project_links::leave_asked`, keeping the link.
- `GET /api/projects/{id}/line-up/{memberId}` answers `LineUpEntry` and 404 for a member outside the line-up, so the page of one member redirects.
- `invitations::remind_pending` reminds only invitations. Asking creates none.
- `mail_outbox.project_id` is written for each mail of a project and read by no route yet. `invitations::MailState` holds `sent`, `waiting` and `failed`.
- On the client, `ProjectLineUp.tsx` renders "Line-up", `MoreGatherings.tsx` uses the shadcn `Collapsible`, `MailNotice.tsx` shows a failed mail, `RemoveFromLineUp.tsx` uses `useWithdrawPeriod` with `WithdrawButtons`, and the selection uses `ChoiceStep`, `MemberRow`, `CheckStep` and `choice.ts` in `client/src/components/invite/`, where `labels` marks rows without a check box.

## Goals / Non-Goals

**Goals:**
- Every decision of the issue under "Decisions" and every test under "Tests", as intake scoped them, with the texts in English and German.
- The answers to the open questions of the issue and to the points it leaves open.

**Non-Goals:**
- Everything the issue lists as out of scope: the first mail of a project, the page behind the link and the page of an invalid link, "Resend" for a member of the line-up, the reminder of a project, a button to stop the time beyond what `useWithdrawPeriod` offers, a gathering that joins a project and makes members asked, fixed places and several divisions or instruments.
- A migration. Every state fits the existing tables.

## Decisions

### Rules the issue settled
The change keeps every decision of the issue as it stands: no reminder for an asked member, "Invite again" with a new link in the transaction of its mail, "Revoke link" and "Stop asking" without a mail, taking out of the line-up that ends the asked state and the link, the named gatherings of "Invite again", the 422 without a gathering that takes responses, the section "Asked" with its texts, order, fold and sizes, the selection with its ticks and its sentence, the mail with its table of texts, the two sections of the page of one member with their texts and the withdraw period of "Stop asking". Intake settled three points, which the next decisions record.

### "Add to the line-up" stays on the page
"Add to the line-up" keeps the organizer on the page of the member, which then shows the view of a member of the line-up. The notice reads "{name} is in the line-up now.", in German "{name} wirkt jetzt mit.", in a success `Alert` that takes the focus, as the notices after saving a line-up do. It calls `changeLineUp` with `memberIds` set to the one member, so `save_line_up` and `join_line_up` do the work and the link stays, as "Link to a project of a member who changes" requires.

### Named gatherings of "Invite again"
"The same gatherings as the first mail" follows `invite_members` as built: each gathering of the project that has neither ended nor been cancelled, without those where the member was taken off by hand. A member with no gathering left gets no mail and does not count.

### Withdraw period with its pause
"Stop asking" uses `useWithdrawPeriod` and `WithdrawButtons` as `RemoveFromLineUp.tsx` does, with "Pause the time". The issue gives no sentence for the time standing still, so the change adds "{name} stays asked while the time stands still.", in German "{name} bleibt angefragt, solange die Zeit steht.", after the pattern of "Withdraw period of removing from the line-up". After the period the page of the project shows "{name} is no longer asked.", in German "{name} ist nicht mehr angefragt.", through `useArrivalNotice` with a new state `askedStopped`.

### One route that invites, for the selection and for one member
`invite_members` no longer skips asked members among `memberIds`. Under the lock of the project it reads whether each chosen member is asked, then asks with `ask` and queues the mail "Invite again" for an asked member or the first mail for any other. The set of chosen ids is deduplicated, so a member named twice gets one mail. Without `memberIds` the candidates stay every active member neither asked nor in the line-up, because a send without a choice must not mail every asked member again. "Invite again" for one member on the page of the member sends `POST /api/projects/{id}/invitations` with that one id. Alternative: a route of its own for one member. Rejected, because it would repeat the transaction, the locks, the 422 and the choice of the mail. When the answer counts 0 the page shows `error-unexpected` and reads the member again, because the member joined the line-up or has no gathering left.

### The mail "Invite again"
`project_mail` gains a parameter for the kind of mail, first or again. The kind picks the keys of subject, preheader and request and, for "again", appends `reminder-mail-reply-button` to `project-mail-join` in the HTML part and `reminder-mail-reply-link` in the plain text part, each with the suffix `-ensemble` when `instance.ensemble_name` is set, as `invitation_mail` picks them for a reminder. Everything else stays shared, so build, named gatherings, lines of the deadline and calendar file match the first mail by construction. New server keys: `project-mail-again-subject` with a selector on the count, `project-mail-again-preheader` and `project-mail-again-request`.

### How a link becomes invalid
Revoking, stopping and taking out set `project_links.secret_hash` to NULL and keep the row. `resolve` then finds no link, and `ask` later writes a new hash into the same row. Alternative: delete the row. Rejected, because the row is the parent of `asked_declines` and `project_mail_gatherings`, and the cascade would delete the declines on "Revoke link" and the record of named gatherings, which decides "notified" when the member later joins a line-up.

- "Revoke link" sets the hash to NULL only. `asked` and the declines stay.
- "Stop asking" locks the project with `projects::lock`, sets `asked = false` and the hash to NULL and deletes the rows of `asked_declines` of this project and member. The record in `project_mail_gatherings` stays, because the mail did name those gatherings to the member.
- Taking out of the line-up: `save_line_up` calls a new public function of `project_links`, such as `end_links`, with the removed members right after it deletes their rows of `line_ups`, in the same transaction. It sets `asked = false` and the hash to NULL. Both ways of taking out run through `save_line_up`, so one call covers the page of the member and "Edit line-up".

A mail of the project that still waits in the outbox goes out after a revocation, after "Stop asking" and after taking out, and carries a link that no longer works, as a revoked link to a gathering does today. After "Invite again" the waiting first mail goes out too, with its replaced link, next to the new one. Alternative: drop it. Rejected, because the invalid page explains it and dropping would need a second way of dropping mails by project.

### Routes
- `POST /api/projects/{id}/members/{memberId}/revocation` answers 204, 401, and 404 for an unknown project or a member who is neither asked nor in the line-up or has no row in `project_links`. A link that is revoked already answers 204 again. It locks the project with `projects::lock` before it writes, as every writer of the link does.
- `DELETE /api/projects/{id}/asked/{memberId}` answers 204, 401, and 404 for an unknown project or a member who is not asked.
- `GET /api/projects/{id}/asked` answers a list of `AskedMember` with `memberId`, `firstName`, `lastName`, `active`, `declineCount` and `mail`, an optional `MailState` of the newest row of `mail_outbox` with this `project_id` and `member_id`, sorted by last name, first name and id. The selection reads `memberId` from it.
- `GET /api/projects/{id}/line-up/{memberId}` keeps its path and also answers for an asked member. `LineUpEntry` gains `asked`, `link`, an optional object with `active` and the optional `mail`, which is missing without a row in `project_links`, and `declines`, a list with `gatheringId`, `title`, `firstDay`, `lastDay` and `comment`. For an asked member `gatherings` is empty, and for a member of the line-up `declines` is empty. It answers 404 for a member who is neither. Alternative: a new path `/members/{memberId}`. Rejected, because the client route and the generated hook already use this one.

All routes live in `project_links`, which owns the links, except the widened entry, which stays in `projects` and reads the link state and the declines through public functions of `project_links`.

### Section "Link to the project" for a member of the line-up without a link
The issue shows the section for every member who is asked or in the line-up. A member whom an organizer added to the line-up by hand and who was never asked has no row in `project_links`, so "link revoked" would be untrue. The section then reads `notify-not-notified`, "not notified yet", in place of the state of the link and offers no action, as "Page of an invitation that is not notified" does for a link to a gathering. "Resend" of #219 gives such a member a link.

### Consequence of "Remove from the line-up"
Taking out now ends the link, so the sentence of consequence on the page of a member of the line-up gains "The link to the project stops working then.", in German "Der Link zum Projekt gilt danach nicht mehr.", while the member has an active link. The text is the one of "Stop asking". Two catalog keys hold it, `line-up-member-link` and `asked-stop-consequence`, so that each sentence of consequence can change with its own action. Without it the page would hide a consequence that this change introduces.

### Inactive asked members
An asked member who turned inactive stays asked. The section "Asked" lists and counts the member with `member-inactive`, as the line-up does. The selection lists active members only, so "Invite again" ticks every active asked member. On the page of the member the line reads "asked, inactive", in German "angefragt, inaktiv", and "Invite again" and "Add to the line-up" are missing, because the route that invites skips inactive members and the line-up takes active members only. "Revoke link" and "Stop asking" stay.

### No reminder for an asked member
Asking creates no invitation, and `remind_pending` reads invitations only, so the rule holds today. The change makes it a requirement and adds a test. An asked member who stands at a gathering through the line-up of another project gets the reminder of that invitation, because that reminder concerns the other line-up and not the asked state. The reminder of a project does not exist yet. #219 builds it and reaches only the line-up.

### Declines shown to an organizer
The count in the section "Asked" and the section "Gatherings" of an asked member read `asked_declines` of this project only, and only at gatherings that still lie in the project, so a decline at a gathering that left it no longer counts. A No at a gathering where the member stands through another project is the response of that invitation, as "Declines of an asked member" states, and shows on the overview of that gathering instead. The comment stands below the badge through `overview-comment`, as `InvitationRow.tsx` shows the comment of a response on the overview.

### Texts the issue does not give
The issue gives no text for an asked member without a decline, for the notice after "Add to the line-up", for the notice after "Stop asking", for an inactive asked member, for the time standing still during "Stop asking" and for the one form of the sentence in the step "Check". The change adds "No declines yet.", "{name} is in the line-up now.", "{name} is no longer asked.", "asked, inactive", "{name} stays asked while the time stands still." and "One of them is asked already and receives a new link.", each after the pattern of the nearest existing text, with the German forms the spec quotes.

### Catalog keys
New client keys: `asked-title`, `asked-no-reminder`, `asked-invite-again`, `asked-declines`, `asked-invited-again`, `asked-state-inactive`, `asked-no-declines`, `asked-add`, `asked-add-consequence`, `asked-added`, `asked-stop`, `asked-stop-consequence`, `asked-stop-undo`, `asked-stop-pending`, `asked-stop-paused`, `asked-stop-withdrawn`, `asked-stopped`, `project-link-title`, `line-up-member-link`, `invite-invited-again` and `project-invite-check-asked` with a form for one. "asked" reuses `invite-asked`. The section reuses `invitation-link-*`, `invitation-mail-*`, `invitation-revoke`, `invitation-revoked`, `notify-not-notified`, `member-inactive`, `line-up-member-section` and `error-unexpected`. `line-up-member-link` and `asked-stop-consequence` hold the same text.

### Client
- `ProjectAsked.tsx` in `client/src/routes/_organizer/projects/-components/` renders the section after `ProjectLineUp` on the page of a project. It reads `useListAsked` and `useListLineUp` for the initial fold and `useListProjectGatherings` with `takesResponses` for the button, which is missing without an active asked member. A failed load of the asked members shows `LoadFailed` with "Try again", as `ProjectLineUp` does. The button is a `Link` to `/projects/$projectId/invite` with the state `invite` set to the ids of the active asked members and the view `selected`. The sign of a failed mail repeats the markup of `MailNotice.tsx`, `TriangleAlert` with `text-warning` and `invitation-mail-failed`. `MailNotice.tsx` itself takes a row of the overview and offers "Resend", so it stays where it is.
- The selection passes the asked ids as a new prop, such as `reinvitable`, to `ChoiceStep` and `MemberRow`. A row in it has a check box and shows `invite-asked` or, ticked, `invite-invited-again`. `Preselection` keeps its eligible set without asked members, so no shortcut ticks one, and `project-invite-skipped` keeps counting them. `chosen` includes ticked asked members, and `CheckStep` gets the sentence of `project-invite-check-asked` after the count.
- The page of one member renders `MemberGatherings` or a list of declines, then `ProjectLinkSection.tsx` and then `RemoveFromLineUp` or `AskedLineUp.tsx` with "Add to the line-up" and "Stop asking". Every action invalidates the queries of the project and of the member. After a 201 "Add to the line-up" reads the entry and names success only when the member stands in the line-up. A failed "Stop asking" reads the member again, so a member who joined meanwhile shows the view of a member of the line-up.

### Tests
Server integration tests in the `integration` module of `project_links` and `projects`:
- An asked member receives no reminder of a gathering of the project.
- "Invite again" replaces the link in the transaction of the mail, and the old link answers 404 on the routes of a link to a project. One send with both kinds, a member named twice and a send without `memberIds`.
- The mail "Invite again" holds no description, names only gatherings that have neither ended nor been cancelled and carries one `VEVENT` per named gathering, in both parts and both languages, with and without the name of the ensemble.
- "Revoke link" and "Stop asking" queue no mail and make the link answer 404. "Stop asking" deletes the declines and keeps `project_mail_gatherings`. Both routes answer 401 and 404 as stated.
- Taking out alone and through a save of the line-up with several members ends the asked state and makes the link answer 404, also after the member is added again.
- The widened list of asked members and the widened entry, with the state of the newest mail. A decline at a gathering that left the project is neither counted nor listed.

Client integration tests:
- The section "Asked" with 0, 1, 18 and 60 asked members, folded and open, the order, the declines, the failed mail, the missing button without a gathering that takes responses and without an active asked member, and a failed load with "Try again".
- The selection: a shortcut never ticks an asked member, "Invite again" ticks every active asked member and shows only them, the labels of an asked row and the sentence of the step "Check".
- The page of one member as asked, inactive asked and in the line-up with and without a link, the sentence of consequence with an active link, "Invite again" with its notice and its count 0, "Revoke link", "Add to the line-up" and "Stop asking" with withdrawal, pause, outcome and failure, an addition that leaves the member asked and the reading of the member after a failed "Stop asking".

End-to-end tests in `client/e2e/project.e2e.ts` check that the page of a project scrolls only vertically with the section "Asked" folded and open, with 60 asked members and a name of 100 characters, at 320 px and at 390 px with text at 200 %, as the existing size checks of that file do.

### Order of archiving
The delta of `projects` modifies "Asked members of a project", "Selection of members for a project", "Step "Check" of the selection for a project" and "Route that invites members to a project" as `invite-members-to-project` leaves them, "Taking a member out of the line-up", "Access to the page of one member" and "Taken out member and the link to a project" as `take-members-out-of-line-up` leaves them and "Page of one member in a project" as `close-projects-wave-gaps` leaves it. Those changes and the ones they build on therefore archive before this change.

### Significance
- Revoking a link to a project by clearing its hash: not significant, because it follows ADR 0011 for personal links unchanged, as revoking a link to a gathering does.
- The new routes and the widened answers: not significant, because only organizers notice them on pages.
- The mail "Invite again": not significant, because it uses the outbox as every mail does.
- Every other decision is not significant, because only members and organizers notice it on pages and in mails.

No decision is significant, so the change drafts no record.

### Architecture documentation
- `docs/arc42/05-building-block-view.md`: the row of `project_links` names the routes that revoke and stop asking, the mail "Invite again" and the reading of the mail state, and the row of `projects` names that taking out ends the link through `project_links`.
- `docs/arc42/06-runtime-view.md`: the section "Inviting members to a project" says that an asked member gets the mail "Invite again" with a new link in the same loop. A short paragraph or row says that taking out of the line-up clears the link in its transaction.
- `docs/arc42/08-cross-cutting-concepts.md`: "Personal links" says how a link to a project becomes invalid. The paragraph on reads across modules adds that `project_links` reads `mail_outbox` and `members`.
- `docs/arc42/12-glossary.md`: "Asked member" says how the asked state ends, and "Link to a project" says that revoking, stopping and taking out make it invalid.

## Risks / Trade-offs

- [A second press of "Send" re-invites the same members with a new link] → The issue wants one mail per send. `useSubmission` disables the button while the request runs, and the old link stops working, so a member always holds one valid link.
- [A mail that waits at a revocation goes out with a dead link] → The page of an invalid link tells the member to look for the newest mail, and the window is the delay of the outbox.
- [The page of one member reads "link works" for the link of a project whose last gathering has ended, while the link already fails] → A known gap that #298 closes with a text for the link of an ended project. It keeps the stored hash, because a later gathering makes the link work again.
- [The path `/line-up/{memberId}` also answers for asked members] → Its description in the API says so, and renaming it would only move code.
- [The asked state, the link and the declines change in three ways now] → Each writer locks the project first, in the order of every writer of a line-up, so a join through the link and a stop never interleave.

## Migration Plan

No migration. The previous binary runs on the same database, so rolling back is a plain downgrade.
