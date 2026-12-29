# Design

## Context

See proposal.md for the motivation and the specs for the behavior. This section holds only what shapes the approach. All of it comes from reading the code at commit `e46fb24b`.

- `Gathering::revise` in `server/planning/domain/src/gathering.rs` overwrites the details and returns one event, `ProjectsOfGatheringChanged`. `PlanningEvent` in `server/planning/domain/src/event.rs` has no variant for changed days, times or places. `GatheringDetails`, `Days` and `Times` derive `PartialEq`, so two states can be compared.
- Participation reacts to the events of Planning in `server/participation/adapters/src/planning_events.rs` and `server/participation/application/src/events.rs`, inside the transaction of the save.
- Roster already asks a question before a save. `change` in `server/roster/application/src/members.rs` stores the member, asks a port of its own for the number of links that stop and answers with `MemberRefusal::LinksStop(count)` while the request holds no decision. The route answers with status 409, and `NewLinksQuestion.tsx` repeats the save with the decision.
- Delivery renders a mail when it is queued and stores the finished text, with the secret of the personal link in it. Delivery has no event at the moment a mail is sent and knows no sending context.
- Participation creates the secret of a link when it queues the mail and stores only the hash in the invitation, so the old link stops in that transaction.
- Participation stores nothing about what a mail told a member. An invitation knows only whether it is notified.
- Every action that queues mails about gatherings first locks the members it addresses with a share lock, before it waits for a gathering, as [concurrency](../../../../docs/arc42/08-cross-cutting-concepts.md#concurrency) and [ADR 0038](../../../../docs/decisions/0038-share-lock-on-members-before-mail-is-queued.md) say.
- A foreign key from a table of one context into a table of another has no cascade. The owning context deletes its rows in the use case that reacts to the event, as [how contexts connect](../../../../docs/arc42/08-cross-cutting-concepts.md#how-contexts-connect) says.
- The binary runs two timers, the delivery of the outbox every 2 seconds and the deletion of expired data every hour.

## Goals / Non-Goals

**Goals:**

- One mechanism covers the waiting time, the replacement of a waiting mail, the restored state and the change without a mail.
- The mail is composed from the code that composes the invitation mail, so head, frame and closing parts stay one implementation.
- Delivery keeps knowing nothing about what a mail says or who sent it.

**Non-Goals:**

- One mail for changes of several gatherings of a project, which issue #744 covers. The design keeps one row per gathering that waits, so #744 can collect rows per member later.
- A setting for the waiting time and a way to send at once.
- A line about a deadline that changes without the first day. The specs say that such a change tells nobody.

## Decisions

### 1. Planning announces a changed schedule with the decision

`revise` compares the days and the places before and after. When they differ and the gathering is not cancelled, it returns a second event after `ProjectsOfGatheringChanged`. The event says that the schedule of the gathering changed and carries the schedule before the save and whether the members get a mail. A decision for a mail raises the event also when nothing changed. The answer to a save can get lost after the server stored it, and the repeated save then still plans the mail for members who have something to hear.

Planning decides what counts, because the rule is about fields of a gathering. Participation decides who is told, because only Participation knows the members.

The event carries the schedule before the save, because `revise` overwrites it and Participation needs it once, see decision 3. An event without it was considered. Participation would then have to read the gathering before Planning stores it, which makes the order of the steps in the use case of Planning a hidden contract.

The event about the join always comes first and the one about the schedule second. A refusal with `changed` therefore comes before the question about the mail, as the spec asks.

### 2. Planning asks before it announces, as Roster does

The request carries the decision in the new optional field `notifyMembers`. When the schedule changed and the request holds none, the use case of Planning asks a new port, in the words of Planning, how many members a change of this gathering would tell and whether a mail about an earlier change waits. With at least one member it refuses the save with that answer, and the route answers with status 409 and a body with `count` and `replaces`. With no member it goes on as if the decision were not to send. The event is announced only with a decision, and `Refused` stays the unit that it is. The dialog can stay open while the waiting mail leaves. The request therefore carries in `replacesWaitingMail` what the dialog said, and a decision against a mail is asked again when it counted on a mail that no longer waits.

This is the path of the member form, so the two questions before a save work alike on the server and in the client.

Turning `Refused` into an enum with a case for the question was the first draft and was rejected. `announce` is also the answer for creating, cancelling and deleting a gathering and for deleting a project, and each of those callers would have to handle a case that only one event can raise. The application ring of Planning would also learn the words of Participation.

A route that previews the change before the save was considered, like the join check. It was rejected, because the client would send the same values twice to two routes and the server would decide twice what counts.

### 3. Participation keeps what a member has yet to hear

A new table of Participation holds, for a member and a gathering, the schedule the member heard last: first day, last day, start and end time with their time zones and the places. A row exists while the member is behind, and after a restored state until the mails of the gathering no longer wait.

- When the event of decision 1 arrives, Participation inserts the schedule before the save for every member who heard of the gathering and has no row. These are the members with a notified invitation, the ones a mail of a project named it to and the ones whose old link opens a project. Members who declined or are taken out are among them, because they can come back later. A member with a row keeps it, because that member already missed an earlier change.
- A member is to tell when the member has a row and the row differs from the gathering as it is now. This one comparison answers the restored state and the parts that the mail names. A save that restores the state a member heard leaves the row in place while mails of the gathering wait, because a further save can change the state again. The row goes when the wait ends, and until then neither the export nor the page of the invitation shows it.
- The count for the question of decision 2 runs before any row of this save exists. It counts the members who may get the mail and have no row, because the save changed the schedule they heard, and the members whose row differs from the gathering as the save stored it.
- Every mail that names a gathering to a member deletes the row of that member and gathering when it is queued, because the mail shows the current state. That holds for the invitation mail, the reminder, the mail of a project and the change mail. The use cases that queue these mails call one function of the application ring for it, next to `withdraw_replaced` in `server/participation/application/src/placing.rs`.
- The members who may get the mail are the recipients of the cancellation mail without the members who declined the gathering. A decline is an answer of an invitation or the stored decline of an asked member in a line-up.

The rows are personal data of Participation with a lifecycle of their own. The foreign keys to the gathering and the member have no cascade. Participation deletes the rows of a gathering when it is cancelled, when it is about to be deleted and when the retention deletes its invitations, and the rows of a member when the member is about to be deleted. The export of a member holds them, see `specs/member-data-export/spec.md`.

A row for every notified member from the start was considered. It needs a write at every place where an invitation turns notified, including the ones without a mail, and a migration that fills the table. The rows for members who are behind need neither, because the event brings the earlier state for everybody who has no row yet.

A version number per member with a history of schedules in Planning was considered and rejected, because Planning would keep data that only Participation reads.

### 4. The waiting time lives in Participation, not in the outbox

A second new table holds one row per gathering whose change mails wait, with the time they are due. A save with the decision to send sets the time to 5 minutes from now and marks every row of decision 3 at the gathering whose member is behind, so each row knows whether a mail waits for its member. A save without a mail marks none, and only marked members get the mail. A save with either decision moves the time of an existing row, and a save that leaves nobody to tell deletes it. A use case of Participation takes each due row, composes the mails from the state at that moment, queues them and deletes the row.

Holding the finished mail back in the outbox was the first idea and was rejected for four reasons.

- The outbox stores the rendered mail with the secret. The spec asks that the old link works during the waiting time, so the hash could not change when the mail is queued. Delivery has no event at the moment of sending, and adding one would let Delivery call back into a sending context, which the context map excludes.
- A further change would have to withdraw and render every waiting mail again, and a save without a mail would have to do the same.
- A member who declines within the 5 minutes would still get the mail.
- The state a member heard last could only move forward once the mail is sent, which again needs the missing event.

Composing at the due time removes all four. The outbox stays as it is and gets no field for a time before which a mail may not leave.

The requirement "Outbox for every mail" of `mail-delivery` still holds. The action that causes the mails is the use case for due rows, and it queues them in its own transaction. The save stores the row that waits in its transaction, so a save that rolls back leaves nothing and a restart loses nothing.

The use case for due rows follows the order of locks that every action with mails follows. It reads the members to tell, locks them with the share lock, then holds the gathering, then locks the waiting row and reads the members again. When a member arrived in between, it drops its transaction, which gives the locks back, and starts again in a new one. The cancellation of a gathering needs a savepoint for this, because it runs inside the transaction of Planning. Here nothing was written before, so the transaction itself can go. A save holds the gathering before it reaches Participation and queues no mail, so it needs no lock on members and takes the waiting row after the gathering too.

Each due row has a transaction of its own. A row that fails keeps the others going. Its time moves one minute ahead in a statement of its own, so a gathering whose mails cannot be composed is tried and logged once per minute and not at every run of the timer.

### 5. A timer of the binary calls the use case for due rows

The binary gets a third timer next to the delivery of the outbox. It runs at the same interval, calls the use case of Participation and logs only failures, as [background work](../../../../docs/arc42/08-cross-cutting-concepts.md#background-work) describes. The use case needs no proof of an organizer, because the decision of the organizer is already stored with the row.

Running it from the loop of Delivery was rejected, because Delivery would then call Participation.

### 6. The change mail is a new kind of mail of Participation

`Mail` gets a variant for the change mail. It carries the gathering as it is now, the schedule the member heard last, the answer of the member with the parts that no longer fit, the invitation if there is one and the secret if the mail has a button. The letter builds on `GatheringHead` with the heading "Changed: <title>", as the cancellation mail passes its own heading, and on the building blocks of `server/delivery/domain/src/content.rs`.

The earlier date is written by the same function that writes the full date of the head. That function takes a planned gathering with the offsets of its times. So the port that reads the schedule of Planning gets one read that plans the stored earlier times at their earlier days. Writing the earlier date by a second function was rejected, because the two forms would drift apart.

The mail carries the reference of the invitation when it has a button, so the state of the newest mail on the page of the invitation covers it. A mail without a button carries none. A change of a mail address takes the newest mail with the reference for the one that carried the link, so such a mail would hide a link in the old mailbox. Older mails about the invitation that wait are withdrawn in both cases.

The mail carries the calendar file, built when the mail is queued, as [ADR 0026](../../../../docs/decisions/0026-calendar-file-attached-to-mails-about-a-gathering.md) decides for the other mails about a gathering.

### 7. The link changes when the mail is composed

The use case for due rows creates the secret, stores its hash in the invitation and queues the mail in one transaction, as sending a reminder does. The mail leaves the outbox at the next run of Delivery. The spec asks that the old link works during the waiting time, and it does, because nothing touches the invitation before the row is due.

A member notified by a mail of a project has a hash that no mail carried. Such a member gets a button, and the change mail is then the first mail that carries a link to the gathering. A notified invitation without a hash is a revoked link and gets no button.

### 8. The state "mail waits" during the waiting time

The read that gives the state of the newest mail of an invitation answers "waiting" while a row of decision 4 exists for the gathering and the member is to tell. A newest mail that failed for good keeps its state, so the overview loses no warning. The page of the invitation then needs no change. The rows of the overview show only a failed mail today, and this change leaves that as it is.

### 9. The dialog reuses the question of the member form

The form of a gathering sends its save from three places. Each of them ends its action on status 409 and hands the dialog the request and what to do with the final answer. The dialog repeats the request with the decision as an action of its own, so no sign runs behind it. The dialog is a component of its own next to the form, built like `NewLinksQuestion.tsx` with `Dialog`, `useSubmission` and the three buttons. Sharing one component with the member form was considered and left out, because title, text and the second button differ and the two would share only the frame that `Dialog` already is.

When the dialog closes, the focus goes to the first refused field after a refusal of the values, and otherwise to the button that opened it, which is "Save" of the form or of the step "Check the change".

### Decision records

No decision of this change needs a new record under [ADR 0029](../../../../docs/decisions/0029-records-for-decisions-without-a-place-in-arc42.md).

|Decision|Where it is documented|Reason|
|-|-|-|
|1 and 2|[Relations between contexts](../../../../docs/arc42/05-building-block-view.md#relations-between-contexts)|The section holds the events between Planning and Participation and what Planning asks of a receiver.|
|3|[Participation](../../../../docs/arc42/05-building-block-view.md#participation) in the building block view and [retention of personal data](../../../../docs/arc42/08-cross-cutting-concepts.md#retention-of-personal-data)|The sections hold what Participation keeps and when it deletes it.|
|4|[Mail delivery](../../../../docs/arc42/08-cross-cutting-concepts.md#mail-delivery) and [concurrency](../../../../docs/arc42/08-cross-cutting-concepts.md#concurrency)|The sections hold how a context hands a mail to Delivery and the order of locks. [ADR 0006](../../../../docs/decisions/0006-outbox-for-mail.md) and [ADR 0038](../../../../docs/decisions/0038-share-lock-on-members-before-mail-is-queued.md) stay as they are, because every mail still enters the outbox in the transaction of the use case that causes it and that use case locks the members first.|
|5|[Background work](../../../../docs/arc42/08-cross-cutting-concepts.md#background-work)|The section names the timers.|
|6|The status of [ADR 0026](../../../../docs/decisions/0026-calendar-file-attached-to-mails-about-a-gathering.md)|The record lists the mails that carry the calendar file. Its status gets one sentence for the change mail, as it got one for the mails of a project. The decision itself does not change, so no new record follows.|
|7|[Personal links](../../../../docs/arc42/08-cross-cutting-concepts.md#personal-links)|The section says which mail stores a new hash.|
|8 and 9|None|They are details of one read and of one form.|

### Affected arc42 sections

- `docs/arc42/05-building-block-view.md`, "Relations between contexts": the table of notifications names the new event. The paragraph that says why Participation sends the cancellation mail names the change mail too, and says that Planning asks Participation through a port how many members a change would tell.
- `docs/arc42/05-building-block-view.md`, "Planning" and "Participation": the interface of Planning names the question, and the interface of Participation names the use case for due change mails and what Participation keeps about a changed gathering.
- `docs/arc42/08-cross-cutting-concepts.md`, "Mail delivery": a paragraph says that a mail which waits on purpose waits in its sending context and is composed when it is due, with the reasons of decision 4.
- `docs/arc42/08-cross-cutting-concepts.md`, "Concurrency": the use case for due change mails and the waiting row get their place in the order of locks.
- `docs/arc42/08-cross-cutting-concepts.md`, "Background work": the example names the timer for due change mails.
- `docs/arc42/08-cross-cutting-concepts.md`, "Personal links": the change mail stores a new hash when it is composed, keeps a revoked link revoked and gives no link to a member without a notified invitation.
- `docs/arc42/08-cross-cutting-concepts.md`, "Retention of personal data": what a member has yet to hear about a gathering goes with the invitations of that gathering.

The guide `docs/operating/personal-data.md` is no part of arc42. It gets a row for the new kind of stored data and its period.

## Risks / Trade-offs

- [A reader of the outbox finds no change mail during the waiting time] → The page of the invitation shows "mail waits", and the paragraph in "Mail delivery" says where the mail waits.
- [A new place that queues a mail about a gathering forgets to delete the row of decision 3, so a member gets a change mail about a state the member already heard] → The use cases call one function, and a test for each kind of mail proves that the row is gone.
- [A mail counts as heard once it is queued. When it then fails for good, a later change mail names no earlier value for the change that the failed mail carried] → The overview shows the failed mail, and "Resend" sends the current state.
- [The mail leaves up to one interval of the timer after the 5 minutes, and then waits for the next run of Delivery] → Both intervals are 2 seconds, which the dialog's "in 5 minutes" covers.
- [A mail of a project that names the old day waits for its next attempt during an outage, and the change mail leaves before it] → The outbox sends by the next planned attempt. The mails share no reference, so nothing withdraws the older one. The member then finds the change mail with the later time of queueing.
- [A change mail without a button waits during an outage, and a cancellation or a newer change mail leaves before it] → It carries no reference, so nothing withdraws it. The cancellation mails for a deleted gathering have the same limit. A reference of its own kind would solve it and is left out until an outage shows the need.
- [An organizer leaves the page before the answer with status 409 arrives, and the change is not stored] → The step "Check the change" already behaves so. A notice on the next page would need a mechanism that no page has.
- [After a lost answer to a decision for a mail, a second decision against it does not stop the mail] → A decision without a mail never stops a waiting one, as the dialog says.
- [The server is down when the rows are due] → The rows stay, and the mails go out after the start, later than the dialog said.
- [Two saves at the same moment both read no waiting row] → Both hold the lock of the gathering, so the second one reads the row of the first.
- [Another branch adds migration `0032` first] → The migration of this change takes the next free number when it is rebased, and the number in its statement on the oldest version follows.
- [The earlier times lie on a day with another offset of the time zone than the new times] → The read of decision 6 plans the earlier times at their own days, and a test covers a move across a change of the clocks.

## Migration Plan

Migration `0032` creates the two tables in the schema of Participation and fills nothing. A gathering that was changed before this change is deployed tells nobody about that earlier change, because no row exists for it.

The release before knows neither table. It could not delete a member who has a row, and the rows would not expire while it runs. So the migration ends with the statement that raises the oldest version of the schema to its own number, as [Migrations](../../../../CONTRIBUTING.md#migrations) asks until the first stable release. The release before then refuses to start on the migrated database, and a rollback needs the backup from before the update.

## Open Questions

- The English wording of the new texts follows the German texts that the issue approves. A reader of the English catalog may sharpen it without a change to what the specs mean.
