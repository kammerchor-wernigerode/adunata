# Cross-cutting concepts

## Structure of a context

Every context has the same four rings. This concept is the one place that describes them, and the [white box of the server](05-building-block-view.md#white-box-server) links here. Source code dependencies point inward. The diagram shows the rings that Adunata writes, and the arrows mean "depends on".

```mermaid
flowchart TD
    Binary --> Adapters
    subgraph Context
        Adapters --> Application
        Application --> Domain
    end
```

|Ring|Content|Knows|
|-|-|-|
|Domain|Aggregates with their entities and value objects, domain services and domain events|nothing|
|Application|One use case per action and the secondary ports as traits|the domain|
|Adapters|Inbound adapters call use cases. Outbound adapters implement secondary ports.|application and domain|
|Frameworks|The web framework, the database library and the mail library|not applicable|

The ring of frameworks is not part of the diagram. Libraries sit outside the code of Adunata, and only adapters, the building block web and the binary use them. The domain and the application know no database, no HTTP and no mail. The one library they may use is the one for calendar days. It does no I/O, and the rules about days need its arithmetic. An own type for a day was rejected, because it repeats that arithmetic.

The technical building block [web](05-building-block-view.md#web) holds what the inbound adapters of every context share, such as the field error and its answer. It knows no context, and only adapter crates and the binary use it. A type near HTTP in the shared kernel was rejected, because every domain would then see it. A copy per context was rejected too, because the OpenAPI document would then describe the same field error once per context.

The technical building block [use case](05-building-block-view.md#use-case) holds what the application rings of every context share, which is the opaque technical error and the port for transactions. A domain needs neither, so no domain crate uses it. The one place in the binary that handles a technical error then reads one type, and an adapter that calls a use case of another context hands the error on unchanged. A copy per context was rejected, because every adapter between two contexts would then translate an error that means the same on both sides. The shared kernel was rejected as its place, because every domain sees the kernel.

A primary port is a function of a use case, which an inbound adapter such as an HTTP route or a timer calls. A secondary port is a trait in the application ring. An outbound adapter implements it in production and a mock implements it in a test. Each aggregate has one repository as a secondary port, see [persistence and migrations](#persistence-and-migrations).

Commands and queries are separate use cases. Both use the same database, so there are no tables only for reading and no event sourcing. A query returns a read model and never an aggregate.

The binary is the outermost building block. It reads the [configuration](#configuration) and gives each port its adapter.

Each ring that Adunata writes is a crate of its own, and the shared kernel is a crate too. Cargo refuses a cycle between crates, and a domain crate that lists no infrastructure library cannot import one. Cargo accepts a forbidden dependency without a cycle, so a check of the build compares the dependencies between the crates with the allowed ones. A check of the build keeps every library but the one for calendar days out of the crates of the domain and of the application and every library out of the shared kernel and the building block use case, see [testing](#testing). The scenarios for [maintainability](10-quality-requirements.md#maintainability) name what the build checks.

The structures of the domain live longer than the frameworks around them. A major version of the web framework or of the database library then changes only adapters. The domain also needs high test coverage without a service, which ports let use cases reach with mocks. The price is more files per action and one port per aggregate, which more indirection and more abstraction make harder to read. The structure accepts it for changeability and testability.

Three alternatives were rejected. Plain layers let domain logic leak into application and presentation and let details of persistence enter the domain. Separate services per context add work for every operator, see [ADR 0028](../decisions/0028-one-process-and-one-database-for-all-contexts.md). A store without a trait keeps rules testable without I/O, yet every test of a use case then needs PostgreSQL.

### How contexts connect

The [context map](05-building-block-view.md#white-box-server) fixes the direction in which contexts depend on each other. These rules hold for every connection.

- The domain and the application of a context never know another context. Only an adapter crosses the border, and only in the direction of the context map.
- The context that needs something defines a port for it in its own words. Its adapter implements the port, calls a use case of the supplier and translates the answer into its own model.
- Participation stores only the identifier of a member and asks [Roster](05-building-block-view.md#roster) for names and sections through its port. The port answers for many members in one call. An own copy of the names that events keep current was rejected. Data protection ranks above maintainability, and personal data in one place can be deleted reliably. A message of [Delivery](05-building-block-view.md#delivery) is the exception. It holds the name and the address of its recipient, and an event of Roster corrects them. This copy ends with the delivery, while a copy in Participation would live as long as the invitation.
- The shared kernel holds only the identifiers of member, gathering and project. An identifier means the same in every context. An identifier type per context with a translation in every adapter was rejected, because it adds code without a benefit.
- A domain event takes effect at once, in the transaction of the use case that raised it. A receiver can refuse, and then the whole action fails. The rule for the last organizer needs the refusal. A later delivery through a queue was rejected, see [ADR 0028](../decisions/0028-one-process-and-one-database-for-all-contexts.md). The building block view shows each event as an arrow of notification.
- The context that raises a domain event defines a port for it in its application ring and names no receiver. An adapter of each notified context implements the port and calls a use case of its own context. The binary gives the port every such adapter. A refusal travels back through the port as an error of the domain. An event may carry a value that the raising context received from outside and hands on unread, such as the confirmation of a join, so it learns nothing about the receiver.
- A list that shows data of two contexts is a query of the context that may use the other one. Its port answers for many entries in one call. A layer in the binary that joins the read models of two contexts was rejected, because it puts knowledge of two models outside every context.

## Ownership of tables

Each context has its own schema in PostgreSQL, and only its adapters name that schema. Another context holds only identifiers of the data and reads it through a port, see [how contexts connect](#how-contexts-connect). A check of the build lets each adapter crate name only the schema of its context and the binary the schema of no context. The binary owns the schema `configuration`, because its content belongs to no context. It holds the settings that change while Adunata runs, see [configuration](#configuration), and the oldest schema version that still runs on the database, see [persistence and migrations](#persistence-and-migrations).

A foreign key from a table of one context into a table of another stays, without a cascade. The database then refuses to delete a row that another context still names. The owner of the row raises a domain event before it deletes the row, and each receiver deletes its own rows in the same transaction. A receiver that forgets a table makes the deletion fail instead of leaving personal data behind, which fits the rank of reliability above maintainability. The price is that the migration of one context names the schema of another. No constraint across schemas was rejected, because it gives up a protection that costs nothing at runtime in one database. A cascade was rejected, because it deletes rows of a context without its code.

From the first stable release on, a new table is the exception for one minor release. The older release does not know the table, so its rows would stop it from deleting a member. The foreign key therefore has a cascade until a [contract migration](#persistence-and-migrations) replaces it. A new foreign key in an existing table becomes empty instead, because a cascade would delete rows that the older release knows. The tests of the code also run without the temporary cascade, so a receiver that forgets the table still shows up. A key gets no cascade if the newer release refuses the deletion because of these rows, because the refusal is right in the older release too. This does not hold for a target that expires, because one refused row would stop the deletion of all expired data of its context. A table that the release no longer uses gets a cascade until it is removed, because no code deletes its rows any more. A release that brings the table and deletes its rows before another one writes to it was rejected, because each such feature would wait for one more minor release. No exception was rejected too, because a person who asks for the deletion of their data would have to wait for the newer release.

The reference that a message of Delivery carries is the exception. The sender chooses its text and Delivery does not read it, so the database cannot check it. A sender that deletes its data removes its messages by a call, and a test per deletion checks that they are gone. A column per kind of sender was rejected, because Delivery would then name the aggregates of its senders.

One schema with a prefix per table was rejected, because it is harder to check. The ownership of a table follows the context that owns its subject, so the structure of a table changes only in its owner. The schemas live in one database, see [ADR 0028](../decisions/0028-one-process-and-one-database-for-all-contexts.md).

## Transactions

One use case is one transaction. It includes every domain event that the use case raises, also when the action changes data of several contexts. An action therefore completes in full or not at all, and a technical error in the middle changes nothing.

A transaction per context with a later exchange of events was rejected. [ADR 0028](../decisions/0028-one-process-and-one-database-for-all-contexts.md) holds the reasons and the price.

The application ring names the transaction without knowing the database. A secondary port for transactions, which the building block [use case](05-building-block-view.md#use-case) holds for every context, declares two types that the application never looks into, the transaction and the connection it lends. It begins a transaction and commits it. Every other port takes the connection as an argument, which covers the repositories, the port for domain events and the ports that ask another context. An outbound adapter binds both types to the database library. An adapter of a notified context receives the same connection through the port for events, so its changes belong to the transaction of the use case.

Each use case has two entries. The first begins the transaction, hands its connection to the second and commits once the second succeeds. A refusal or a technical error drops the transaction, which rolls it back. The second entry takes a connection that the caller holds and neither begins nor commits. Code that holds a transaction of its own calls it, such as an adapter that reacts to a domain event. Its changes then commit or roll back with the transaction of the caller. A use case offers only the entries that a caller needs, so a reaction to a domain event has only the second. Each port is a trait whose functions return a future that may move between threads, as the web framework requires. Neither a lifetime parameter on a type of the application nor dynamic dispatch is needed.

A query that asks more than one port reads from one snapshot, a read-only transaction with repeatable read. A member who is deleted between two of its reads then never leaves an invitation without a name in the answer. The port for transactions stays the same. An adapter of [Participation](05-building-block-view.md#participation) begins such a transaction, and the wiring gives it to every query that needs it. One statement over the tables of several contexts was rejected, because it breaks the [ownership of tables](#ownership-of-tables).

A repository that holds a pool and opens a transaction per call was rejected, because one use case then spans several transactions. A transaction in task-local storage was rejected too. It hides from the signature which ports take part.

## Business rules

A rule lives in the domain as a function of an aggregate or of a domain service. A change of a rule then lies in one building block of the domain and changes no adapter. There is no rule engine.

A rule about a set, such as the gatherings that take responses, is stated once in the domain. The repository offers a named query for it, and the adapter for PostgreSQL writes the query in SQL. A test of the adapter checks the edge cases against the rule of the domain, so the two cannot drift apart. Loading everything and filtering in the domain was rejected, because it moves the whole table into memory for each action.

## Concurrency

A repository loads an aggregate for a change and locks it. Two people who change the same data at the same time then get the result of one of the two orders, and no change is lost.

The repositories define one order of locks for all aggregates, and every use case follows it. A use case locks a member first, then the organizer roles, then the project, then its gatherings in ascending order of their identifier and then invitations. It locks several members or several projects in ascending order of their identifier. Locks across several contexts could otherwise block each other. A use case that creates or changes a gathering first takes the lock of a change on every project that the request names, so it never holds the gathering while it waits for a project. A change then locks the gathering together with the gatherings of these projects that have not ended, in one ascending order. A writer of a line-up locks the gatherings of its projects that have not ended, cancelled ones included. Two writers whose projects share a cancelled gathering then see the rows of the line-up that the other one left. Locking its own gathering before the others was rejected. A gathering that moves from one project to another could then block a change of the line-up it leaves, which already holds an earlier gathering of both projects. The deletion of a gathering queues its cancellation mails first and then locks the invitations of the gathering in ascending order of their identifier, so it never holds an invitation while a mail waits for a member. A message of the outbox comes last, after the invitations. A command that touches several messages locks them in ascending order of their identifier and then takes no lock of another kind. It waits for a delivery in flight of one of its messages, so a save of a member with a new address may wait until the mail server answers or the time limit for a delivery ends. Skipping that message was rejected, because its next attempt would go to the old address. Roster therefore raises the event about a new name or address after the event about a member who became active again, whose receiver locks projects, gatherings and invitations.

A line-up has no lock of its own. Its place in the order is the place of its project. Planning owns the rows of projects and gatherings and offers a use case for each lock that a writer of a line-up needs, and Participation takes these locks through its port. A lock of its own was rejected, because it adds a second lock for the same subject, and a join in Planning could take it only with a dependency on Participation. One reaction holds no project. When a member is about to be deleted, Participation removes the rows of the member from every line-up and link without a lock on a project. That is safe, because the deletion holds the member and every writer that references the member waits for it.

A member stands first, because a use case of Roster loads its aggregate before its event reaches a receiver that locks roles, projects and gatherings. That stays safe because every other context takes only a key-share lock on a member when it writes a reference, which never waits for the lock of a change. The exceptions are the grant of the organizer role, the request for a sign-in link and the sign-in. Access asks Roster for the member with a share lock in each. The request also takes a share lock on the role of the member, so a revocation waits for it and then deletes its link. The grant reads the active state and stores the role in one transaction. It waits for a deactivation of the member, and a deactivation waits for the grant, so no inactive member holds the role. The sign-in locks its member before its link, so it never holds the link while the deletion of the member waits for it. Every use case of Participation that locks invitations and then writes a reference to their members takes a key-share lock on these members first, so it never holds an invitation while it waits for the deletion of its member. It takes this lock after the locks on projects and gatherings. That is safe, because the deletion of a member takes no lock on a project or a gathering. A lock on every organizer role was rejected for the grant, because it can block a deletion that holds the member while the foreign key of the grant waits for that member. The deletion of a member takes the stronger lock and takes it first, so it waits for every writer that references the member and its receivers then see every such row. The scenario "Order of locks" for [reliability](10-quality-requirements.md#reliability) names the check.

A rule about a set, such as the last active organizer, needs a lock on every element of the set, because the lock of one aggregate does not cover another. The repository that offers the named query for the rule takes these locks in ascending order of the identifier and only on rows of its own context. For the last active organizer, Access locks its organizer roles and asks [Roster](05-building-block-view.md#roster) through its port which of these members are active. The event names a member whose change is not stored yet, so Access leaves this member out when it asks.

## Persistence and migrations

PostgreSQL holds all data, see [ADR 0004](../decisions/0004-postgresql-as-database.md). Each aggregate has one repository as a secondary port. It loads and stores whole aggregates through their root and never an inner entity alone. The adapter that implements it holds SQL written by hand and sends it to the server at runtime, so builds need no database.

A query has a port of its own and returns a read model. It never returns an aggregate. The database also holds the rules that must never break, such as the allowed values of a status, as constraints.

The connection to PostgreSQL takes its TLS settings from the database URL, see [ADR 0020](../decisions/0020-tls-to-the-database-configured-in-its-url.md). Only `verify-ca` and `verify-full` check the certificate of the database, against the trust store of the host as for the [mail server](#mail-delivery). The [configuration reference](../operating/configuration.md#settings) describes the modes.

The binary embeds its migrations. The database holds the oldest schema version that still runs on it. This version is the number of a migration. On start, Adunata compares it with the newest migration it knows. If its newest migration is older, the schema no longer supports this release. Adunata then refuses to start without changing anything and exits with a status that the [operating guide](../operating/installation.md#commands) lists. Otherwise it applies the pending migrations before it accepts requests. It ignores applied migrations that it does not know. If one of them is newer than its own newest migration, it logs a warning, because an operator may have started an old release by mistake. It still refuses an applied migration whose content differs from the one it knows. If the database holds no oldest version, the newest applied migration takes its place.

The oldest version is the row of `configuration.schema_compatibility`. Only migrations write it, so it commits or rolls back together with the schema it describes, and a dump of the database holds it. A migration raises the version if an older release would fail on the new schema or lose data, or if a newer release could not read what the older one wrote there. It never lowers the version. Every other migration leaves it alone. From the first stable release on, only a contract migration raises it. A test fails with each new migration until its author has decided. The [contributing guide](../../CONTRIBUTING.md#migrations) lists the cases and says to which number the migration raises the version. The test cannot tell whether the decision is right. A feature that stores values which older releases cannot read uses a new column for them, because the oldest version says nothing about single values. Older releases read the table in databases that newer ones migrated, so its name, its column and their meaning stay as they are.

The version is the number of a migration and not of a release, because a build between two releases has no version of its own. A list of supported releases was rejected, because each release would have to add itself. A column in the table of applied migrations was rejected, because that table belongs to sqlx. A row among the settings was rejected, because an operator could then change it.

From the first stable release on, an operator can return from a stable release to every release of the previous minor version. Three rules make this possible:

- A change that the older release cannot follow takes two migrations. The expand migration adds the new shape and keeps the old one equal to it. The contract migration removes the old shape one minor release later and ends the support of releases without the expand migration. Both come in the same change, so nobody has to remember the second one.
- A contract migration waits in a folder of its own, which no release embeds. Its name holds the minor release from which it runs. The build fails once the version of the project has reached that release, until the migration has moved to the others under the next number. A higher major version counts as the next minor release. A release therefore needs no code for migrations that wait. Migrations run in the order of their numbers in every database.
- All patch releases of a minor version run the same migrations. The process for [releases](../maintenance/releases.md#choose-the-version) refuses a patch release with another one. [Versions](#versions) says what else a patch release keeps.

The tests of the previous minor release run on the newest schema. The tests of the code run on the schema with all waiting migrations. The way back ends after one minor release, because each further one would keep every old shape longer. It covers no value that the older release cannot read in a column it knows. A numbered migration that the server leaves out until its release was rejected, because it would run before later migrations in one database and after them in another. A contract migration that is written one release later was rejected, because a forgotten one leaves both shapes for good. Release branches for patches were rejected, because every fix would need a second change.

An update may skip any number of releases. It then runs the same migrations in the same order as one update per release, but none of the code in between. Two rules keep the data the same:

- A release converts stored data only in a migration. Its code neither rewrites stored values at the start nor relies on an earlier release having rewritten them. A review holds this rule, because no check can tell a conversion from other code.
- A migration that a stable release holds stays in every later release with the same content, so nobody merges or deletes old ones. The process for releases refuses one that does not.

One difference stays. A skipping update applies all pending migrations in one transaction, so a pending constraint check and a `SET` of an earlier migration reach the later ones, as described below. Tests that migrate a seeded database from an old version to the newest one in a single start cover this path. A test that restores the database of each earlier release was rejected, because the seeded tests cover the update at once with data and the update step by step is the weaker case. Allowing an update only from the previous minor release was rejected, because an ensemble that updates once a year would need every release in between.

Only the start migrates. Every other command that uses the database, such as `grant-organizer`, makes the same comparison and only reads for that. It also needs every migration of its own release to be applied. If the check fails, it changes nothing and exits with the same status as a refused start. A command that migrated could change the schema under a running older release that the new schema no longer supports.

Migrations only move forward, and a released migration never changes. All pending migrations of a start share one transaction with their entries in the table of applied migrations. If one fails or the connection breaks off while they run, PostgreSQL takes all of them back and the older release starts again, so an update needs no backup. If the connection breaks off during the commit, Adunata cannot tell whether PostgreSQL applied it. It then reports an open outcome instead of a failed migration, and the next start of the new release applies whatever is missing. Adunata reports a refused commit as a failed migration only if PostgreSQL answers with an error and the session still answers shortly after it, because PostgreSQL goes on with a session only after it has rolled the transaction back. This assumes that no proxy in between answers for a session that is lost. A decision by error codes was rejected, because the same code can come before and after the commit is written. Reading the table of applied migrations over a new connection was rejected too, because the database is often unreachable at that moment and the next start reads it anyway. A commit after each migration was rejected, because a later failure would leave a schema that neither release starts on. After an update that applied migrations, the older release starts again as long as the schema supports it. Otherwise it starts only on a [restored backup](../operating/backup.md#restore) that it wrote.

No migration may leave this transaction, because a single one would break the guarantee for its update. Statements that PostgreSQL refuses inside a transaction are therefore not available to a migration. PostgreSQL also refuses to alter a table while the check of a deferred constraint waits for its changed rows. A migration that changes rows under such a constraint therefore has it checked right after the change, as the [contributing guide](../../CONTRIBUTING.md#migrations) describes. Tests on an empty database do not show this failure, because it needs changed rows. A `SET` in a migration, also one for a constraint, lasts until the commit, so it also applies to the later migrations of the same update. The price is that the locks of all migrations last until the commit. The new release accepts no requests before it, and the older one is stopped during an update.

A lock in the database lets only one instance migrate at a time. sqlx releases this lock before the commit of the shared transaction, so Adunata takes the same lock itself and holds it until after the commit. The lock belongs to the session of PostgreSQL. A connection pooler in transaction or statement mode breaks it, because it hands the next transaction to another session. A second instance that starts meanwhile logs that it waits and then finds nothing left to apply. It learns from `pg_try_advisory_lock` whether the lock is held. This needs the key of the lock, which sqlx keeps private, so Adunata calculates it the same way. sqlx still takes the lock that protects the migrations, so a different key in a later version of sqlx would only cost the log entry. Adunata sets no limit for the wait, because nobody can tell in advance how long the migrations of another instance take. Adunata compares the versions only once it holds the lock, because the history of a running update is invisible until its commit. An older release that waited for a newer one therefore starts or refuses to start as after any downgrade.

The log names what stopped a start or a command, so that an operator looks in the right place. Once Adunata is connected, it calls the database unreachable only if the connection fails. If PostgreSQL answers the check of the schema with an error, such as a missing privilege on a table that the check reads, Adunata reports a failed check. It reports a lock that it could not take, for example after a `lock_timeout` set in PostgreSQL, apart from a failed migration, because no migration ran.

Waiting for a database connection is capped at five seconds, so a lost database shows up quickly in the health status.

## Versions

A version has the form `YEAR.MINOR.PATCH`. The first part is a year. It rises with the first minor release of a year and promises nothing, because Adunata offers no interface to other services and nobody should have to judge when a major version is due. The rest of the system treats a higher first part as one minor step.

A release with the patch version 0 is a minor release. It may need an action from the operator, and its release notes start with what to do. A patch release needs none. It keeps everything that an operator set up, which is the schema, the settings, the options of the NixOS module, the commands, the links in mails and what the image, the archive and the host need. It may add to them. A release checks what it can read from two commits, and a maintainer answers for the rest, as the guide to [releases](../maintenance/releases.md#choose-the-version) lists. Only fixes in a patch release were rejected, because releases come from `main` and one merged feature would block every later patch release. The same settings in both directions were rejected, because an update that brings an optional setting needs no action. Keeping only the schema was rejected, because a patch release could then remove a setting and stop the start of an instance.

A minor release removes or renames a setting, an option of the NixOS module, a command or a link in a mail only if an earlier minor release deprecated it. What is deprecated works as before for at least one minor version, the same steps as an [expand and a contract migration](#persistence-and-migrations). An instance that follows the newest release so hears of a removal before it happens. Removing in any release with a note was rejected, because such an instance would learn of it from a refused start. Never removing was rejected, because every old name would stay for good.

Only the newest release gets fixes, also for vulnerabilities. Fixes for the previous minor version were rejected together with release branches.

## Validation and error handling

Errors fall into three categories.

|Category|Arises in|Handling|
|-|-|-|
|Error of the domain|A rule of the domain|It has a type per rule. The person gets a code and can correct the input.|
|Error of format or syntax|An inbound adapter or a value object|It is refused with a code per field.|
|Technical error|An outbound adapter|The domain does not handle it. The use case ends and the transaction rolls back.|

A value object checks itself when it is created, so a value of the domain is valid by construction. The inbound adapter turns input into value objects. Where a rule compares the input with stored data, such as a first day in the past that stays allowed when it did not change, the adapter hands on the plain input and the aggregate creates the value objects. The person then gets every error in one answer. The client checks the same input before, and the server checks again whatever the client checked. A handler answers a rejected value with status 422 and a list of field errors. Each error names the field and a code, never a text. The client turns the code into a message from the catalog and shows it at the field, so the text of an error lives in the catalog like every other text.

Text fields of the HTTP API refuse control characters with the code `invalid`. Each domain checks its own text by this rule. A field of one line, such as a name or a title, allows none. A field of several lines, such as a description or a comment, allows only line breaks and tabs. The names of the first organizer come from the configuration, which checks them as the section [Configuration](#configuration) says. The name of the ensemble comes from the configuration too and refuses control characters through a rule of its own.

The field error, its answer and the codes live in [web](05-building-block-view.md#web), and an inbound adapter turns an error of the domain into a field error.

One central place in the [binary](05-building-block-view.md#binary) handles every technical error of a request to the API. The route that serves the client logs its own failure and answers without an identifier. An inbound adapter returns a technical error to its caller and never calls the binary. It puts the opaque error of its application and the name of the use case into the extensions of its answer. The binary puts this place around the whole API as a layer that reads them, so no adapter depends on the binary. It writes the log entry and gives the person only a unique identifier, so the person can name the identifier to the operator and sees no detail. It replaces only an answer with status 500. An adapter whose answer must not show the error, such as the request for a sign-in link, hands the error over with the status of every other answer and keeps it. A check of a session that fails for a technical reason reaches the layer from every route. Other failures answer with a status and no field errors. A missing session ends in status 401, a request from another origin in 403 and an unknown or revoked link in 404. The client sends a visitor whose session ended to the sign-in page.

## Logging

Adunata writes one JSON object per line to standard output and leaves collecting and storing logs to the platform, such as the journal or a container runtime.

The domain writes no log. The [binary](05-building-block-view.md#binary) stands around the API and logs each action of a request once, with the name of the use case that the adapter called and its outcome. A use case that an adapter for events or for another context calls inside the action gets no entry of its own. A technical error adds its identifier, see [validation and error handling](#validation-and-error-handling).

Logs carry no personal data and no secrets. In particular they never contain:

- secrets or values of the configuration, which therefore never go to a log as a whole
- invitation links or other links that grant access
- recipients, subjects or bodies of mail
- the text of a mail server's reply, which often repeats the recipient

An event instead names what happened and the identifiers an operator needs to look further, such as the id of an outbox entry. The log holds no request lines. Personal links never reach a request line anyway, because their secret sits in the fragment of the URL, see [personal links](#personal-links).

Local mode on `localhost` is the one exception. It logs sign-in links on purpose, see [authentication and authorization](#authentication-and-authorization).

## Authentication and authorization

Members never sign in. They reach their invitation or their project through a personal link. Organizers sign in with a single-use link by mail, see [ADR 0010](../decisions/0010-sign-in-by-mail-link.md).

[Access](05-building-block-view.md#access) owns sign-in, sessions and the first organizer. A use case for organizers takes a proof of the check. The context that runs the use case defines the type of the proof in its application ring, in its own words, so it depends on no other context. Its inbound adapter defines a trait for the check, and its router accepts only a state that implements the trait. The binary implements it with the check of Access, which loads the session from the cookie with its member and issues the proof. The inbound side answers with status 401 unless the member is active and holds the organizer role. The compiler then proves that the check happened and that the router got a state that runs it. A layer of the binary that puts the proof into the request was rejected, because it needs the state when the routes are built, and the OpenAPI document is built from the same routes without one. One type of proof in the shared kernel was rejected, because it couples every context to a type of authorization. `dev/structure.py` fails when a crate other than the binary or a crate of Access issues the proof. A check only in the inbound adapter was rejected, because a second adapter such as a background job can forget it. The use cases of Access itself take the organizer with which the check of a session answers. Only the application ring of Access can build that value, so it needs no separate proof. A member who loses the role loses the sessions and the unused sign-in links in the same transaction, see [ADR 0030](../decisions/0030-sign-in-link-and-sessions-follow-their-aggregates.md). The client sends a visitor without a session to the sign-in page.

A secret is a value object and is stored only as a hash. Sessions belong to Access.

Two callers have no session. The command of the binary that grants the organizer role and the start that makes sure the first organizer exists both run before anyone can sign in. Access offers a use case of its own for each, which calls the command of Roster that admits a member by mail address without a proof. Only the binary and Access call that command, and `dev/structure.py` fails on any other caller.

Local mode for debug runs weakens these rules on `localhost` only, see [ADR 0023](../decisions/0023-local-mode-on-localhost.md) and the [local mode specification](../../openspec/specs/local-mode/spec.md).

A test of the HTTP adapters calls every operation of the OpenAPI document without a session and expects status 401. Only health, catalogs, the legal links, sign-in and sign-out and the routes behind a link to a gathering or to a project are exempt.

Access limits sign-in requests per mail address and per network address. [ADR 0010](../decisions/0010-sign-in-by-mail-link.md) records both limits. Behind a trusted proxy the network address is the rightmost entry of `X-Forwarded-For` that is no trusted proxy.

## Personal links

Invitation links, links to projects and sign-in links follow one rule, see [ADR 0011](../decisions/0011-personal-links-in-the-url-fragment.md). Each carries a random secret of 256 bits in the fragment, such as `/invitation#3f9a…`. A value object holds it together with its SHA-256 hash. The [binary](05-building-block-view.md#binary) draws the random bits and hands them to a context through its port for secrets. The rows of invitations, links to projects, sign-in links and sessions store only the hash. The mail that carries a link holds the secret while it waits in the outbox, see [mail delivery](#mail-delivery). The client reads the fragment and sends the secret only in the header `Authorization: Bearer <secret>`.

[Participation](05-building-block-view.md#participation) resolves the secret of an invitation in a use case through its repository port, for the routes behind a link to a gathering. The inbound adapter only passes the secret on. An unknown or revoked secret fails with status 404 and reveals no gathering or member. Resending and reminding a gathering both store the hash of a new secret in place of the old one. An invitation that is not notified yet has no secret and no link. Its first mail, which notifying, resending or the action to invite sends, gives it one. A mail of a project that names its gathering, the reminder of a project that names it and an answer through a link to a project also give it one, the hash of a secret that no mail carries, so the invitation counts as notified with an active link until a resend replaces it. A notified invitation whose link an organizer revoked keeps it revoked. The link of a member taken out at a gathering still resolves, so its page says that nothing more is to do there, without a form. Taking the member back clears the hash, so the old link then fails like a replaced one.

Participation resolves the secret of a link to a project in the same way, for the routes behind such a link. A secret of one kind fails with status 404 on the routes of the other, with one exception. When a gathering with invited members joins a project, a member who leaves the gathering and becomes asked in the project loses the invitation, and the old link to the gathering then opens the page of the project. The [projects specification](../../openspec/specs/projects/spec.md) states who leaves and when an old link exists. The old link follows the link to the project. It works only while that link has the hash it had at the join, so a newer mail of the project or a revocation stops it too. It also expires with the invitations of its gathering, see [retention](#retention-of-personal-data). The first mail of a project to a member creates the link, and each later mail of the project replaces it. The link fails alike once it is revoked or replaced, once its member is neither asked nor in the line-up and once the last day of the last gathering of the project has passed. A cancelled gathering counts, and a project without a gathering never lets a link expire. The state an organizer sees on the page of the member in the project and on the page "Edit line-up" follows the same rule. A link reads as working, revoked or expired, and a link that is revoked and past reads as revoked. An organizer revokes it with "Revoke link" on the page of the member in the project, and the member stays asked. "Stop asking" and taking the member out of the line-up end the link and the asked state together, so the old link keeps failing after the member is added again. Revoking, stopping and taking out clear the hash and keep the row, so the declines survive a revoked link. "Invite again" stores a new hash in the same row. The reminder of a project, which "Remind line-up" and "Resend" send to members of the line-up, stores a new hash too, creates the row for a member without a link and leaves the member not asked. So a member whose link was revoked gets a working link with "Invite again" or the next reminder of the project, while the revoked secret stays invalid. The reminder of a gathering keeps a revoked invitation revoked. Deleting the project deletes its links.

## Retention of personal data

Personal data expires by default. Each context that stores personal data with an expiry has a use case that deletes what has expired among its own data. One timer calls all of them once per hour, see [background work](#background-work).

Participation applies two periods that count from the last day of a gathering, which it asks [Planning](05-building-block-view.md#planning) for through a port. After the first period it clears the comments of the gathering's responses. After the second period it deletes the gathering's invitations, and their responses go along. The stored declines of asked members at the gathering follow the same two periods. The record of the gatherings that mails of projects named and the old links of gatherings that joined a project go with the invitations. The gathering itself stays in Planning, so organizers see a past gathering without invitations.

The second period also applies to a project from the last day of its last gathering, cancelled gatherings included. After it Participation deletes the line-up of the project, its asked members and every link to it with the rows that hang on a link. It also asks [Delivery](05-building-block-view.md#delivery) through a port to remove the messages that it queued for the project and for the deleted invitations. It names them by the reference that it gave them, see [mail delivery](#mail-delivery). The project with its name, description and gatherings stays in Planning, and a project without a gathering keeps everything. The use case holds the project through its port to Planning and checks the period again under this lock. A join of a gathering takes the lock of the same project, so a gathering that joins meanwhile keeps the line-up, see [concurrency](#concurrency). The [configuration reference](../operating/configuration.md#settings) names both settings and their defaults, and the [guide to personal data](../operating/personal-data.md) tells operators which data is stored and how long it stays. Access deletes ended sessions and sign-in links that are used or expired, which needs no setting.

An older release that runs on a newer schema does not delete expired data in tables that it does not know. The data stays until the newer release starts again and deletes it. Data that a release no longer uses stays until the next minor release removes it. The code that deletes expired rows cannot outlive their use, because the tests also run on a schema without them. The [guide to personal data](../operating/personal-data.md#after-a-return-to-an-older-release) tells operators so.

Both periods can change while Adunata runs, so the timer reads the settings before each run. If it cannot read them or a stored value that applies is invalid, Participation deletes nothing in that run and the log names the cause. A fallback to the defaults was rejected, because it would delete comments that the setting `never` protects.

Deleting a member or a gathering touches several contexts. The context that owns the subject raises a domain event in its use case, and each receiver deletes its own data about it in the same transaction. A receiver may refuse. Mail loses its content once its delivery ends, see [mail delivery](#mail-delivery).

A CSV file of the overview that an organizer downloads lies outside these periods, because Adunata cannot delete it. The overview says so next to the download link.

## Background work

A background job is an inbound adapter. A timer calls use cases, such as the delivery of the outbox and the deletion of expired data of each context. A job passes through the same use cases as an HTTP route, so the rules of the domain and the transaction hold for it too. A job logs only its failures. Because a job holds no value that proves an organizer, a use case for organizers cannot run from it, see [authentication and authorization](#authentication-and-authorization).

## Time

The days of a gathering are dates. Times of arrival and departure are wall-clock times without an offset, such as `2027-03-14T18:00`. The database, the API, the client and mail carry them unchanged, so every view shows the same time. [ADR 0012](../decisions/0012-wall-clock-times-in-the-instance-time-zone.md) records why.

A port gives use cases the present, so a test replaces the clock and a rule about time runs without I/O. The required setting `ADNT_LOCALIZATION_TIME_ZONE` names the time zone of the instance, and the adapter of the clock holds it as a value. It turns an instant into the date and wall-clock time of the instance. Every comparison with the present goes through the port, such as whether a gathering has begun or whether its deadline for responses has passed. The calendars of the client may use the date of the browser to disable days, but only the server decides whether a day lies in the past. Instants such as the end of a session stay `timestamptz` in the database and pass through the same port before they reach the API or a mail. The binary embeds the time zone database, so hosts and images need no zone files.

## Calendar file

A calendar keeps the entry of a gathering across downloads, so the file must name the same entry every time and say when it is newer. [ADR 0025](../decisions/0025-stable-calendar-uids-for-gatherings.md) defines both. The [responses specification](../../openspec/specs/responses/spec.md) defines who gets the file and what it holds.

## Configuration

An instance takes its configuration from environment variables and from an optional configuration file in TOML, which the operator names with `--config` or `ADNT_CONFIG_FILE`. The file groups the settings in fixed tables by concern, and each variable derives from table and key. A setting in the environment wins over the same setting in the file. Seven settings can also come from the database, see [settings that change while Adunata runs](#settings-that-change-while-adunata-runs). Each secret comes either as a plain value or from a file that a setting names. The file form fits secret handling in NixOS, Docker and systemd alike. One source must not set both forms of a secret.

A development build reads further files, which the [contributing guide](../../CONTRIBUTING.md#settings) describes. A release build never reads them.

The binary reads the environment and the file once at start-up and checks all their settings together. It collects every problem before Adunata touches the database or opens a port, so an operator fixes all mistakes in one round. Each message names the setting and never a secret value. A message about the configuration file names the file and the key but never a value or the content of a line. The binary checks the names and the mail address of the first organizer by the rules of the domain of Roster, because they become a member. The address must also pass the mail parser that delivery uses, because Roster accepts addresses to which delivery cannot send. The domain and the use cases receive typed values, such as the public base URL, and never read the environment or the file themselves. The exceptions are `SSL_CERT_FILE` and `SSL_CERT_DIR`, which the TLS library of mail delivery and of the database connection reads to find the trust store, as every TLS tool on the host does. The binary does not check them. It checks the parameters of the database URL before sqlx parses it, because sqlx logs an unknown parameter with its value. It rejects every variable whose name starts with `PGSSL`, because sqlx would read some of them besides the URL.

A setting that is a switch, such as `mail.confine`, takes a boolean in the file and `true` or `false` in the environment. The settings `mail.confine` and `mail.confine-to` belong to `serve --dev`, see [ADR 0024](../decisions/0024-mail-confinement-behind-serve-dev.md). The binary reads them for every command, and `serve` without `--dev` refuses to start when either is present.

A start that refuses a setting of the environment, the file or a secret file exits before it applies a migration, so the release that ran before starts on the database again. `serve` therefore also sets up its mail client before it migrates. A setting in the database can only be read after the migrations, so a release that accepts fewer values for it repairs the stored value in a migration. A later check together with the deprecation alone was rejected, because an operator who skipped the notes of a whole minor version would keep a migrated database. A warning in the guide alone was rejected, because an instance that updates by itself would still stop on a migrated database.

A variable with the prefix `ADNT_` that Adunata does not read gets a warning without its value in every command and changes nothing. A refused start, as for an unknown key of the file, was rejected, because a return to an earlier patch release would then need the removal of every newer variable. Checking the file alone was rejected, because a renamed retention setting would then change when personal data is deleted without a word in the log.

The settings and their defaults are listed in the [configuration reference](../operating/configuration.md).

### Settings that change while Adunata runs

Organizers and operators change the name of the ensemble, the contact address, both legal links, the default language and both retention periods without a restart. The database holds these values in one table with a row per setting. It ranks below the environment and the file and above the defaults. A value in the environment or the file therefore locks the setting, and neither the page nor the command `adunata config` can change it. A constraint of the table allows only the seven names, so no secret and no setting of the start gets in.

The value is text in the spelling of the environment, so one check serves every source, the page and the command. A typed column per setting was rejected, because it needs a second set of checks. A context of its own for configuration was rejected, because it has no domain and every context would depend on it.

Adunata reads the settings where it uses them. Each request to the API that needs a setting reads them before its handler runs, mail delivery reads them before each pass and the deletion of expired data before each run. So a change applies to everything that begins after it, whichever process stored it. The reads carry numbers, so a slow old read never replaces the result of a newer one. A save through the API reads them once more, and if that fails, the saved values count as the last ones unless a later read has brought newer ones. The price is one small query per request and pass. `LISTEN` and `NOTIFY` was rejected, because it needs a connection of its own, breaks silently behind some connection poolers and needs a second path for a lost connection. Polling on a timer was rejected, because a change would take effect after an unknown delay.

If a read fails, requests and mail delivery go on with the last values. If a stored value that applies is invalid, only its setting keeps the last value and the others apply. The log names the cause without the value. The deletion of expired data is the exception, see [retention of personal data](#retention-of-personal-data). At start-up there are no last values, so an invalid stored value that applies ends the start. An invalid stored value of a locked setting has no effect in any of these cases.

A shorter retention period deletes data within an hour. The API therefore stores one only when the change says that the organizer confirmed it. The server compares with the stored period under a lock that every other write waits for, so a page that shows an old period cannot delete data without the question. The command does not ask, because a script must be able to run it.

## Localization

Every text that people read comes from a Fluent catalog per language in [`server/locales/`](../../server/locales/). The contexts that send mail format it with these catalogs, and the server serves the same files to the client at `/api/catalogs/{language}`, so each text exists once for both. Fluent applies the plural rules of each language.

English is the fallback. When a catalog lacks a text, the English text appears instead of a key. The client loads the English catalog next to the chosen one for this purpose.

The client starts in the language the browser prefers among German and English. A signed-in organizer changes it in the account menu, everyone else in a select in the header. The choice stays on the device. The document language follows the choice, so screen readers pronounce text correctly.

Mail goes out in the language stored for the member who receives it. The default language of the instance applies to the first organizer and to members that `grant-organizer` creates. The client formats dates with the browser's own date formatting. The server spells out date ranges, full dates and weekday names in mail through the catalog, because Fluent in Rust has no date formatting.

## Security headers

One layer around the whole router sets these headers on every response, whether it comes from the API or serves the client. It sets the `Content-Security-Policy` on every response and replaces one a route set. Only the entry page `index.html` hands it a nonce, which the layer adds to the policy:

|Header|Value|Effect|
|-|-|-|
|`Referrer-Policy`|`no-referrer`|Sites that a page links to never learn its address.|
|`Content-Security-Policy`|`default-src 'self'; frame-ancestors 'none'`, on the entry page the policy with a nonce of [ADR 0027](../decisions/0027-nonce-for-style-elements-of-the-client.md)|Pages load scripts, styles, fonts and data from Adunata only and no other site can frame them.|
|`X-Content-Type-Options`|`nosniff`|Browsers trust the declared content type.|

Every API response also carries `Cache-Control: no-store`, so no cache keeps personal data. The client must therefore ship every script and style as a file and set styles only through the DOM, never as an inline element. The one exception is a style element that carries the nonce of the response, which the client hands to the libraries of its overlays. The entry page carries `Cache-Control: no-cache`, so no cache hands its nonce to another visitor. The [service-operation specification](../../openspec/specs/service-operation/spec.md) defines how the entry page answers when the random generator fails.

A middleware on `/api` rejects every request with a method other than `GET` or `HEAD` whose `Origin` header differs from the origin of `ADNT_HTTP_PUBLIC_URL`. A page on another origin can therefore not change data through the browser of a signed-in organizer. A request without `Origin` does not come from a browser page and passes.

## User interface

The client holds no logic of the domain except the doubled check of input, see [validation and error handling](#validation-and-error-handling). It builds on the components and libraries of [ADR 0008](../decisions/0008-client-libraries.md). These rules hold for every page. The capability `user-interface` in the [specifications](../../openspec/specs/) holds the values, such as colors, sizes and spacing, and the specifications of the other capabilities describe what each page shows.

|Rule|Reason|
|-|-|
|Components use only the semantic tokens of `client/src/index.css` and never a fixed color. The brand color enters through the primary token alone, and the selected surface derives from it.|Branding per instance can later set one token.|
|The boundary of a control that is neither disabled nor read-only and the focus indicator reach a contrast of at least 3:1 against their background in both color schemes.|WCAG 2.2 asks for it.|
|The client follows the color scheme of the operating system.|People keep the scheme they chose.|
|Sizes are in `rem`. Mails state their sizes in `px`.|The interface scales with the text size of the browser. Mail clients handle `rem` unreliably.|
|The colors for error, warning and success appear only on an alert, on a sign, on the edge of an invalid field and on a control whose meaning needs it, such as the confirming button of a question before a destructive action.|A color that marks a problem keeps that meaning everywhere.|
|Every page has one of two named widths, one for reading and filling in and one for lists.|Lines of text stay readable, and lists get room for their columns.|
|Layout follows the width of its container and never the width of the screen.|Enlarged text and narrow containers get the layout that fits them.|
|Every layout that follows its container gets the width from the hook `useWidthInRem`. It measures the container before the first paint and again when the container or the root font size changes.|Content does not jump. The capability `user-interface` holds what each layout shows.|
|The header shows the name of the ensemble as it was entered. Without one it shows the name of the product in small letters like the wordmark. The icon of the client belongs to the product and stays the same in every instance.|An instance looks like that of its ensemble, and the product stays recognizable where no ensemble is named.|
|The binary serves the fonts with their licenses.|The Content Security Policy allows no other origin, see [security headers](#security-headers).|
|A state such as a chosen option or a status shows through shape or text and never through color alone.|People who do not see the color still read the state.|
|Every route sets its page title through the main heading. Focus moves there after a route change.|A screen reader announces the new page.|
|A field with an error carries `aria-invalid` and links its message through `aria-describedby`. The hook `useFocusAfterSave` moves the focus after a request of a control that disables its pressed button while the request runs. Forms, the line-up of an asked member, whose button stays disabled while the member loads again, and the cancellation of a gathering, whose button leaves the page, call it directly. Every other control calls it through `useSubmission`, and "Try again" of a notice that failed to load through `useRetry`, which also focuses the button of a notice that a failed retry mounts anew. After a successful retry of such a notice, focus moves to the heading of the part that loaded. A part without a heading of its own uses the main heading, and so does a part whose heading has left the page. While a retry pressed later still loads, the focus waits for that one, whether the earlier retry succeeds or fails. The hook `useFocusAfterQuestion` moves the focus to the main heading, or to an element the caller names, when a question closes and its button is gone. After a rejected save, focus moves to the first invalid field. After an unexpected failure, focus returns to the pressed button, unless the person has moved it elsewhere in the meantime.|People find the error without sight.|
|A button with only an icon that explains something holds the explanation in its accessible name and shows it to everyone else as a tooltip.|A tooltip alone reaches no screen reader reliably, and a description next to the name would be read twice.|
|A successful save is announced through an element with `role="status"`.|A screen reader reports the result.|
|A status region whose text follows typing, such as the count of a search, announces only once typing has paused.|A screen reader does not repeat the text on each key press.|
|A page that keeps unsaved input across a reload and "Back" stores each change in the session storage under its history entry. When the browser refuses to write there, the page stores the change in the state of the current history entry instead, but only so often that the router keeps room under the limit of the browser. Otherwise it writes to the history only for a step of its own.|Input survives a reload and "Back". Browsers limit how often a page writes to the history, so without session storage a reload can lose the changes that exceed the limit of the page.|
|A request that must not run twice and whose page can mount anew while it runs keeps its state in memory outside of the page.|The page still knows the running request after a jump through the history, so nobody sends it again, and its failure still shows.|
|A dialog that sends a request uses the hook `useDialogSubmission`. While the send runs, the dialog ignores Escape, a click outside and "Back". It closes itself after a successful send. A question before a destructive action uses the alert dialog of the component `QuestionDialog`, which follows the same rules with the hook `useSubmission` and never closes on a click outside. The component `DestructiveQuestion` adds the button that opens it.|A failed send always shows its alert. A stray click does not dismiss a question about a loss.|

The [testing concept](#testing) says which level of tests checks these rules.

## Process model

An instance is one process that holds every context, see [ADR 0028](../decisions/0028-one-process-and-one-database-for-all-contexts.md). The delivery of mail and the retention timer run as [background work](#background-work) inside it. The limit of sign-in requests per network address lives in its memory, and so do the last values of the [settings that change while Adunata runs](#settings-that-change-while-adunata-runs). The start reads those again, so a restart loses only the limit. Everything else is in PostgreSQL.

## Mail delivery

Every mail goes through the outbox, see [ADR 0006](../decisions/0006-outbox-for-mail.md). The context that sends a mail builds subject and body in an adapter of its own and hands the finished message to [Delivery](05-building-block-view.md#delivery) within the transaction of its use case. It never talks to the mail server itself. Delivery therefore knows no sending context. Holding every template in Delivery was rejected, because Delivery would then know Participation and add a cycle to the context map.

The frame of a mail and the building blocks of its content, such as heading, button and muted text, belong to the domain of Delivery. A sender writes its content with them, and Delivery puts the frame around it when the message is queued. Both are one layout, because the frame gives the classes of the building blocks their colours for the dark scheme. A copy of the building blocks in each sending context was rejected, because it separates a class from its style. Delivery thus knows how a mail looks and nothing about what it says.

A message may carry one reference, a short text that its sender chooses and Delivery only compares. The sender finds its messages again by it, to withdraw the ones that wait, to release them from the reference or to remove all of them. A key that Delivery returns for each message was rejected, because every sender would then keep a table of keys.

A message that waits follows its member. Roster announces a new name or address, and Delivery corrects the messages of that member that wait. Reading the address from Roster at the time of sending was rejected, because every delivery would then depend on a second context. [ADR 0031](../decisions/0031-message-carries-name-of-recipient-and-one-reference.md) records what a message stores.

Each mail has a plain text part and an HTML part with the same visible content and the same links, so it reads completely in any mail client. A mail about a gathering also carries its calendar file as the attachment `gathering.ics`, see [ADR 0026](../decisions/0026-calendar-file-attached-to-mails-about-a-gathering.md).

Delivery sets the address for answers and the `Message-ID` of every mail, whichever context sends it. Answers go to the contact mail address of the instance, if it has one. Delivery takes the address that applies when its pass begins, see [settings that change while Adunata runs](#settings-that-change-while-adunata-runs). It does not store it with the message, so a waiting mail carries the address in force when it is sent.

The header `Reply-To` carries an international domain in its ASCII form. No address of the envelope tells the mail server to expect other characters there, so a strict server could refuse every mail. A part before the at sign has no such form. Adunata therefore refuses to start with a contact mail address that has characters outside ASCII there. Without the header, answers would go to the sender and the operator would not notice.

The `Message-ID` consists of the id of the message in the outbox, the time it was queued and the domain of the sender address. It is the same for each attempt, so a mail program or a mail server can recognise a second copy. The outbox already holds both values, so the `Message-ID` needs no column of its own. An international domain of the sender stays as written there, as in `From`, because the envelope holds the same address and Adunata sends such a mail only to a mail server that supports SMTPUTF8.

The connection to the mail server is encrypted with STARTTLS unless the operator chooses implicit TLS or, explicitly, no encryption. Adunata checks the server certificate against the certificate authorities in the trust store of the host, see [ADR 0016](../decisions/0016-trust-store-of-the-host-for-mail-server-certificates.md). The [configuration reference](../operating/configuration.md#certificate-authorities) names the store each way of running Adunata uses.

A failed delivery is logged with the outbox entry and the kind of failure, as [logging](#logging) describes. Mail that failed for good stays in the outbox with its failure time. One attempt has a time limit of two minutes, so a mail server that stops answering never holds a message for good. An attempt that ends at the limit counts as failed, although the mail server may have accepted the mail in that moment. The next attempt then sends the mail a second time. A second copy is less harmful than none, as [ADR 0006](../decisions/0006-outbox-for-mail.md) says for a stop of the process.

A mail loses the address and the name of its recipient, its subject, both bodies and its calendar file in the statement that marks it as sent or as failed for good, see [ADR 0013](../decisions/0013-mail-loses-its-content-once-its-delivery-ends.md). Personal links therefore stay in the database only while their mail waits.

Every value that organizers or members entered, such as titles, places and names, is escaped before it goes into an HTML part. Every mail sits in one frame with the language of the recipient, so every mail shares one layout and both color schemes.

## Health

The endpoint `/api/health` reports whether the instance can serve requests and, if not, which dependency is unavailable. It carries no personal data and no configuration values, so monitors may call it without authentication.

The command `adunata healthcheck` asks the same endpoint from inside a container, because the image has no shell and no HTTP client, see [ADR 0022](../decisions/0022-healthcheck-as-a-command-of-the-binary.md). The [operating guide](../operating/installation.md#check-readiness) describes the command and how an operator wires it.

## Shutdown

On SIGTERM, Adunata stops accepting connections, lets requests in progress finish and exits with status zero. Mail that the background work has not yet sent stays in the outbox and goes out after the next start.

## Testing

Tests run at several levels. Each level checks what the level below cannot see.

|Level|What it proves|
|-|-|
|Unit|A rule of the domain or a value object is correct without any input or output. This level also covers formatting logic such as the plural forms of a message.|
|Use case|The course of an action is correct when mocks replace the ports. The test needs no PostgreSQL and no mail server.|
|Adapter|An outbound adapter works against a real PostgreSQL. Each test gets its own empty database with all migrations applied. The test of a named query checks the edge cases against the rule of the domain.|
|Server integration|The wired binary answers real routing against a real PostgreSQL and a real mail server for tests. These tests and those of the adapters also run on the schema of the next minor release. Those of the previous minor release run on the current schema. This shows that a release works after a return to it, except for data that a newer release has stored.|
|Structure|The build fails when a dependency points in a forbidden direction, a cycle appears, the domain imports an infrastructure library, a context names a schema that it does not own or the building block view and the code differ in a name.|
|Client integration|A page works when someone drives it like a user, against mocks that Orval generates from the OpenAPI document. Each page passes the accessibility checks of axe. The build of the client fails on a warning. [`members.integration.test.tsx`](../../client/src/routes/_organizer/members/members.integration.test.tsx) and [`vite.config.integration.test.ts`](../../client/vite.config.integration.test.ts) are examples.|
|Contract|The tracked OpenAPI document matches the server. The generated client code matches the document.|
|End to end|A few complete flows work in a browser against the real binary, PostgreSQL and a mail server for tests. This level checks what needs computed colors and a layout, which are contrast, both color schemes and reflow on a narrow screen with enlarged text. It also checks the Content Security Policy, because every test fails once a page reports a violation of it. [`invitation.e2e.ts`](../../client/e2e/invitation.e2e.ts) is an example.|
|Installation|Each supported way to run Adunata starts in a virtual machine, migrates the database, reports healthy and serves the client. The test takes the example of the reverse proxy, the commands that create the database of the release binary and the calls of `grant-organizer` and `config` from the [installation guide](../operating/installation.md) and runs them as written. On NixOS an instance also starts on a restored backup and holds its data. [`nix/test.nix`](../../nix/test.nix) defines it.|

A unit test has no input or output. It uses no database, no mail server, no socket, no file and no router. The domain and the application have no input or output either, so their tests run without a service. The tests of the adapters and of the binary need services. Every test with a service is an integration test. On the server an integration test lives in a module named `integration` or in `server/tests/`, which the build uses to tell the two apart. On the client an integration test lives in a file named `*.integration.test.ts` or `*.integration.test.tsx`.

The structure checks enforce the rings of [the structure of a context](#structure-of-a-context). The scenarios for [maintainability](10-quality-requirements.md#maintainability) and [reliability](10-quality-requirements.md#reliability) name the checks that verify each one.

The same checks run on a laptop and in CI, see [ADR 0005](../decisions/0005-nix-flake-as-build-definition.md). The end-to-end tests are the exception and run outside the flake. The [contributing guide](../../CONTRIBUTING.md#checks-before-a-push) describes how to run each level. [Continuous integration](../maintenance/ci.md) describes the jobs. The installation tests do not run on `aarch64`, see [risks and technical debt](11-risks-and-technical-debt.md).
