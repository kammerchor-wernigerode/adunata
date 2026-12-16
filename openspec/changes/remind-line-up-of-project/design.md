# Design

## Context

The module `project_links` in `server/src/project_links.rs` asks members for a project. `invite_members` locks the project and its unended gatherings, gives each member a new secret through `ask`, records the named gatherings with `record_named`, marks the invitations notified through `invitations::notified_by_project_mail` and queues `project_mail` with a calendar file of all named gatherings, all in one transaction. `project_mail` knows two kinds, `First` and `Again`. `takes_responses` is private to the module.

The reminder of a gathering is `remind_pending` in `server/src/invitations.rs`. It reminds only notified invitations with an active link. The reminder of a project follows another rule. It includes invitations that are not notified yet and members whose link to the project is revoked or missing.

`mail::enqueue` in `server/src/mail.rs` prepends the name of the ensemble to the plain text part of every mail, as "Name of the ensemble in the plain text part" of `mail-delivery` requires.

On the client, `ProjectLineUp.tsx` shows the section "Line-up" from `GET /api/projects/{id}/line-up`. `ProjectLinkSection.tsx` shows the section "Link to the project" from `GET /api/projects/{id}/line-up/{memberId}`. `NotifyMembers.tsx` on the overview of a gathering is a confirmation dialog with names, "Show names" and the first focus on "Back". `RootLayout` moves the focus to `data-arrival-focus` only after a change of route.

## Goals / Non-Goals

**Goals:**
- One rule for the recipients, computed on the server, which the reads, the route and the mail share.
- One transaction per send that replaces the links, records the named gatherings, notifies the invitations and queues the mails.

**Non-Goals:**
- No change to the reminder of a gathering, to "Invite again", to "Revoke link" or to the first mail of a project.
- No handling of a gathering deleted while a reminder that names it waits in the outbox.
- No new table and no migration.

## Decisions

### Decisions taken from the issue

The issue settles these, and the change keeps them as they are. None of them needs a record, because each is behaviour of the feature that the specs hold.
- The recipients are each active member of the line-up who stands at one or more gatherings of the project that take responses and have no response from the member. A gathering takes responses while it is not cancelled, has not begun and its deadline has not passed. A gathering where the member is taken out does not count. Members not notified yet and members whose link is revoked or missing count. Inactive and asked members never receive it.
- Button, dialog, notice and mail count by this one rule.
- The mail names only the open gatherings of the member, and afterwards each of them counts as notified for the member.
- Each reminder stores a new secret of the link to the project in place of the old one, in the transaction that queues the mail.
- The server reminds in one transaction and reports the count. With nobody to remind it reports 0.
- The texts of button, dialog, notice, mail and "Resend" in English and German, the dialog with up to twelve names and "Show names", the first focus on "Back" and the notice with `data-arrival-focus`.
- "Resend" sends the reminder of the project to one member without a dialog and is missing for an inactive member and for a member without an open gathering.

### Where the rule lives

A `pub` function in `project_links` returns the recipients of a project with their open gatherings. It works on a connection, so a read-only snapshot and the locking send both use it. It reads the unended gatherings of the project with `gatherings::find_with_revision` and keeps those for which `takes_responses` holds, so `Gathering` alone judges `begun` and `deadline_passed`. Only then it joins the invitations of the active members of the line-up at these gatherings with `taken_out IS NULL` and without a response. `taken_off_at_any` is the wrong filter here, because it counts only `taken_out = 'gathering'`. The send names exactly the gatherings this function returns, and `projects` reads the same function for the flag `remindable` in `LineUpMember` and `LineUpEntry`. The alternative was to let the client derive the rule from `ProjectGatherings` and `MemberGathering`. It was rejected, because `LineUpMember` counts "not ended" and `MemberGathering` lacks `begun` and the deadline, so the client would need a second copy of the rule.

This is not architecturally significant, because the rule is behaviour of the feature, which the specs hold, and no operator or instance notices where it lives.

### One route for the whole line-up and for one member

`POST /api/projects/{id}/reminders` takes the body `InvitationRequest` and answers 201 with `Invited { count }`. The page of a project sends `{}`, and "Resend" sends `{"memberIds":[<id>]}`. The extractor `Json` needs a body, as for `POST /api/projects/{id}/invitations`. A count of 0 for one member is a failure on the client, as `inviteAgain` in `ProjectLinkSection.tsx` treats it. A second route for one member would duplicate the same transaction. The route answers no 422 when no gathering takes responses, because the issue asks for the count 0 then.

This is not architecturally significant, because a new route of the organizer API is behaviour of the feature and changes no interface an operator runs.

### A new link without asking

