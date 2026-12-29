# Design

## Context

See the proposal for the motivation. These facts of the current code shape the approach.

- A change of a member loads the row with `FOR NO KEY UPDATE` (`load_for_change` in `server/roster/adapters/src/member_store.rs`), stores it and announces the new address. Participation then locks projects, gatherings and invitations, and Delivery corrects the waiting messages last.
- Participation holds members through `Members::hold_members` in `server/participation/application/src/suppliers.rs`. It ends in `FOR KEY SHARE`, which does not stop a change of the address. It runs after the locks on projects and gatherings.
- Mails are queued in four places, which are `send` and `cancel_again` in `invitations.rs`, `send` in `projects.rs` and `queue_cancellations` in `events.rs`, all in `server/participation/application/src/`.
- Cancellation and deletion of a gathering start in `server/planning/application/src/gatherings.rs`. Planning locks the gathering and only then announces the event that makes Participation queue mails.

## Goals / Non-Goals

**Goals:**

- No use case locks a project, a gathering or an invitation before the shared lock on the members it mails.
- Every recipient that gets a mail today still gets it, with the one exception that decision 3 names.

**Non-Goals:**

- Use cases that queue no mail keep their key-share lock and its place, such as the change of a line-up, an answer and the join of a gathering.
- The sign-in mail and a delivery that has already started stay as they are.

## Decisions

### 1. Participation reads the members it addresses under a shared lock

The port `Members` gets a function, for example `address_members`, that takes identifiers and returns the members in ascending order of the identifier. Its adapter calls a new query of Roster that selects the full rows with `ORDER BY id FOR SHARE`. `FOR SHARE` conflicts with the lock of a change and not with a second `FOR SHARE`, so senders do not block each other at the member.

One function that locks and reads leaves no gap between lock and read. The name, the address and the active state then stay fixed until the action commits, so the second read after the withdrawal of earlier mails goes away, together with each further read of the recipients in a use case that queues mail.

The function of the port that takes the key-share lock is renamed to `hold_members_against_deletion`, as Roster calls its query. The two names then tell the two strengths apart.

The issue rejects a shared lock at the moment in which a mail is queued. The sender holds a gathering by then and could block a change of the member that waits for that gathering.

Section 8 of `docs/arc42/`, "Concurrency", holds the lock, its place in the order and the rejected alternatives. This decision also needs a record, because it makes one consequence of ADR 0031 false, that a mail queued while the address of its member changes keeps the old address. The draft is below.

### 2. The lock comes first, on the members known at that time

|Use case|Members it locks first|
|-|-|
|Invite to a gathering, ask for a project, remind chosen members of a line-up|The chosen ones|
|Resend an invitation or a cancellation|The member of the invitation|
|Notify or remind the members of a gathering|The members with an invitation to it, read without a lock|
|Remind a whole line-up|The members of the line-up, read without a lock|
|Cancel or delete a gathering|The recipients of a cancellation, see decision 4|

After the locks on project and gathering the use case reads its data again, as it does today, and decides from that state who gets a mail. It mails only members it locked at the start.

A new address with new links calls `resend`, `ask` and `remind` in the transaction of the change. That transaction already holds the member with the stronger lock, so the shared lock never waits there.

Section 8, "Concurrency", documents this. No record is needed.

### 3. Notifications and reminders leave out a member who arrives during the wait

A member can get an invitation or join the line-up between the first read and the lock on the gathering or project. Notifications and reminders leave this member out, as if they had come before the other action. The member stays without a notification or reminder, the page shows that and the organizer can send again. A late lock on this member was rejected, because it breaks the order of locks. A new start of the action was rejected here, because the result without the member is already one of the two orders.

Section 8, "Concurrency", documents this. No record is needed.

### 4. Planning announces a cancellation before it locks the gathering

A cancellation must reach every invited member, also one whose invitation was in progress when it began. The test `cancellation_waits_for_an_invitation_in_progress` holds this. So decision 3 does not fit here.

Planning gets a further domain event, for example `GatheringAboutToBeCancelled`. `cancel` and `delete` announce it before `load_for_change`. Planning still knows no receiver. The event announces only the attempt, which section 5 states, because the cancellation can still be refused. The deletion announces it for every gathering, because only the locked gathering says whether the deletion cancels it. A shared lock without a mail costs little.

Participation reacts in `server/participation/adapters/src/planning_events.rs` in these steps.

