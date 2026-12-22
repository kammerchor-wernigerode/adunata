# Design

## Context

`server/src/mail.rs` holds everything of Delivery in about 400 lines of production code. It has four parts.

- The outbox. `enqueue` writes a row into `mail_outbox`. `drop_waiting`, `delete_of_projects`, `detach_waiting_queued_at` and `withdraw_of_member` remove or change rows. `deliver_due` sends up to ten mails, each in its own transaction, and holds the rule for the next attempt in SQL.
- The frame. `enqueue` puts the HTML content of a mail into a document with the letterhead, the style element for both colour schemes and the preheader.
- The building blocks of the content. `heading`, `button`, `muted`, `escape_html`, `legal_footer` and three colours. `access.rs`, `invitations.rs` and `project_links.rs` write their mails with them. The classes `button`, `muted` and `strip` that they emit get their dark colours from the style element of the frame.
- The transport over SMTP with lettre and the mail confinement.

Only the binary uses the module. No crate of a moved context names it.

Three things tie the outbox to other contexts.

- `deliver_due` joins `members` and sends to the address and the name that the member has at that moment.
- The columns `invitation_id` and `project_id` name data of Participation. The old code of Participation reads the outbox in three SQL statements of its own. Two read the newest mail, one per invitation and one per project and member. The third asks whether a project still has any mail, which the retention needs for a project that has only mails left. The foreign key to invitations still cascades, and four deletions of invitations rely on it.
- The column `member_id` names the recipient. Its foreign key into `roster.members` has no cascade, and the receiver of the event of a deleted member removes the rows.

The black box of Delivery in the building block view lists three open points. They are the home of the helpers for content, how Delivery learns of a changed address and how a sender finds its mails again. This design closes them.

## Goals / Non-Goals

**Goals:**

- Delivery follows the target with three crates, its own schema, no knowledge of a sending context and no read of a table of another context.
- Every mail looks and behaves as it does today.
- The commands that Participation will use to queue, withdraw, release and remove are the ones that stay, so the change that moves Participation changes no command of Delivery.

**Non-Goals:**

- Moving Participation. Its old modules keep their SQL and reach Delivery through a bridge in the binary.
- The reads of Delivery. The old code reads through a view. The change that moves Participation adds the use case when its port needs it. That use case answers three questions for many references in one call, and the reference of decision 3 serves each of them: the newest state per reference, the newest state per reference and member, and which references still have a message.
- Another way of delivery, new settings or a change of any text of a mail.
- A stop signal for the timer of the delivery. It ends with the process as today.

## Decisions

### 1. One pull request, with the preparation first

The change is one pull request. Its first group of tasks is a preparatory refactoring inside the old code, as Fowler describes it. The cascade from invitations goes and the old code removes its mails by a call. Each group leaves a state that compiles and passes the checks. The estimate is 60 to 70 changed files. If the count passes 100, the pull request splits after group 1, which stands on its own.

Two pull requests from the start were rejected, because the second would be small enough to review with the first and each pull request costs a full round of checks and reviews.

### 2. A message is finished and carries its recipient

A sender hands Delivery a message with the address and the name of the recipient, the identifier of the recipient member, the subject, the preheader, the plain text, the HTML content, the language, an optional calendar file and an optional reference. Delivery stores the address and the name and reads no table of Roster.

Roster raises a new domain event when a change of a member alters the first name, the last name or the address. The event carries the identifier, the new address and the new full name. The use case of Roster announces it after it stored the member, as it does for a member who became active again. It comes after the event of the return, because the receiver of that event locks projects, gatherings and invitations, and a message is locked last. The adapter of Delivery receives it and calls a use case that corrects the messages of that member that still wait. A failure of the correction rolls the change of the member back. Access and the old receivers of Participation ignore the event. A waiting mail therefore still reaches the new address, which the new requirement of `mail-delivery` states.

