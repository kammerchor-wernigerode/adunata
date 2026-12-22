# Design

## Context

See [proposal.md](proposal.md) for the motivation. This section holds the state of the code that shapes the approach.

`server/src/gatherings.rs` and `server/src/projects.rs` serve 15 routes. The three tables `gatherings`, `projects` and `gathering_projects` have no foreign key into another context. Seven foreign keys point into them, all with a cascade, from `invitations`, `asked_declines`, `project_mail_gatherings`, `project_link_old_links`, `line_ups`, `project_links` and `mail_outbox`.

The two files mix Planning with Participation in four ways.

- The read model of a gathering carries `invited` and `invitationCount`, and the read model of a project carries `activeLineUpCount`. One SQL constant per file computes them, so every read and every answer of a write joins tables of Participation.
- Changing a gathering runs the join with invited members. It reads invitations and line-ups, writes links, declines and line-ups and places line-ups, all inside `gatherings.rs`. Creating a gathering places line-ups too.
- Cancelling is a route of `invitations.rs`, which calls `gatherings::cancel` and queues the mails. Deleting a gathering calls `invitations::cancel_before_deletion`. Deleting a project is one statement, and the cascades remove line-ups, links and mails.
- `projects.rs` holds the three routes of the line-up and five functions that write `line_ups`.

The old modules of Participation call 11 functions of the two files and name the three tables in about 20 statements of their own, for joins, for the expiry and for row locks.

Roster and Access set the pattern that this change reuses without a new mechanism. A use case has an entry that owns its transaction and an entry that takes a connection. Ports are traits with the connection as a type parameter. The crate `use-case` holds the technical error and the port for transactions. A mock with a journal tests the use cases without a service. The binary wires the adapters, and old code reaches a moved context through functions in a module of the binary. The view `members` serves the joins of the old code.

## Goals / Non-Goals

**Goals:**

