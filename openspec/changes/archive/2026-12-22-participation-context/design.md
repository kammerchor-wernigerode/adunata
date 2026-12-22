# Design

## Context

Participation lives in seven modules of the binary. `invitations.rs`, `responses.rs`, `project_links.rs` and `line_ups.rs` call each other in both directions and form one group that cannot be cut. `joins.rs`, `gathering_lists.rs` and `calendar.rs` only use the group. Together they hold about 5,200 lines of production code, about 13,000 lines of tests in 393 tests, 30 routes, three builders of mail and the retention of the whole server.

The code crosses the border of its context in four ways.

- Its SQL joins the views `members`, `gatherings`, `projects`, `gathering_projects` and `mail_outbox`, which show tables of Roster, Planning and Delivery.
- It locks rows of Planning and Roster through these views, with `FOR UPDATE` and `FOR SHARE` on projects, `FOR UPDATE` on gatherings and `FOR KEY SHARE` on members.
- It reaches Delivery through the bridge in `server/src/delivery.rs`.
- It receives the events of Planning and Roster through receivers in `server/src/planning.rs` and `server/src/roster.rs`.

Every one of these structures carries `#[deprecated]` or stands in the table of transitional structures. The seven tables `invitations`, `responses`, `line_ups`, `project_links`, `asked_declines`, `project_mail_gatherings` and `project_link_old_links` are the last tables of the old schema. Their foreign keys into Roster and Planning already have no cascade.

The architecture documentation leaves three points about Participation open. It does not say where the line-up stands in the order of locks, which aggregate a join of Planning and the retention of Participation both lock and through which port.

## Goals / Non-Goals

**Goals:**

- Participation follows the target in every ring, and Cargo and `dev/structure.py` check its borders.
- No view, no bridge, no receiver in the old code and no `#[deprecated]` item is left. The table of the state of the migration goes.
- The behavior stays as it is. Every integration test and every end-to-end test of today passes against the new routes.
- The three open points of the documentation are decided.

**Non-Goals:**

- The mail that is queued in the moment in which the address of its member changes. Closing this gap changes the order in which senders take locks, which is a change of behavior. A refactoring changes none. The risk keeps its row, and a change of its own closes the gap once the context has moved.
- A home for localization and for the creation of secrets. Participation gets both through traits that the binary implements, as Access does. The open point of the binary stays.
- A new feature, a new text or a new column.

## Decisions

### 1. Three pull requests

The work has three steps, and each is a pull request that passes the checks.

|Step|Content|State of `main` after it|
|-|-|-|
|1|What the suppliers must offer, and the domain and the application of Participation with their tests|The old code runs unchanged. The two new crates are built and tested but not wired. The state of the migration says "started" for Participation.|
|2|The adapters, the schema, the wiring and the removal of the old production code|Participation follows the target. Views remain for tests only.|
|3|The removal of the views and of what is left of the transitional structures|The migration is over.|

One pull request was rejected. It would rewrite 5,200 lines and touch about 100 files, so it would lose the second reviewer, and one thread would have to hold all of it.

A cut by aggregate was rejected, with the invitation first and the line-up second. The four modules call each other in both directions, so the first step would need a bridge in both directions that the second step throws away.

A preparation inside the old modules was rejected, as it served Planning. There the preparation separated two contexts. Here the modules end in one context, so a cleaner cut between them has no lasting value.

Step 1 leaves crates on `main` that nothing calls. The time span is short, and their tests run in the check `serverUnitTests` from the first day. Step 2 may change them where an adapter shows a gap.

### 2. Aggregates and the domain service