A port from Delivery to Roster that reads address and name at the time of sending was rejected. It adds a use relation to the context map for a context that the map shows as a pure supplier, and every delivery would then depend on a second context. Sending to the address of the time of queuing was rejected, because a mail that waits through an outage of the mail server would go to an address that the organizer already corrected.

The copy of name and address in Delivery lives only while the mail waits. The statement that ends a delivery removes it together with the content, as [ADR 0013](../../../../docs/decisions/0013-mail-loses-its-content-once-its-delivery-ends.md) says. The body of a waiting mail holds the first name already, so the copy adds no new kind of personal data. Section 8 rejects a copy of names that events keep current for Participation, because that copy would live as long as the invitation. The copy in Delivery ends with the delivery, and section 8 says so after this change.

### 3. One opaque reference per message

A message carries at most one reference, a short text that the sender chooses, such as `invitation/42` or `project/7`. Delivery stores it and compares it, and never reads its parts. This is the correlation identifier of the enterprise integration patterns. It replaces the columns `invitation_id` and `project_id`.

Delivery offers three commands that take references. One withdraws the waiting messages of these references. One removes every message of these references whatever its state. One releases the waiting messages of these references that were queued at a given instant, which clears their reference so that a later removal leaves them alone. A fourth command removes every message of a member.

The view of decision 8 is the one place that reads the parts of a reference. It is a transitional structure and goes with the change that moves Participation. A message of a project is found by its reference and its recipient member together.

A key that Delivery returns when a message is queued was the candidate of the building block view. It was rejected, because every sender would then keep a table of keys per invitation and per project, and a deletion would have to read that table first. With a reference the sender names what it already knows.

Typed columns per kind of sender were rejected, because Delivery would then name the aggregates of Participation.

### 4. No foreign key from Delivery to a sender