- Planning follows the [structure of a context](../../../docs/arc42/08-cross-cutting-concepts.md#structure-of-a-context) and knows no other context.
- Every rule about a gathering or a project has one place in the domain of Planning and a test without a service.
- Each of the two steps passes the checks alone and stays reviewable.

**Non-Goals:**

- Participation and Delivery keep their old modules. Their code changes only where it reaches Planning.
- No rule of the domain changes. The only changes a caller of the API sees are the fields named in the proposal and the answer to a technical error.
- The cut of the aggregates of Participation, the place of the line-up in the order of locks and the home of localization stay open.

## Decisions

### 1. Two steps, the first inside the old code

Step one separates Planning from Participation in `server/src/` and changes the API. Step two moves the then separate code into crates and a schema. Each step is one pull request.

The first step is a preparatory refactoring. It makes the cut visible in the place where the code lives today, with the tests of today around it, so a regression shows before any crate or table moves. The second step then moves code that no longer reaches into Participation, which keeps it mechanical. Each pull request also stays near the size that both review bots read.

One step was rejected. It would change the API, the client, the tables, the locks and the crates in one pull request, and a failure of a test could come from any of them. A cut by aggregate, projects first and gatherings second, was rejected too. The span of a project reads the gatherings, so the first half would name tables that have not moved.

No record. This is the order of work, which no section of the architecture holds.

### 2. Single reads belong to Planning, lists with counts to Participation

Planning serves the commands and the reads that hold only its own data. Participation serves every read that shows its data next to a gathering or a project.

|Route|Owner|Answer|
|-|-|-|
|`POST /api/gatherings`, `GET`, `PUT`, `DELETE /api/gatherings/{id}`|Planning|The gathering without `invited` and `invitationCount`|
|`POST /api/gatherings/{id}/cancellation`|Planning|As today|
|`POST /api/projects`, `GET`, `PUT`, `DELETE /api/projects/{id}`|Planning|The project without `activeLineUpCount`|
|`GET /api/gatherings`|Participation|As today, except that each gathering loses the two fields|
|`GET /api/projects`|Participation|As today|
|`GET /api/projects/{id}/gatherings`|Participation|As today, except that each gathering loses the two fields|
|`GET /api/gatherings/{id}/counts`|Participation|New, the counts of one gathering|
|`POST /api/gatherings/{id}/join-check`|Participation|As today|
|The three routes under `/api/projects/{id}/line-up`|Participation|As today|

A list entry of a project is the project of Planning with `activeLineUpCount` next to its fields, flattened in JSON, so the lists keep their shape and the client keeps its code for them. The gatherings inside the lists lose the two fields like every gathering. No part of the client reads them from a list.

The form of a gathering with its preview is the only reader of `invited` and `invitationCount`. It reads them in two places. Before a save it decides with them whether the step "Check the change" opens and which sentence the preview shows. After a save it puts the number into the notice that the page of a project shows. Both read the counts of the gathering from the new route. The four counts of answers sum to the number of invitations, which the spec of the gathering list already states. After a save that returns to the page of a project the form fetches the counts of the saved gathering once. No other page shows the number. When that read fails, the save still counts and the notice shows only its first sentence. The page that shows the notice reading the counts itself was rejected, because the notice would then appear in two steps under the focus it gets on arrival. The counts have a query key of their own, so every place that invalidates the gathering after a save, a cancellation or a change of invitations invalidates the counts too.

This follows the [relations between contexts](../../../docs/arc42/05-building-block-view.md#relations-between-contexts), which make such a list a query of Participation. Keeping the fields in the answers of Planning was rejected, because Planning would have to ask Participation, which closes a cycle. A layer in the binary that joins both answers was rejected by the concept already.

No record. Section 5 documents it.

### 3. Aggregates and read models of Planning

|Aggregate|Holds|Rules|
|-|-|-|
|Gathering|Title, places, description, first and last day, days of the deadline, cancelled at, the ids of its projects, revision|Validation of each value, no change once ended, no join once cancelled, cancel only while open and not ended|
|Project|Name, description|Validation of each value, unique name ignoring case|

The membership of a gathering in projects belongs to the gathering. The form of a gathering edits it, and the gathering is the root that changes. A project stays a name with a description. Title, places, description, the days and the deadline are value objects that check themselves. A rule that needs the current day takes it as an argument, so the domain reads no clock. Days are values of the library `time`, which the workspace uses already and which does no I/O, so `dev/structure.py` allows it in a domain and in an application. An own type for a day was rejected, because it repeats the arithmetic of the library.

The adapter hands the input of a gathering to the use case as a proposal of plain values, and the aggregate creates the value objects. An unknown gathering answers with status 404 and an ended one with `ended` before any value is refused, a first day in the past is fine when it is the stored one, and one answer names every refused value. Value objects from the adapter cannot give these answers. The input of a project needs no stored data, so its adapter creates the value objects.

The aggregate knows whether it is cancelled and not when. The repository writes the instant of the cancellation and the revision with the clock of the database, as the old code does, because the outbox finds the mails of a cancellation by the instant of its transaction.

The read model of a gathering always carries the revision that the calendar file needs, the names of its projects and the derived values last day to answer, deadline passed, begun and ended. The read model of a project carries its span, the number of its gatherings and whether it is past. The order of projects is a function of the domain, because it is a rule with edge cases. A port for queries returns the read models. A port for the clock gives the current day of the instance.

No record. Section 5 names the aggregates of Planning as two small ones, and this fills that draft.

### 4. Cancelling is a command of Planning

The route of the cancellation moves from `invitations.rs` to Planning with its path and its answers. The gathering decides whether it can be cancelled. Participation queues the mails when the event arrives, as section 5 says.

No record. Section 5 documents it.

### 5. Four domain events, one of them with a note that Planning does not read

Planning defines one port for its events in its application ring.

|Event|Raised|Receiver in the old code does|
|-|-|-|
|Gathering cancelled|After the write|Queues the cancellation mails|
|Gathering about to be deleted, with whether this deletion cancelled it|Before the delete|Queues the mails when this deletion cancelled the gathering or detaches the waiting ones of a gathering cancelled earlier, then deletes invitations, stored declines, records of project mails and old links of the gathering|
|Projects of a gathering changed, with the joined and the left projects and an optional confirmation|After the write of every save, also on create|Runs the join when a project was joined and the save carries a confirmation, refuses a join with invited members without one, then places the line-ups|
|Project about to be deleted|Before the delete|Deletes the line-up, the links with what hangs on them and the mails of the project|

The deletion of a gathering that is open and has not ended cancels it first and stores that, as the old code does. The cancellation mail carries a calendar file that the receiver builds from the stored gathering, and the spec demands `STATUS:CANCELLED` and a higher `SEQUENCE` in it. The event then says that this deletion cancelled the gathering, so the receiver knows which of its two paths applies. This deletion raises no event "gathering cancelled" of its own.

A receiver may refuse an event, and the use case then stores nothing. The join with invited members needs that. Participation refuses with "changed" when the confirmation is missing or no longer fits, and the adapter of Planning answers with the code `changed` at the field `projectIds`, as today.

The receiver places the line-ups on every save, as the old code does, so the event is raised even when no project changed. Nothing acts on a project that the gathering left, so the function of step one takes only the joined projects. A confirmation also stands for the members who come from the line-ups, so the receiver compares it even when nobody is invited any more.

The confirmation is a text that the client got from the check of a join and sends with the save. Planning hands it on unread. The event is the only way from the save of a gathering to Participation, and Planning never looks into the text, so its domain learns nothing about invitations. A use case of Participation that wraps the save of a gathering was rejected. Participation may call Planning, yet every save of a gathering would then be an action of Participation, although the gathering belongs to Planning. A second request that confirms after the save was rejected, because the save and its consequences must commit together.

The events carry identifiers and what changed. A receiver that needs more reads it through the queries of Planning in the same transaction. The row of a gathering or a project about to be deleted is still there.

No record. [How contexts connect](../../../docs/arc42/08-cross-cutting-concepts.md#how-contexts-connect) holds the rules for events and gains one sentence about a value that the raising context hands on unread.

### 6. Locks

A use case that creates or changes a gathering first locks every project that the request names, in ascending order of the identifier and with the lock of a change. A use case that changes a gathering then locks it together with the gatherings of these projects that have not ended, in one statement and in ascending order of the identifier. The request names the projects, so the set is known before any row is read. A use case that cancels or deletes a gathering locks only the gathering, as today. A use case that deletes a project locks the project. A use case that changes a project locks it too before it writes.

A cancellation holds no lock on the projects of its gathering, so the repository stores it with a write of its own that leaves the memberships alone. Writing the memberships again would wait for a deletion of one of the projects and then break the foreign key.

Locking the projects that the gathering has in its row was rejected. The row is read before its lock, so a second save could add a project in between, and the use case would then hold the gathering while it waits for that project, which [concurrency](../../../docs/arc42/08-cross-cutting-concepts.md#concurrency) rules out.

The receiver of a join then takes a key-share lock on the invited members and locks the invitations of the gathering. A deletion of a member holds the member and waits for its invitations, so the receiver asks for the member first. Writing the line-up asks again for the gatherings of the project, which the transaction holds already.

Locking the gathering alone and the others in the receiver was the first plan and was rejected. A save can move a gathering from one project to another, and it names only the project the gathering joins. A change of the line-up of the project it leaves holds that project and an earlier gathering that lies in both, and waits for the gathering that moves. The save would hold the gathering that moves and wait for the earlier one, so both would wait for good. One ascending order over all gatherings rules that out. The tables are all of Planning, so Planning can take these locks without knowing why Participation needs them. The price is that a save waits for an action on another gathering of the named projects, which is short.

Before step one a save without a confirmation took shared locks on the named projects and locked only its own gathering. The lock of a change for every save is simpler, because the kind of lock no longer depends on what the gathering has stored. The price is that two saves of gatherings in the same project wait for each other, which is rare and short.

The old code of Participation keeps its own row locks on gatherings and projects through the views of decision 8.

No record. Section 8 documents the order and gains the lock of a change on the named projects.

### 7. Foreign keys into Planning lose their cascade

The migration of step two recreates the seven foreign keys without a cascade, as [ownership of tables](../../../docs/arc42/08-cross-cutting-concepts.md#ownership-of-tables) says. The receivers of the two deletion events delete their rows. A receiver that forgets a table makes the deletion fail. The cascade from `gathering_projects` to its two tables stays, because all three belong to Planning.

No record. Section 8 documents it.

### 8. Schema `planning` and three views for the old code

The three tables move into the schema `planning`. The old schema gets the views `gatherings`, `projects` and `gathering_projects`, each over the table of the same name with every column. The old code of Participation reads them in its joins and takes row locks through them, which PostgreSQL applies to the rows of the table. No production code writes through them. A view knows no primary key, so a query that groups by the identifier of a project names the other columns it reads. The tests of the old modules keep seeding rows through them, which a simple view accepts. `dev/structure.py` extends its check for writes through the view `members` to these names.

Rewriting the about 20 statements of the old code to calls of Planning was rejected for this change. Each of them is a query of Participation that the move of Participation rewrites against its own port, so the work would be done twice. The old code naming `planning.gatherings` directly was rejected, because only the adapters of Planning name that schema and the check for schemas would need an exception.

No record. The [transitional structures](../../../docs/arc42/11-risks-and-technical-debt.md#transitional-structures) list the views.

### 9. How the binary wires Planning

- `planning-application` defines the proof of an organizer in its own words. `planning-adapters` defines the trait for the check and the extractor, and the binary issues the proof from the check of Access, as [authentication and authorization](../../../docs/arc42/08-cross-cutting-concepts.md#authentication-and-authorization) says. `dev/structure.py` limits who may issue the proof of Roster today. Its message names Roster for every proof, so it learns to name the context that owns the proof.
- `planning-adapters` defines one trait for what its routes need, which is the transactions, the receivers of events and the clock. The binary fixes the day once per request and gives it to the clock and to the receivers, so both judge a gathering by the same day. The binary implements it for its state in a new module `server/src/planning.rs`.
- The same module holds the adapter that hands the events of Planning to the old code. It is marked `#[deprecated]` and named in the transitional structures.
- The same module holds the functions through which the old code reads a gathering or a project. They call the entries of the queries of Planning that take a connection and turn a technical error back into the error of the database library, like the functions for Roster. They return the gathering and the project as the API shows them, with plain integers, so the old code keeps its types. The two row locks that the old code takes on a project and on its gatherings move to `line_ups.rs`.
- The receivers of Roster events in the binary lose nothing. None of them calls Planning.

No record. Sections 5 and 8 document the wiring of a context.

### 10. Where the code of Participation lives until it moves

Step one gives the half of Participation homes in the old code, so that `gatherings.rs` and `projects.rs` can go in step two.

|New module in `server/src/`|Holds|
|-|-|
|`line_ups.rs`|The three routes of the line-up and the functions that write `line_ups`, from `projects.rs`|
|`joins.rs`|The join with invited members, its check with the route and the confirmation, from `gatherings.rs`|
|`gathering_lists.rs`|The lists with counts, the counts of one gathering and the list of projects with the size of the line-up|

In step one `gatherings.rs` and `projects.rs` call these modules at the four points that become events in step two. The deletion of a project deletes the line-up, the links and the mails through `project_links::delete_of_projects`, which the retention already uses, so the receiver of step two exists and the cascade finds nothing left. The deletion of a gathering still relies on the cascades for the rows of invitations, declines, records of project mails and old links. In step two the two files lose their production code. The integration tests of Planning stay in the binary, in a module per subject, as the tests of Roster and Access did. These modules keep the names `gatherings.rs` and `projects.rs` and hold nothing but tests.

No record. Section 5 names the files of Participation, and section 11 the transitional structures.

### 11. Technical errors and log entries

The routes of Planning name their use case in the answer and hand a technical error to the layer of the binary, like the routes of Roster and Access. An error inside a receiver reaches the layer through the port for events. The old code there reads Planning and Roster through functions that return an error of the database library, so that error keeps the original one inside, and the layer logs its code and never its message. The routes that stay with Participation keep their plain status 500 until Participation moves. A request without a session writes no log entry, as for Roster. The extractor answers with status 401 before the route names its use case, and a log entry for it would be a new mechanism for every context.

No record. Section 8 documents it.

### 12. Identifiers in the kernel

The shared kernel gains the identifiers of gathering and project, as section 5 plans. Planning uses them throughout. The old code keeps its plain integers and converts where it calls Planning.

No record. Section 5 documents the kernel.

## Affected sections of the architecture documentation

|Section|Change|
|-|-|
|[5 Building block view](../../../docs/arc42/05-building-block-view.md)|Planning gets its place `server/planning/` and loses its open points. The table of notifications names the four events as decision 5 fixes them. Participation names its files of today. The kernel holds three identifiers. The binary names `planning.rs`. The reasons why Planning has no level 3 name the membership as part of the gathering.|
|[8 Cross-cutting concepts](../../../docs/arc42/08-cross-cutting-concepts.md)|Concurrency says that a save of a gathering takes the lock of a change on the projects that the request names, in place of the shared lock on the projects of the gathering, and that a change locks the gatherings of these projects with its own in one ascending order. How contexts connect gains the value that a raising context hands on unread.|
|[10 Quality requirements](../../../docs/arc42/10-quality-requirements.md)|The number of crates in the scenario "Duration of the build" stays the target. No change unless the measured duration breaks the limit.|
|[11 Risks and technical debt](../../../docs/arc42/11-risks-and-technical-debt.md)|Planning is "done". The kernel is "done". The transitional structures gain the three views and the receivers of the events of Planning, and the row of the extractor loses the routes of Planning. The row of the receivers says that the receiver of a deleted project also deletes rows of the outbox, which belongs to Delivery.|

The [runtime view](../../../docs/arc42/06-runtime-view.md) keeps its three scenarios. They show the pattern with Roster and Access, and Planning adds no new flow.

No decision of this change needs a record, so the change drafts none.

## Risks / Trade-offs

- [A cascade that the receivers do not replace] → The foreign key refuses the deletion. Integration tests delete a gathering and a project that have a row in each of the seven tables.
- [A lock through a view behaves differently from a lock on the table] → The integration tests that wait for a lock, such as the deletion that waits for the lock of the gathering, run unchanged against the views. Step two fails early if one of them changes its result.
- [The locks of a save add a deadlock with the old code] → A save takes projects first and then all gatherings in one ascending order. The concurrency tests of line-up, join and deletion of a member stay and run in both steps. Step one adds tests for two saves into one project, for a cancellation during a join and for a gathering that moves between projects while the line-up it leaves changes.
- [The flattened list entry of a project changes the generated client types] → The OpenAPI document is compared with `client/openapi.json` in a test, and the build of the client fails on a type that no longer fits.
- [Three more crates lengthen the build] → Step two reports the duration. Above 12 minutes the scenario "Duration of the build" decides, not this change.
- [Step one writes code in the old structure] → It moves functions between old modules and adds one small read. Step two keeps that code where it is, so nothing is built twice.

## Migration Plan

Step one needs no migration. Step two adds one migration that creates the schema, moves the three tables, creates the three views and recreates the seven foreign keys. Adunata gives no guarantee for its schema yet, so there is no way back besides a backup. A client of step one works only with a server of step one or later, which a release ships together.