`ask` sets `asked = true`, and the section "Asked" lists members by that flag, so the reminder must not use it. A new private function of `project_links` upserts the row of `project_links` with the hash of a new secret and leaves `asked` as it is, false for a new row. A row whose link was revoked or ended gets a working secret again. Old links to a gathering in `project_link_old_links` stop working on their own, because their `link_hash` no longer matches.

This is not architecturally significant, because the link to a project keeps its form, storage and lifetime.

### Lock order

The send locks the project with `projects::lock` and then its unended gatherings with `gatherings::lock_unended_in_projects`, in the order of `invite_members` and of every writer of a line-up. Then it reads the recipients, and for each one it renews the link, calls `record_named` and `invitations::notified_by_project_mail` and queues the mail. A concurrent answer, save of the line-up or join therefore waits for the commit or is seen by the read.

This is not architecturally significant, because it follows the lock order every writer of a line-up already uses.

### A third kind of `project_mail`

`MailKind` gains `Reminder`. It differs from `First` in the subject, the preheader with `{titles}`, the muted line below the name ("{count} open gatherings" without the span), the request and the sentence before the button, which is the reply sentence of the reminder alone, without `project-mail-join`. Rows, rule, calendar file, calendar sentence and footer stay shared. The catalogs get the new texts, with `{titles}` built by the server from one message for two titles and one for the first title with the number of the others. Every named gathering takes responses, so each row carries the line "Answers until the end of {day}" or none.

This is not architecturally significant, because the mail reuses the outbox and the calendar file of ADR 0006 and ADR 0026 as they are.

### The name of the ensemble in the plain text part

The issue says that the plain text part follows the HTML part "without the head of the ensemble", and its German example with the name of the ensemble set starts with the name of the project. `mail::enqueue` prepends the name of the ensemble to the plain text of every mail, and the mail "Invite again" built on the same example keeps that line. This change reads the example as the text that `project_mail` builds. The plain text part of the delivered mail starts with the name of the ensemble when the operator set it, as `mail-delivery` requires. No requirement of `mail-delivery` changes.

This is not architecturally significant, because the delivered mail follows the existing rule of `mail-delivery`.

### Client

A new component `RemindLineUp.tsx` in `client/src/routes/_organizer/projects/-components/` follows `NotifyMembers.tsx`, with a `Dialog` with `onOpenAutoFocus` on "Back", names joined with `joinPlaces`, "Show names" through `notify-show-names` from 13 names on, `error-unexpected` in a region with `role="alert"`, `useSubmission`. It takes the recipients from the members of the line-up with `remindable`, so it needs no extra request. `ProjectLineUp.tsx` places it between "Invite members" and "Edit line-up", as the redesign of the page orders them. After sending, the page of the project refetches the queries of the project and shows `reminders-sent` in its notice slot with `data-arrival-focus` and focuses it itself, because no route change happens. After a successful send the dialog skips its return of focus to the button, which still stands for members without a response, so the notice keeps the focus. A close with Escape, "Back" or a click outside during a running send returns the focus to the button and lets the send finish, and the notice then takes the focus. `ProjectLinkSection.tsx` gets "Resend" before "Revoke link" and its sentence while `entry.remindable` is true and the member is not asked, and uses its `act` helper for notice and error.

This is not architecturally significant, because pages of the organizer are behaviour of the feature.

### Records

No decision above needs a record in `docs/decisions/`, so the change drafts none.

### Affected arc42 sections

- `docs/arc42/05-building-block-view.md`: the row of `project_links` names the reminder of a project among its responsibilities and its route among its interface.
- `docs/arc42/12-glossary.md`: the entry "Reminder" names the reminder of a project next to the reminder of a gathering.
- `docs/arc42/06-runtime-view.md`: the section "Inviting members to a project" names "Remind line-up" and "Resend", which send the reminder of the project with a new link, and links to the rule of the link in section 08.
- `docs/arc42/08-cross-cutting-concepts.md`: the section "Personal links" names the reminder of a project as a writer of the link, which creates a missing link and gives a member with a revoked link a new one, unlike the reminder of a gathering.

## Risks / Trade-offs

- [Mail and new links for many members at once cannot be undone] → The dialog confirms with names and the first focus on "Back". The route reminds only the recipients of the rule.
- [A member answers while the dialog is open, so the notice counts fewer than the button] → The notice shows the count of the server, and the section refetches the line-up.
- [A reminder replaces a link that a member is about to use] → The same holds for the reminder of a gathering and for "Invite again". The dialog says that the old link stops working.
- [A reminded member stays a recipient until they answer, so a second send mails them again and ends the link of the first reminder] → The rule of the issue has no pause after a reminder. The button keeps its count after sending, and the dialog says that the old link stops working.
- [A long send holds the lock of the project] → The send queues mail into the outbox only and delivers nothing in the transaction, as `invite_members` does.