The foreign keys from the outbox to invitations and to projects go, because a reference is no identifier that the database can check. The foreign key of the recipient member into `roster.members` stays without a cascade, as the [ownership of tables](../../../../docs/arc42/08-cross-cutting-concepts.md#ownership-of-tables) says.

The cascade from invitations removed mails without code in four places. Each now calls Delivery before it deletes its invitations.

|Place in the old code|Today|After this change|
|-|-|-|
|Retention of invitations of ended gatherings|Cascade removes every mail|Removes every message of these invitations|
|Deletion of invitations by an organizer or by a join|Drops waiting mails, cascade removes the rest|Removes every message of these invitations|
|Deletion of a gathering|Queues the cancellation mails without an invitation or detaches the ones of an earlier cancellation, cascade removes the rest|Queues the cancellation mails without a reference or releases the ones of an earlier cancellation, locks the invitations, then removes every message of the invitations|
|Deletion of a member|Cascade, then the receiver of Delivery|The receiver of Delivery removes every message of the member|

The release is the successor of `detach_waiting_queued_at`. A cancellation mail of a gathering that was cancelled earlier carries the reference of its invitation, as a waiting reminder of the same invitation does. The instant of the cancellation tells the two apart, so the requirement "Outbox after deleting a gathering" of the capability `gatherings` holds unchanged.

The deletion of a gathering keeps its order of today. It queues or releases first, then locks the invitations in ascending order, then removes the messages and then deletes the invitations. A queued mail takes a key-share lock on its member, so the deletion never holds an invitation while it waits for a member.

A deletion that forgets the call leaves rows without personal content behind once they are sent, and waiting mails with a link that no longer works. The integration tests for the deletion of a gathering and of a member assert today that the mails are gone, and they stay. The retention and the deletion of invitations had no such test, because the cascade needed none, so each gets one.

### 5. The frame and the building blocks of content belong to the domain of Delivery

The frame, the letterhead, the plain text with the name of the ensemble, the building blocks `heading`, `button`, `muted`, `escape_html` and `legal_footer` and the colours move into `delivery-domain`. They are pure functions over text and need no library. `delivery-application` exports them again, so the adapter of a sender reaches them through the one crate of Delivery that it may use. Delivery applies the frame when a message is queued, as `enqueue` does today. The name of the ensemble is part of the frame, a value that the caller hands to the use case with each message. The wiring builds it from the settings. A value held by the adapters since start-up was the first idea. It would need a second object besides the repository in every place that queues a message, and the state of the API holds the name already.

The reason is that frame and building blocks are one layout. The building blocks emit classes, and the style element of the frame gives these classes their dark colours. Two homes would separate a class from its style.

`legal_footer` takes each link with its label as text, already translated by the sender, so Delivery needs no catalog and does not know which links exist.

A copy of the building blocks in each sending context, which the building block view named, was rejected for the reason above. The kernel was rejected, because it holds only identifiers. A technical crate of its own was rejected, because every sender already depends on `delivery-application` and a fourth crate lengthens the build for nothing.

Delivery still knows no sending context. It knows how a mail of Adunata looks and nothing about what a mail says.

### 6. Aggregate and rule of the domain

The aggregate is the message of the outbox. It waits, is sent or has failed. The domain holds the rule that SQL holds today. After a failed attempt number n the next attempt comes after 10 seconds times 2 to the power n minus 1, at most 3600 seconds, and the attempt that reaches the configured maximum marks the message as failed. Ending a delivery, by success or by final failure, drops the address and the name of the recipient, the subject, both bodies and the calendar file. The check constraint of the table that ties content to a waiting message covers the name too.

The repository loads the next due message with `FOR UPDATE SKIP LOCKED` in ascending order, so two deliveries never send the same mail.

### 7. Ports and use cases

`delivery-application` holds these use cases.

|Use case|Entry|Caller|
|-|-|-|
|Queue a message|takes a connection|adapter of a sender, inside the transaction of its use case|
|Withdraw the waiting messages of references|takes a connection|adapter of a sender|
|Release the waiting messages of references queued at an instant|takes a connection|adapter of a sender|
|Remove every message of references|takes a connection|adapter of a sender|
|Remove every message of a member|takes a connection|receiver of the event of Roster|
|Correct the recipient of the waiting messages of a member|takes a connection|receiver of the event of Roster|
|Deliver the next due message|owns the transaction|timer|

The commands for messages that wait load only those with a lock, and the aggregate decides which of them change, so the rules are tested without PostgreSQL. A removal locks the identifiers and loads no content.

Each use case that takes a connection has no entry that owns a transaction, because no route and no job calls it alone.

The ports are the repository of messages, the mailer that sends one message and answers with success or the kind of failure, and the clock. The clock takes the connection and answers with the time of the database, because the database stamps the instant at which a message is queued. A second clock on the host could disagree with it and delay a message or its next attempt. `delivery-adapters` implements the repository with sqlx and the mailer with lettre, with the transport, the sender address and the mail confinement. The kind of failure keeps the fixed texts of today, so no message of a mail server reaches the log.

The use case for a delivery answers with the message, the number of the attempt, its outcome and whether it was stored, and the timer writes the log entry, because an application crate knows no library for logs.

The integration tests of the adapters lie in the binary, in `server/src/delivery.rs`, as those of the other contexts do. They need the migrations, which belong to the binary. The unit tests for the kinds of failure move with the code.

The timer stays in the binary, in `server/src/delivery.rs`. It calls the use case every two seconds until no message is due or ten were handled, and logs a failed pass as today.

### 8. Schema and view

A migration creates the schema `delivery` and moves `mail_outbox` into it as `delivery.messages`. It adds the columns for the name of the recipient and for the reference, fills the reference from `invitation_id` and `project_id`, sets the address and the name of each waiting row from `roster.members`, because the stored address of such a row may be older than the address of its member, drops the two old columns with their foreign keys and indexes and adds an index on the reference.

A view `mail_outbox` in the old schema shows the table under its old column names and derives `invitation_id` and `project_id` from the reference. The three reads of the old code of Participation and its tests keep working through it. Production code never writes through it, and `dev/structure.py` checks that. A test that inserts a row with an invitation or a project writes into `delivery.messages`, because a derived column takes no value. So does the test that puts a row trigger on the outbox, because PostgreSQL allows no such trigger on a view. The end-to-end test that stores a failed mail of a project does the same. A test that marks a mail as sent or failed with SQL also writes into the table, because it has to clear the name of the recipient, which the view does not show.

The list of invitations asks the view for the newest mail once per invitation. An index on the expression of the view keeps this fast, about 0.1 instead of 12 milliseconds for 100 invitations and 7,800 messages. It goes together with the view.

### 9. Wiring, the bridge and the receivers

`server/src/delivery.rs` builds the adapters of Delivery from the settings and holds the timer. It also holds the bridge for the old code of Participation, with one function each to queue a message, to withdraw, to release and to remove by invitation and to remove by project. Each builds the reference and calls the use case. Small helpers next to them build a reference, a recipient and the footer with the labels of the catalogs. Each of these items carries `#[deprecated]` with a note that names the change that moves Participation.

`delivery-adapters` implements the port for the events of Roster. The receivers in `server/src/roster.rs` call it where they call `mail::withdraw_of_member` today, and it also handles the new event. `dev/structure.py` gets a map of notifications next to the context map, so that the adapter crate of a notified context may depend on the application crate of the context that raises the event. Without it the check would name a border that the target does not have. A context that is only notified may take the port, the event and the refusal and nothing else, so the check still finds a call of a use case.

The adapter for the mail with the sign-in link moves into `access-adapters`. It builds the message with the building blocks of Delivery and calls the use case to queue it. The wiring of Access hands it the public address of the instance, the legal links, the name of the ensemble and whether local mode is on. It gets the texts of the catalogs through a trait in the wiring that the binary implements, as `roster-adapters` gets the supported languages. The name of the ensemble has two readers after this change. Delivery prints it in the frame, and a sender picks its texts by it. The log entry with the link for local mode moves with the adapter, so `access-adapters` depends on `tracing`. The tests of the texts of the sign-in mail stay in the binary, because they read the real catalogs. A single mail no longer holds the name of the ensemble, so integration tests of the queued mails replace the assertions on that field.

### 10. Order of locks

A message is locked last, after invitations. Only the delivery and the commands that withdraw, release, remove or correct hold a lock on a message, and none of them takes a lock of another kind afterwards. A command that touches several messages locks them in ascending order of their identifier first, so two commands never block each other. A transaction with two commands, such as the retention with its invitations and then its projects, has no order across both. A withdrawal, a release and a correction therefore lock only messages that wait, and a removal of finished messages does not meet them. Such a command waits for a delivery in flight of one of its messages, as `drop_waiting` does today. A save of a member that changes name or address therefore waits for a mail to that member that is being sent, for at most two minutes. The mail library limits only the connect and waits without a limit for an answer, so the adapter sets a limit for the whole delivery of a message. Without it a mail server that goes silent would block the save for good. Skipping the locked message was rejected, because its next attempt would then go to the old address.

### Architecture documentation

|Section|Change|
|-|-|
|[5 Building block view](../../../../docs/arc42/05-building-block-view.md)|Black box of Delivery with its interface, its place and no open point. The black box of the binary names `delivery.rs`. The table of notifications gets the changed name or address of a member. The open point of Access about the sign-in mail goes. The line about Delivery under level 3 names the rule for attempts.|
|[8 Cross-cutting concepts](../../../../docs/arc42/08-cross-cutting-concepts.md)|Mail delivery says where frame and building blocks live and why, what a reference is and how a waiting mail follows its member. Concurrency names the place of a message in the order of locks. Retention of personal data says that the sender removes its messages by reference. Ownership of tables states the exception for a reference, which the database cannot check, and its reason. How contexts connect says why the copy of name and address in Delivery is allowed.|
|[10 Quality requirements](../../../../docs/arc42/10-quality-requirements.md)|Places of the tests that the scenarios name, where they move.|
|[9 Architecture decisions](../../../../docs/arc42/09-architecture-decisions.md)|The new record. ADR 0013 stays accepted and its status names the two superseded sentences, as ADR 0010 does for ADR 0030.|
|[11 Risks and technical debt](../../../../docs/arc42/11-risks-and-technical-debt.md)|Delivery is done and the binary wires it. The transitional adapter for the sign-in mail goes. New rows for the view `mail_outbox`, which is also the one reader of the parts of a reference, and for the bridge. The row about the receivers of Roster loses Delivery. A new risk names the mail that is queued while its address changes.|
|[12 Glossary](../../../../docs/arc42/12-glossary.md)|Message and reference as terms of Delivery. The outbox names its table.|

The home of the layout, the event for a changed recipient and the missing foreign keys are subjects of sections 5 and 8 and need no record. [ADR 0006](../../../../docs/decisions/0006-outbox-for-mail.md) stays as it is.

Decisions 2 and 3 change two sentences of [ADR 0013](../../../../docs/decisions/0013-mail-loses-its-content-once-its-delivery-ends.md), so they get a record, as [ADR 0029](../../../../docs/decisions/0029-records-for-decisions-without-a-place-in-arc42.md) asks.

### Draft of ADR 0031: A message carries the name of its recipient and one reference

**Context.** ADR 0013 stores the bare address of a recipient and lets Delivery take the display name from the member at the time of sending. It references the member and the invitation of a mail with nullable columns. Both tie the outbox to tables of Roster and of Participation, and Delivery is a context of its own that knows no sender.

**Decision.** We will store the address and the name of the recipient in the message. An event of Roster corrects both while the message waits. We will give a message one reference that its sender chooses and Delivery does not read, in place of a column per kind of sender. We keep the column for the recipient member and its foreign key without a cascade. We will clear the name with the rest of the content in the statement that ends the delivery.

**Status.** Accepted. It supersedes two sentences of ADR 0013, the one about the display name and the one about the nullable columns for member and invitation. The rest of ADR 0013 holds.

**Consequences.** Delivery reads no table of another context. The name of a recipient exists a second time while a mail waits and is gone once its delivery ends. A sender that deletes its data removes its messages by a call, because no foreign key does it.

## Risks / Trade-offs

- A deletion of invitations forgets to remove its messages → the four places are listed in decision 4 and each has an integration test that counts the rows.
- The event for a changed recipient is raised for a change that alters neither name nor address, or not raised for one that does → unit tests of the aggregate of Roster for both, and the integration test of the first scenario of the new requirement.
- The migration fills a reference wrongly, and a sent mail then shows no state at its invitation → an integration test of the migration with one row of each kind, read through the view.
- A test writes through the view into a derived column and fails with a message of PostgreSQL that names the view → the build thread moves these inserts to the table in the same group that creates the view.
- Three more crates lengthen the checks → the build thread measures the checks after group 2, reports the number in the pull request and goes on, also when they pass 12 minutes. The risks name the count of crates per context as the first thing to reduce. The job took 9 minutes 19 seconds on `main` with a warm cache and 11 minutes 35 seconds on a pull request with a cold one, against a limit of 12 minutes.

- A mail that is being queued in the same moment in which the address of its member changes keeps the old address. Neither transaction sees the other, and the correction finds only messages that are stored already. Today the join at the time of sending covers this case → accepted and named in section 11. A shared lock on the member when a mail is queued would close the gap. It can block a change of the member that waits for a gathering while the sender holds that gathering, and section 8 rules out such a lock for this reason.

## Migration Plan

Two migrations, applied at start-up as every other. The first drops the foreign key from the outbox to invitations, the second moves the table. A waiting mail survives it with its content, its recipient and its reference. A downgrade needs a backup from before the update, as for every migration of this rework.

## Open Questions

None.