The domain follows the [white box of Participation](../../../../docs/arc42/05-building-block-view.md#white-box-participation), which this change turns from a draft into the description of the code.

|Aggregate|Holds|Decides|
|-|-|-|
|Invitation|Member, gathering, personal link, notified, taken out and the response|Whether an answer is valid for the gathering it gets through a port, who may answer, what a resend, a reminder and a revocation do to the link and what taking out and taking back do|
|Line-up of a project|The members of the line-up and the asked members, each with link to the project, declines, the gatherings a mail named and the old links of a join|Who is asked, what a mail of the project does to a link, what "Stop asking", a revocation and a change of the line-up do and when a link works|

The response stays a value object with every rule that the constraints of the table `responses` hold today. The domain service places a line-up at the gatherings of its project. It takes the line-up, the invitations at these gatherings and the gatherings and returns the invitations to create, to take out and to take back. The join of a gathering with invited members uses the same service together with the rule about who leaves.

The outcome of a join check is a value of the domain, and the domain builds its canonical text. The confirmation is the SHA-256 of that text, as today. The application hashes the text through the port for secrets, so the value on the wire stays the same and the domain needs no library. A library for hashes in the domain was rejected, because it changes the rule of [structure of a context](../../../../docs/arc42/08-cross-cutting-concepts.md#structure-of-a-context) for one call. The plain text as confirmation was rejected, because it grows with the number of members and shows their identifiers. Planning hands the confirmation on unread, as [how contexts connect](../../../../docs/arc42/08-cross-cutting-concepts.md#how-contexts-connect) says.

A repository loads the whole aggregate through its root and locks it. An action on many invitations, such as placing a line-up at several gatherings, loads these invitations in one call, lets the domain decide and stores them in one call. The adapter may write them in one statement. A statement that decides in SQL was rejected, because the rule would then live in the adapter.

The domain service loads only the invitations of the members whom the action concerns, because every loaded invitation is locked. A change of a line-up concerns the members who join and leave, and an answer concerns one member. A line-up names the members whose rows changed, and the repository writes the rows of these members only. Writing every row was rejected, because the use case holds a lock on the changed members alone. A deletion of another member at the same time would then bring back rows of a member who is gone.

A line-up also keeps each link as it was loaded, and the repository writes only what differs from it. Writing every decline, named gathering and old link of a changed member was rejected. A revocation and "Stop asking" hold no gathering, so a gathering deleted at the same moment would come back in these rows and its foreign key would fail the action. A new row always names a gathering that the use case holds.

A line-up is loaded as a whole also when one member changes. An ensemble has tens of members per project, so the cost is small. An aggregate per member of a project was rejected, because the rules about the line-up as a set would then span aggregates.

The record is not needed. The white box of Participation holds the cut.

### 3. Ports to the suppliers

Participation defines each port in its own words in `participation-application`. `participation-adapters` implements it with a call of a use case of the supplier and translates the answer.

|Port|Supplier|What Participation needs|
|-|-|-|
|Members|Roster|Name, address, language, section and active state of many members in one call, in an order that the caller names. All active members. All sections. A key-share lock on several members in ascending order, before a join locks their invitations.|
|Gatherings and projects|Planning|One gathering with its revision and the instant of its cancellation, many gatherings, many projects by name, the gatherings of a project, all gatherings and all projects for the lists, the projects of a gathering, the gatherings that ended before a day, the projects whose last gathering ended before a day and the projects that a gathering would join with the refusals of Planning. The locks of decision 4.|
|Messages|Delivery|Withdraw, release and remove by reference. The state of the newest message for each pair of reference and member among the given references.|

Roster already answers for many members, for the active members and for the sections. It gains one use case that takes the key-share lock. Its answer for many members comes by identifier today, so it gains the two orders that the lists of Participation show, which are last name before first name and first name before last name, each by the lowered name and then by identifier.

Planning names the instant of a cancellation, because Delivery releases the mails queued at that instant when a cancelled gathering is deleted. It answers for many projects by name, ignoring case. A join needs that order, because the old link leads to the first project by name among those that begin on the same day.

The join check asks Planning which projects a gathering would join. Planning may refuse the named projects. The port returns such a refusal in the words of Participation, and the inbound adapter of Participation turns it into the field errors of today. `participation-adapters` cannot use the mapping in `planning-adapters`, because an adapter crate depends only on the application crate of a supplier.

Planning gains the use cases for the locks and for the two sets by a day. The rule "ended before a day" is a rule about a set, so the domain of Planning states it and its adapter writes the query, as [business rules](../../../../docs/arc42/08-cross-cutting-concepts.md#business-rules) say.

Delivery gains one query. It returns waiting, sent or failed for the newest message of each pair of reference and member. The list of invitations, the list of asked members and the page of a member in a project read it. The retention reads it to find a project that has nothing left but messages. An index on reference, member and identifier serves it and replaces the index `messages_reference`, whose columns it starts with, because the list of invitations asks for every invitation of a gathering. The move of Delivery measured about 12 instead of 0.1 milliseconds for 100 invitations and 7,800 messages without an index. Delivery still does not read a reference.

A list keeps the order in which Roster answers. The old SQL sorts in PostgreSQL, most lists by the lowered last name and then the first name, and the list of attendees by status and then by the lowered first name and last name. Participation names the order when it asks. It groups the attendees by status itself and keeps the order of Roster inside each group. Sorting again in Rust was rejected, because the two orders differ for some letters.

The reference of a message stays `invitation/<id>` and `project/<id>`. The outbound adapter of Participation builds it.

The record is not needed. [How contexts connect](../../../../docs/arc42/08-cross-cutting-concepts.md#how-contexts-connect) and the black boxes of the suppliers hold the subject.

### 4. Locks on rows of Planning

A writer of a line-up locks the row of its project in Planning, and it locks the gatherings of its projects that have not ended. That is the behavior of today, and it stays. Participation takes these locks through its port, and Planning offers one use case for each.

|Use case of Planning|Lock|Who calls it today|
|-|-|-|
|Hold a project for a change|`FOR UPDATE` on one project|Every change of a line-up, of an asked member and of a link, an answer through a link to a project|
|Hold several projects for a change|`FOR UPDATE` in ascending order|The return of a member, for the projects whose line-up holds the member. The retention, for the projects whose last gathering ended.|
|Hold the projects of a gathering against a change|`FOR SHARE` in ascending order|Taking members off a gathering and back|
|Hold a gathering for a change|`FOR UPDATE` on one gathering|The action to invite|
|Hold the gatherings of projects that have not ended|`FOR UPDATE` in ascending order, cancelled ones included|Every writer of a line-up|

This decides the three open points. The line-up has no lock of its own. Its place in the order of locks is the place of its project. A join of Planning and the retention of Participation both lock the project. The retention holds it through the port for gatherings and projects, checks the period again under the lock and then deletes.

One use case holds no project. The reaction to a member about to be deleted removes the rows of that member from line-ups and links without a lock on a project, as today. It is safe, because the deletion took the lock of a change on the member first and every writer that references the member waits for it.

A lock of its own for the line-up was rejected. It adds a second lock for the same subject, and the join of Planning could not take it without a dependency from Planning to Participation.

A use case that takes a lock for another context exists already. Access asks Roster for a member with a share lock.

A use case that mails many members reads their addresses again once it holds them. The wait for the lock on one member could otherwise be long enough for another one to get a new address. The short moment that the non-goals name stays.

A stored answer is written only when it is another one, which its instant tells. The retention clears a comment without a lock on the invitation, and a revocation at the same moment would otherwise write the comment back.

The order of locks does not change. The use cases of Participation take the locks in the order that [concurrency](../../../../docs/arc42/08-cross-cutting-concepts.md#concurrency) names, and the tests with `until_requests_wait` that hold this order today stay.

Every use case that locks invitations and then writes a reference to their members first takes the key-share lock on these members, as a join does today. An aggregate is locked when it is loaded, which is earlier than the statements of today that decide in SQL. Without the lock on the member the use case could hold an invitation while it waits for the deletion of its member, and the deletion would wait for that invitation. The lock on a member after the lock on a gathering is safe, because the deletion of a member takes no lock on a project or a gathering.

The record is not needed. The section on concurrency and the section on retention hold the subject and lose their open points.

### 5. Use cases, the proof and the links

Each of the 30 routes calls one use case. A command and a query are separate use cases.

A use case takes its ports in three groups, which are the store with the repositories and queries, the suppliers with the ports of decision 3 and the port for mails, and the instance with clock and secrets. Each group is a trait that holds for every type that implements its ports. One argument per port was rejected, because most use cases need seven ports or more. The price is that the signature of a use case no longer names each port it uses.

A query reads line-ups through the repository and turns them into its read model. The rules about a link, about who is asked and about who gets a reminder belong to the aggregate, and loading a line-up takes no lock, because its lock is the lock on the project. A second model of the line-up for reading was rejected, because it repeats these rules.

A query that asks more than one port runs in a snapshot. Seven reads set a read-only transaction with repeatable read today. Other reads are consistent only because they are one statement across the views, such as the list of invitations. After the move each of them asks Participation, Roster, Planning or Delivery in separate statements, and a member deleted in between would leave an invitation without a name. The port for transactions knows only how to begin and to commit, so `participation-adapters` gets a second adapter for it that begins a read-only transaction with repeatable read. The wiring gives it to every such query. An adapter test proves the snapshot, because a test without a service cannot.

`participation-application` defines its own proof of an organizer. `participation-adapters` defines the trait for the check with its extractor, and the binary implements it with the check of Access. `dev/structure.py` covers the new proof. The extractor `access::Organizer` in the binary then has no user and goes.

The routes behind a link to a gathering and behind a link to a project take no proof. Their use case takes the secret and resolves it through the repository, as [personal links](../../../../docs/arc42/08-cross-cutting-concepts.md#personal-links) say. The inbound adapter only reads the header. An old link of a gathering that follows a link to a project resolves in the same use case.

The secret resolves in the use case, so a request with an unknown link and a body that is no valid JSON is refused for its body. Before the move the link was resolved first and answered with status 404. Neither answer tells whether a link exists, and the client never sends such a body.

The adapters of Participation describe a gathering, a project and a section of their answers in types of their own, because an adapter crate cannot use the types of another one. The OpenAPI document holds one schema per name, so a test in the binary compares the schemas that two contexts name alike.

Ports for the clock and for secrets follow Access. The clock answers with the day and the wall-clock time of the instance. The port for secrets creates a secret with its hash and hashes a given one.

The lists of gatherings and projects with their counts are queries of Participation, as the [building block view](../../../../docs/arc42/05-building-block-view.md#relations-between-contexts) says. So are the counts of one gathering, the overview and the join check.

The record is not needed. [Authentication and authorization](../../../../docs/arc42/08-cross-cutting-concepts.md#authentication-and-authorization) holds the proof.

### 6. Mail, the calendar file and the CSV file

The application decides who gets which mail and with which link. It names the mail through a port in its own words, such as the invitation, the reminder, the cancellation and the three mails of a project. It hands over the facts, which are the member, the gathering or gatherings, the link and the deadline.

An outbound adapter in `participation-adapters` implements the port. It composes subject, preheader, text and HTML with the building blocks of Delivery, attaches the calendar file, builds the reference and queues the message. It gets the texts and the spelled dates through a trait that the binary implements with the catalogs, as the adapter for the sign-in mail of Access does. It gets the public address, the legal links and the name of the ensemble as values.

The calendar file and the CSV file of the overview are representations. Their code moves into `participation-adapters` and works on the read models of Participation. `calendar.rs` reads the type `Gathering` of the adapters of Planning today. After the move it reads the gathering that the port of Participation returns.

The tests of the texts of the mails stay in the binary, because they read the real catalogs.

Composing a mail in the application was rejected, because HTML and texts of a catalog are presentation.

The record is not needed. [Mail delivery](../../../../docs/arc42/08-cross-cutting-concepts.md#mail-delivery) and [calendar file](../../../../docs/arc42/08-cross-cutting-concepts.md#calendar-file) hold the subject.

### 7. Events

`participation-adapters` implements the port for the events of Planning and the port for the events of Roster. Each adapter calls a use case of Participation with the connection of the caller. Such a use case has only the entry that takes a connection.

|Event|Use case of Participation|
|-|-|
|Gathering cancelled|Queue the cancellation mails|
|Gathering about to be deleted|Queue the cancellation mails, then lock and delete the invitations and delete the declines, the named gatherings and the old links of the gathering. Release the cancellation mails of an earlier cancellation and remove the other messages last|
|Projects of a gathering changed|Run the join that the confirmation stands for, refuse a stale confirmation and place the line-ups|
|Project about to be deleted|Delete the line-up, the asked members and the links and remove their messages|
|Member about to be deleted|Delete every row of the member|
|Member became active again|Place the member at the gatherings of the line-ups|

Every reaction and the retention touch messages last, after the rows of Participation. The deletion of a member deletes its rows in Participation before Delivery removes its messages, so the other order could block both. The mails of a cancellation are the exception, because they are queued before any invitation is locked. Their recipients are held against deletion first, so a mail never names a member who is gone.

A confirmed join reads twice who is active, once before the domain decides and once after the writes. A member who is deactivated while the join waits for a row then makes the confirmation stale, as before the move. One read was rejected, because an inactive member would then come to a new gathering.

The only refusal is the stale confirmation of a join. Every other failure is a technical error.

The binary still gives each port every adapter. `server/src/roster.rs` calls Access, then Participation and then Delivery for the events of Roster, and `server/src/planning.rs` hands the events of Planning to Participation. This is wiring, so it loses `#[deprecated]`. Participation stands before Delivery, because a message of the outbox comes last in the order of locks. Delivery removes every message of the member itself.

The record is not needed. The table of notifications in the building block view holds the events.

### 8. Retention

`participation-application` gets one use case that deletes what has expired among the data of Participation. It takes the two periods as values. It holds the projects whose last gathering ended before the second period, checks again under the lock, deletes the invitations of ended gatherings, the line-ups, the asked members with what hangs on a link, the declines, the named gatherings and the old links, clears the comments and removes the messages by reference. The comments come after the invitations, because the deletion of a member locks its invitations before their responses.

The declines, the named gatherings and the old links of an ended gathering also go in a project that has not ended. This needs no lock on that project, as today. A change of its line-up at the same moment may keep one of them, and the next run deletes it.

The timer in the binary calls this use case and then the use case of Access, once per hour as today. `responses::expire` goes.

The record is not needed. [Retention of personal data](../../../../docs/arc42/08-cross-cutting-concepts.md#retention-of-personal-data) holds the subject.

### 9. Schema and views

Step 2 adds a migration that creates the schema `participation` and moves the seven tables into it. The foreign keys into `roster.members`, `planning.gatherings` and `planning.projects` stay without a cascade. The cascades inside the context stay, from a response to its invitation and from the three tables of a link to the link.

The same migration creates one view per moved table in the old schema, under the old name. Only tests read and write through them. The integration tests of the binary hold raw SQL on these names in about 13,000 lines, and a rename in the same pull request as the move of the code would hide the move in the diff. `dev/structure.py` lists the seven views with their owner, so production code cannot write through them.

Step 3 adds a migration that drops all twelve views and the two indexes on `delivery.messages` that serve only the view `mail_outbox`. The tests then name the tables with their schema. This pull request changes names and no logic.

The view `mail_outbox` split the reference of a message into the identifiers of an invitation and of a project. A test that needs one of them reads it from the reference in its own statement, so what it compares stays the same.

The seeds of the migration tests write into tables of an older version, which lie in the old schema. They name the schema `public`, so a search for a table without its schema finds nothing. The test that compares the columns of each view with its table migrates to the last version that has the views, because no test is removed. The test of the move of Delivery reads the old columns from the reference and carries a new name, because its old name spoke of the view.

Moving the tables in step 3 was rejected. The adapters of step 2 would then name tables without a schema, and step 3 would change every statement again.

The project is not stable, so the migrations aim at a correct result and not at a short lock.

The record is not needed. [Ownership of tables](../../../../docs/arc42/08-cross-cutting-concepts.md#ownership-of-tables) holds the subject.

### 10. Wiring and the end of the transitional structures

A new `server/src/participation.rs` implements the wiring trait of `participation-adapters` for the state of the binary. It gives the context its transactions, clock, secrets, texts, the adapters for the three suppliers, the public address, the legal links, the name of the ensemble and the two periods.

The adapters for the events need the suppliers with the public address, the legal links and the name of the ensemble, also where the binary has no state for HTTP, such as in the command that grants the organizer role. One value holds these settings with the time zone, and the binary passes it instead of a day. An event of Planning keeps the day of the use case that raises it.

A test that holds a lock in an open transaction lends its connection to the use case through an adapter for transactions of its own, so the tests for concurrency run the code of production.

|Structure|Step|What happens|
|-|-|-|
|Receivers of the events of Planning and Roster in the old code|2|The adapters of Participation take over. The fan-out in the binary stays as wiring.|
|Bridge from the old code to Delivery|2|Goes. The outbound adapter calls the use cases.|
|Extractor for the check of a session|2|Goes with its last route.|
|Views `members`, `gatherings`, `projects`, `gathering_projects`, `mail_outbox`|3|Go, with the two indexes of the last one.|
|Views of the seven tables of Participation|3|Go.|
|Copy of the check for control characters in `web`|3|Goes. The names of the first organizer are names of a member, so the configuration checks them with the rule of the domain of Roster. `roster-application` passes the rule on, as it does with the types of its domain, so the binary needs no dependency on a domain crate. The type for a name of a person was rejected, because it also limits the length, and the configuration would then refuse a name with a message about control characters.|

The old modules keep their integration tests in the binary, against the new routes, as the moved contexts do. Their unit tests move with the rule they test. A helper of a test that calls a function of the old production code calls the route or the use case instead.

Step 3 also removes what exists only for the migration outside the code. These are the state of the migration and the transitional structures in section 11, the sentences in sections 5, 6, 8 and 10 that point to them, the two passages of the skill `arc42` that name the table of the migration, the check for writes through a view in `dev/structure.py` and the two rules in `AGENTS.md` about features during the migration and about code that does not follow the target.

`dev/structure.py` reads the state of the migration today and requires the folder of a building block only when its state is not "not started". Without the table every block would count as not started and the check would never fire. Step 3 therefore removes the reading of the table and requires the folder of every black box.

The check for writes through a view was the only one that read the SQL of the binary. Without it the binary could name a table of any context unnoticed, although [ownership of tables](../../../../docs/arc42/08-cross-cutting-concepts.md#ownership-of-tables) says that only the adapters of a context name its schema. The check for schemas therefore covers the binary too, whose production code names none.

The tests of the copy of the check for control characters go with the copy. These are the tests of the copy in `server/web/src/lib.rs` and the test in `server/roster/adapters/src/control_characters.rs` that compares the copy with the rule of the domain. They have no subject once the copy is gone, and the rule of the domain keeps its own tests.

### 11. Duration of the build

Each pull request reports the duration of the job `Build (x86_64-linux)` against the limit of 12 minutes of the scenario "Duration of the build". The last pull request of the move of Delivery took 11 minutes 57 seconds, and this change adds three crates. A duration above the limit is reported and does not stop the work. The mitigation that the risk names, fewer crates per context, is a decision for a change of its own with numbers from this one. Step 3 writes the measured duration into the row of the risk and opens an issue for the mitigation if a pull request passed the limit, so the documentation describes the state of the code.

## Affected sections of the architecture documentation

|Section|Step|What changes|
|-|-|-|
|[5 Building block view](../../../../docs/arc42/05-building-block-view.md)|1|The interfaces of Roster, Planning and Delivery name the new use cases.|
|[11 Risks and technical debt](../../../../docs/arc42/11-risks-and-technical-debt.md)|1|Participation is started.|
|5|2|The black box of Participation names `server/participation/` and no file of the binary. Its open points go. The white box of Participation describes the aggregates as built and loses the word draft. The black boxes of Delivery and of the binary lose the bridge and the extractor, and the binary names `participation.rs`.|
|5|3|The white box of the server no longer points to a state of the migration. The open point of `web` goes, and its responsibility no longer names the check for control characters.|
|[6 Runtime view](../../../../docs/arc42/06-runtime-view.md)|2|The scenario "A member answers an invitation" names the steps as built, if they differ, and no step calls a decided point open.|
|6|3|The first paragraph no longer points to a state of the migration.|
|[8 Cross-cutting concepts](../../../../docs/arc42/08-cross-cutting-concepts.md)|2|Concurrency names the place of the line-up, the locks that Participation holds through its port, the key-share lock on members before every lock on their invitations and the reaction to a deleted member that holds no project. Transactions name the snapshot of a query that asks more than one port. Retention names the lock on the project and loses its open point. Authentication loses the extractor of the old routes.|
|8|3|The first paragraph, validation and testing lose their references to old code and to the transitional structures.|
|[10 Quality requirements](../../../../docs/arc42/10-quality-requirements.md)|3|Scenarios whose check exists after the move name it.|
|[11 Risks and technical debt](../../../../docs/arc42/11-risks-and-technical-debt.md)|2|Participation is done. The rows of the structures that step 2 removes go.|
|11|3|The state of the migration and the transitional structures go. The risks about the target that the code does not follow, about SQL across modules, about the pause of feature work and about the tests that secure the migration go. The risk about locks names the scenario that lists the tests. The risk about the mail during a change of the address names the issue of the change that closes it. The risk about the duration of the build names the measured duration.|
|[12 Glossary](../../../../docs/arc42/12-glossary.md)|2|Only where a term of the code differs from its entry.|

No decision of this change needs a record. Each has a section that holds its subject, and none changes an existing record.

## Risks / Trade-offs

- A rule that lives in SQL today changes its meaning when the domain states it. → The integration tests of today run unchanged against the new routes, and the adapter test of each named query checks the edge cases against the rule of the domain.
- A port call per row makes a list slow. → Each port answers for many entries in one call, and the tasks name the lists that must not call per row.
- The order of locks changes by accident when a lock moves behind a port. → The concurrency tests with `until_requests_wait` stay, and step 2 reads every use case against the order in the section on concurrency.
- Step 1 designs use cases that no adapter has used. → Step 2 may change them, and its review reads the difference.
- A deletion forgets a table. → The foreign keys without a cascade make the deletion fail, and the tests that delete a member, a gathering and a project with a row in each table stay.
- The build passes the limit of 12 minutes. → Decision 11.
- Step 2 passes 100 files and loses the second reviewer. → It then arrives as two pull requests, the schema with the adapters of groups 5 and 6 first and the wiring with the removal after it.
- Step 3 changes many lines of tests. → It changes names only, and no test is removed.

## Migration Plan

The pull requests merge in the order of their steps. Each one leaves a `main` that passes every check. A database of an older release migrates forward through both new migrations. Going back means restoring a backup, as for every release.

## Open Questions

None.