1. Open a savepoint with `begin` on the connection, as `member_store.rs` does.
2. Read the recipients of a cancellation, lock them with the function of decision 1 and hold the gathering.
3. Read the recipients again. If each one is locked, keep the savepoint and finish.
4. Otherwise roll back to the savepoint and begin again with step 1.

PostgreSQL releases the row locks of a savepoint that is rolled back, so a new attempt starts without a lock and keeps the order. Another attempt happens only when a further recipient was committed during the wait, so the loop ends. Steps 2 and 3 are one use case of the application ring that answers whether every recipient is locked. The savepoint and the loop stay in the adapter, because the port for transactions knows no savepoint. A recipient that was deleted meanwhile counts as locked, because the second read no longer names it.

The deletion therefore reads the recipients before it holds the gathering, which the requirement "Deletion waits for the lock of the gathering" of `gatherings` rules out today. The delta changes it. That early read only chooses the locks. The deletion still decides what it deletes and whom it mails from what it reads under the lock of the gathering.

Once the gathering is held, no other action adds a recipient. The later events compute the recipients again and read them with the same function, which waits for nothing, because the transaction already holds these locks.

Alternatives that were rejected:

- A new start of the whole use case in Planning. Planning would have to know why Participation asks for it.
- A failure when a further recipient appears. A cancellation would then fail in an ordinary case that works today.
- A shared lock on all members. Every save of any member would wait for each cancellation, and a member created meanwhile would still be missing.

Sections 5 and 8 of `docs/arc42/` document the event and the lock. No record is needed.

### 5. Two senders in a row need nothing further

The issue leaves this open. A second sender that arrives while a change waits for the first one shares the lock at once, and the change then waits for both. A second sender that arrives once the change holds the member waits and reads the new address. The correction runs as a statement of its own after the lock, so it sees the mails of both senders. Every sender holds the member, also the request for a sign-in link. No mail can therefore appear while the correction waits for a delivery, and Delivery reads the waiting messages once instead of twice. A test proves the case. If it fails, the change closes the case within the order of locks.

### Draft of the record

ADR 0038, "Share lock on members before mail is queued". It supersedes the consequence of ADR 0031 that a mail queued while the address of its member changes keeps the old address.

- Context: The correction of waiting messages misses a message that is not committed yet.
- Decision: We will lock the members that a mail about a gathering or a project addresses with a share lock, before any other lock of the action, and read their address in the same step. The record links to section 8 for the order of locks and the rejected alternatives.
- Consequences: The waiting mail carries the current address. A save of a member waits for each running action that mails the member, and so do a save that changes who stands in a section and the deletion of a section. A notification or reminder leaves out a member who arrives while it waits. A deletion of a gathering locks recipients also when it sends no mail. A cancellation or deletion may lock its recipients again. A delivery that has already started and the sign-in mail stay as they are.

### Affected sections of arc42

|Section|Change|
|-|-|
|4, solution strategy|The row about mail names the lock and links ADR 0038.|
|5, building block view|The table of notifications names the new event between Planning and Participation. The interface of Roster names the shared lock on members, and the interface of Planning names the event. The text says that the event announces only the attempt.|
|8, "Concurrency"|The shared lock on the addressed members stands first in the order. The text says who takes it, why it comes before project and gathering, what happens to a member who arrives during the wait, how the cancellation begins again and which alternatives the decisions 1, 3 and 4 rejected. Sentences that no longer hold go, such as the claim that every other context takes only a key-share lock and the read of the recipients after the withdrawal.|
|9, architecture decisions|The table lists ADR 0038 and marks ADR 0031 as partly superseded.|
|10, "Order of locks"|The row names the new test for a cancellation and a change of the address.|
|11, risks|The row about a mail that is queued while the address changes goes.|

## Risks / Trade-offs

- [A save of a member waits longer, because it now waits for every action that mails the member. A save that changes who stands in a section and the deletion of a section wait in the same way. Such an action can itself wait for a delivery in flight, which ends after two minutes at the latest.] → Accepted. The save already waits in this way for a delivery to the member itself, and it ends with the correct address.
- [A new use case could queue a mail without the early lock.] → The text in section 8 states the rule, and the unit tests of the use cases compare the order of the steps.
- [Existing tests count waiting requests or list the steps of a use case, and the new lock changes both.] → Adapt the steps and the counts. The outcome that each test asserts stays.
