# Design

## Context

See [proposal.md](proposal.md) for the motivation. The state of the code that shapes the approach:

- `server/src/access.rs` holds 680 lines of production code and about 970 lines of tests. It holds the check of the origin, the routes for sign-in and sessions, the limit per network address, the rules of the organizer role, the mail with the sign-in link and the SQL for `organizers`, `sign_in_links` and `sessions`.
- The role already lives in the table `organizers`, which only `access.rs` reads and writes in production code. Tests of `members.rs`, `responses.rs`, `main.rs` and `database.rs` name the three tables in SQL.
- `server/src/members.rs` is the translating layer for `/api/members`. It calls a use case of Roster and then `access::grant_role` or `access::revoke_role` in one transaction and merges the field `organizer` into the answer.
- `server/src/roster.rs` holds the adapter `Receivers`, which hands the events of Roster to functions of the old modules. Two of them are functions of `access.rs`.
- 33 handlers of the old modules take `access::Organizer` as an argument. None of them reads the member inside it.
- `responses.rs` calls `access::delete_expired` inside the transaction of its retention.
- `main.rs` calls `access::grant_organizer`, `access::ensure_first_organizer`, `access::local_organizer` and `access::local_sign_in_link`. The tests of `projects.rs`, `invitations.rs` and `project_links.rs` call `access::grant_organizer` too.
- `roster-application` defines the opaque technical error `Failure`, the port `Transactions` and the helper that commits. The layer `roster::log_action` of the binary reads `roster_application::Failure`.
- `dev/structure.py` lets an application crate depend only on the kernel and on its own domain, and an adapter crate on the application crates of its suppliers. It already lists `access-adapters` and `access-application` as callers of the command of Roster that admits a member without a proof.
- `secret.rs` creates and hashes secrets for `access.rs` and for four other old modules. `localization.rs` and `mail.rs` build and queue the mail with the sign-in link.

## Goals / Non-Goals

**Goals:**

- Access follows the target in every ring, and no code outside its crates names its tables.
- Roster is done. The translating layer goes, and the routes of members belong to the inbound adapter of Roster.
- Every transitional structure that this change keeps or adds is named with the change that removes it.
- A second context shows which parts of an application ring repeat, and those parts get one home.

**Non-Goals:**

- No other context moves. The mail outbox, the localization and the secrets stay where they are.
- The pages of the client keep their layout and their texts. No new text enters a catalog.
- The limits of sign-in, the life of a link and the life of a session keep their values.
- The joins of the old code on the view `members` stay until their contexts move.
- No crate for test support. The tests of the repositories against PostgreSQL run from the binary as those of Roster do.

## Decisions

### 1. A technical building block holds what the application rings share

A crate `use-case` at `server/use-case` holds the opaque technical error `Failure`, the port `Transactions` with its two types and the helper that commits after a success. `roster-application` loses its copy and uses the crate. An application crate, an adapter crate and the binary may depend on it. A domain crate and the kernel may not.

The reason is the scenario "One concept per task" of the [quality requirements](../../../../docs/arc42/10-quality-requirements.md#maintainability), which allows no second solution for error handling or for a transaction. It is also the one place in the binary that handles a technical error. That place reads one type, and an adapter of Access that calls a use case of Roster hands the error on without a wrapper, so the cause stays visible to the log.

Two alternatives were rejected. A copy per context gives the binary one error type per context and makes every adapter between two contexts translate an error that means the same on both sides. The shared kernel holds identifiers of the domain and every domain crate sees it, and a domain needs neither a transaction nor a technical error.

The small executor and the journal that the tests of the use cases of Roster run on move into the crate behind a feature that only a development dependency turns on, so both contexts test with the same ones.

No record. Section 5 gets the building block and section 8 names it under the structure of a context and under transactions.

### 2. The organizer role is a resource of Access in the API

Access offers three routes. `GET /api/organizers` answers with the identifiers of the members who hold the role. `PUT /api/organizers/{memberId}` grants the role and `DELETE /api/organizers/{memberId}` revokes it. Both answer with status 204 and are safe to repeat. A grant for an unknown member answers with status 404. A grant for an inactive member answers with status 422 and the field `organizer` with the code `invalid`. A revocation that would leave no active organizer answers with status 422 and the field `organizer` with the code `lastOrganizer`.

`/api/members` loses the field `organizer` in its answer and in its input. The inbound adapter of Roster serves the four routes, and the translating layer in the binary goes with its type `Member`. The adapter answers a change that a receiver of the event refuses with status 422 and the field `active`, and a refused deletion with the field `member`. One function of the adapter maps the reason of a refused event to a code. The only reason today is the last organizer.

The client asks for the members and for the roles and joins them for the list. The form saves the member first and then the role, as the requirement "Role saved after the member" of the [delta](specs/organizer-access/spec.md) says. The member comes first because a grant needs an active member, and a save may activate the member and grant the role at once. The form compares the checkbox with the role that it showed when it opened, so a role that somebody else changed meanwhile stays as it is.

The reason is the model. A member of Roster holds no role, so an answer of Roster cannot carry one. The translating layer was a legacy mimic for the time in which Access had no interface of its own, and the change `roster-prototype` named this change as its end. A query of Access that lists the members with their roles was rejected, because the list of members is the subject of Roster and Access would repeat every field of a member. A layer in the binary that joins both read models stays rejected, as [how contexts connect](../../../../docs/arc42/08-cross-cutting-concepts.md#how-contexts-connect) says.

The price is that a save of the form is no longer one transaction. A refused role leaves the saved fields of the member in place. The rules still hold in each request, and the deactivation of a member still revokes the role in the transaction of Roster through the domain event.

No record. Section 5 names the interface of Access.

### 3. The model of Access

The domain crate holds three aggregates and their rules. None of them needs a library.

- Organizer role. Its key is the identifier of a member. Its rules are that only an active member may get the role and that one active organizer remains. The second rule is a rule about a set. It is a function of the domain that takes whether the member is active and whether another holder of the role is active.
- Sign-in link. It holds the hash of its secret, the member, the instant of its creation, the instant of its end and whether it was used. Its rules are that it works once and only before its end, which lies one hour after its creation, and that a member gets at most three links within one hour.
- Session. It holds the hash of its secret, the member and the instant of its end, which lies 14 days after sign-in.

An instant is a value of the standard library. The adapter turns it into `timestamptz`.

The use cases of the application crate:

|Use case|Kind|Caller|
|-|-|-|
|Request a sign-in link|command|route|
|Sign in with the secret of a link|command|route|
|Sign out|command|route|
|Check a session and answer with its organizer|query|every inbound adapter through the check, and the route of the current session|
|List the holders of the role|query|route|
|Grant the role|command|route|
|Revoke the role and end what hangs on it|command|route|
|Take the role of a member who is about to be deactivated and end what hangs on it|command|adapter for the events of Roster|
|Delete everything of a member who is about to be deleted|command|adapter for the events of Roster|
|Make sure the first organizer exists|command|start of the binary|
|Make a person an organizer by mail address|command|command of the binary|
|Create a sign-in link without mail for local mode|command|start of the binary|
|Delete expired sessions and links|command|timer of the binary|

A use case for an organizer takes the organizer that the check of a session answered with. The value has a private field, so only the application crate of Access can build it and the compiler proves the check. No check of the build is needed for it.

A member who loses the role loses the sessions and the unused sign-in links in the same transaction. That holds for a revocation and for a deactivation. The links go before the sessions. A deletion of a link waits for a sign-in that holds it, so the session of that sign-in is stored by the time the sessions go. Today these rows stay, and the check of a session ignores them because it reads the role and the active state. A role that is granted again within 14 days then makes an old cookie work again. The check still reads the role and the active state, so it does not depend on the deletion alone.

Sign-in finds the member of the link, holds the member with the share lock of decision 4, loads the link by the hash of its secret with a lock, lets the aggregate decide and stores it. The member comes first, as the order of locks asks. Without it a sign-in holds the link while the deletion of its member holds the member, and each waits for the other. Two clicks on one link then wait for each other, and the second one finds a used link. That replaces the one conditional statement of today, so the rule lives in the domain and not in SQL. It follows the [concurrency](../../../../docs/arc42/08-cross-cutting-concepts.md#concurrency) concept, in which a repository loads an aggregate for a change and locks it.

The secondary ports are the repositories of the three aggregates, the port for the members of Roster of decision 4, the port for the mail of decision 6, the port for secrets and the port for the present of decision 7.

Section 5 holds the black box. Access gets no level 3, because its aggregates do not hang on each other and its rules fit in the lines above. The black box says so. The lock on a link and the end of sessions with the role change two sentences of [ADR 0010](../../../../docs/decisions/0010-sign-in-by-mail-link.md), so they get the record that is drafted below.

### 4. Access reads and admits members through a port, and its adapter conforms to Roster

`access-application` defines one port for what Access needs of a member, in its own words: a person by identifier, a person by mail address, which of several members are active and the admission of a person by mail address and name. A person holds the identifier, the name, the mail address, the language and the active state.

`access-adapters` implements the port with the use cases of Roster that take a connection of the caller, so every question runs in the transaction of the use case of Access. The adapter is generic over the ports of Roster, and the binary gives it the outbound adapters of Roster. It also gets from the binary the function of the inbound adapter of Roster that turns input into an applicant, so the format of a mail address is checked in one place. Access is a conformist, as the [relations between contexts](../../../../docs/arc42/05-building-block-view.md#relations-between-contexts) say. The adapter copies the fields as Roster defines them and keeps the types of Roster out of the application of Access.

A dependency from `access-adapters` to `roster-adapters` was rejected. The structure check allows an adapter crate only the application crate of its supplier, and the binary is the place that gives a port its adapter.

The rule for the last organizer keeps the locks of the [concurrency](../../../../docs/arc42/08-cross-cutting-concepts.md#concurrency) concept. The repository of the role locks every row of `access.organizers` in ascending order of the member, and the port then asks Roster which of the other holders are active.

A grant reads the active state of the member and then stores the role. Today both run in the transaction that changed the member, which holds a lock on its row. As a request of its own, a grant could read "active", and a deactivation could commit before the grant does. The member would then be inactive with the role. So Roster offers a query that reads one member with a share lock and takes the connection of the caller, and the port of Access uses it for a grant. The share lock waits for a change or a deletion of the member, and a change waits for it. The order stays the one of the concept, the member first and then the roles. The concept says today that another context takes only a key-share lock on a member, and it gets the grant, the request for a sign-in link and the sign-in as its three exceptions. A lock on every role in the grant and in the receiver was rejected, because it can block a deletion that holds the member while the foreign key of the grant waits for that member.

A request for a sign-in link holds the member with the same share lock and then takes a share lock on the role of the member. A revocation or a deactivation that runs at the same time then waits for the request and deletes its link, so no link outlives the role.

No record. Section 5 holds the relation and section 8 the rule and the lock.

### 5. An adapter of Access receives the events of Roster

`access-adapters` implements the port of Roster for the events of a member and calls the two use cases of Access that decision 3 names. A refusal of the rule for the last organizer travels back through the port as a refusal. `Receivers` in the binary calls this adapter first and then the functions of the old modules of Participation and Delivery. The two deprecated functions of `access.rs` go.

The use case for a member about to be deactivated takes the role and, with it, the sessions and the unused sign-in links, as decision 3 says for every loss of the role.

Section 8 holds how a context receives an event. The end of the sessions is part of the record that is drafted below.

### 6. Access sends the mail with the sign-in link through a port

`access-application` defines a port that takes the connection, the person and the secret of the link. Its adapter builds the link from the public address, writes the mail in the language of the person and hands it to Delivery in the same transaction.

Delivery has not moved, and the catalogs have no home yet. So the adapter lives in the binary, in `access.rs`, and calls `mail.rs` and `localization.rs` as the code of today does. It carries `#[deprecated]` and is a transitional structure. The change that moves Delivery puts the adapter into `access-adapters`, where it calls the use case of Delivery.

In local mode the same adapter writes the link to the log, as the capability `local-mode` asks. The use case learns from a value of the binary whether the limit per mail address holds.

An adapter in `access-adapters` now was rejected, because an adapter crate cannot depend on the binary and the old code of Delivery lives there.

No record. Section 11 names the transitional structure.

### 7. Secrets and the present are ports that the binary implements

`access-application` defines a port for secrets with two functions. One creates a secret and its hash. The other hashes a secret that a request carries. The binary implements it with `secret.rs`, which four old modules still use. The home of secrets stays an open point of the binary until Participation moves.

`access-application` defines a port for the present that answers with an instant. The binary implements it with the clock of the system. A test replaces it, so the end of a link and of a session are tested without waiting and without PostgreSQL, as the concept for [time](../../../../docs/arc42/08-cross-cutting-concepts.md#time) asks. The statements of the adapter compare with the instant of the port and no longer with `now()` of the database.

The hash inside the domain was rejected, because a domain crate uses no library and the hash needs one.

No record. Section 8 holds both concepts.

### 8. The inbound adapter of Access owns everything that exists only at HTTP

`access-adapters` holds the routes of decision 2, the routes for sign-in, session and sign-out, the cookie of the session, the check of the origin and the limit per network address with the reading of the address behind trusted proxies. The binary gives it the public address, the trusted proxies, the state of the limiter and the adapter of each port through one trait, which the state of the binary implements. The adapter for transactions is the one of Roster, so no second one exists.

What both inbound adapters need lives in the crate `web`. That is the secret in the header of a request, the name of a use case in an answer and the extractor that hands the state of the binary to a route.

The limit per network address stays in the adapter. A network address exists only at HTTP, and the limit holds its state in memory. The limit per mail address is a rule of the sign-in link and lives in the domain.

The answers of the session carry a type of Access with the identifier, the first name and the last name of the organizer. The account menu of the client reads these three fields and no other. The mail address and the language stay out, because no part of the client reads them from the session.

The adapter also offers the check of a session to the binary as one function that takes the parts of a request. The binary implements the trait of the inbound adapter of Roster with it and issues the proof of Roster.

No record. Section 5 holds the interface and section 8 the check.

### 9. The old modules check a session through one extractor in the binary

The 33 handlers of the old modules keep an extractor `Organizer` in `access.rs` of the binary. It calls the check of decision 8, holds nothing, because no handler reads the organizer, and rejects a request with the same response as that check, so a technical error reaches the layer of decision 11. It carries `#[deprecated]`, so every handler that uses it warns in each build. The warnings are the list of routes that still wait for their context. Each change that moves a context replaces the extractor in its routes with the proof of that context.

Without the attribute the build would stay quiet, and the structure would be forgotten as the rule for transitional structures warns.

No record. Section 11 names the transitional structure.

### 10. The tables of Access move into their schema

Migration `0019` creates the schema `access` and moves `organizers`, `sign_in_links` and `sessions` into it. PostgreSQL keeps their indexes, constraints and foreign keys. The migration drops the default `now()` of `sign_in_links.created_at`, so an insert that forgets the instant of the port fails instead of mixing two clocks. It drops the column `sessions.created_at`, because a session holds no instant of its creation. The foreign keys into `roster.members` stay without a cascade, as [ownership of tables](../../../../docs/arc42/08-cross-cutting-concepts.md#ownership-of-tables) says.

No view takes the old names. No production code outside Access reads the three tables, and the tests that name them get the name with the schema.

No record. Section 8 holds the rule.

### 11. The layer of the binary serves every moved context

The layer that logs an action and handles a technical error moves from `roster.rs` into a module of its own in the binary and reads the error type of decision 1. It stands around the whole API and no longer around single routers. An answer that names no use case passes through it unchanged, so the routes of the old modules keep their answers. A failed check of a session reaches the layer from every route, the old ones included.

Two additions follow from Access:

- The layer replaces an answer only when the adapter answered with status 500. The answer is the identifier as JSON, because the client parses the body of every answer. An adapter that hands over an error with another status keeps its answer, and the layer still writes the entry with an identifier. The request for a sign-in link uses that. It answers with status 202 whatever happens, because the requirement "No disclosure of accounts" lets no answer show whether an address belongs to an organizer.
- The check of a session hands a technical error to the layer too. The trait for the check in `roster-adapters` therefore answers a failed check with a response instead of a bare status. A failed check then has its identifier and its entry, as the scenario "Technical error in an action" asks.

The check of a session inside another action writes no entry of its own. A check that fails on a route of Roster or of an old module is logged as "check a session", because the handler that knows the name of its action never runs. The route of the current session is an action of its own and writes one. An action that Access refuses writes its entry like every other, with the status of the answer. That covers a sign-in with a used link, a request without a session and a request for a sign-in link beyond the limit per network address.

No record. Section 8 holds error handling and logging.

### 12. The build checks the new crates

`dev/structure.py` gets these changes, each with a test in `dev/test_structure.py`:

- The crate `use-case` is a kind of its own. A domain crate or the kernel that depends on it fails, with the way that works in the message.
- An application crate may depend on `use-case`, on the kernel and on its own domain.
- `use-case` itself uses no library and no crate of the workspace.
- The check of places reads the row of Access in the state of the migration.

Not architecture, so neither a section nor a record.

### 13. Tests keep their levels

- Unit tests of the three aggregates live in `access-domain`. They cover the edges of each rule, such as a link at the instant of its end and the fourth link within one hour.
- Tests of the use cases live in `access-application` and replace every port with a mock written by hand. They cover each refusal, the answer for an unknown address and that a failed step commits nothing.
- The integration tests of `access.rs` and `members.rs` stay in the binary with their assertions and run against the new routes. Tests of `members.rs` that set or read the field `organizer` use the routes of the role instead. The test of a revocation after a concurrent promotion becomes one of a deactivation, because a revocation is a request of its own and locks no member. The unit tests of the limiter and of the address behind proxies move into `access-adapters` with their functions, and the test of expired sessions moves from `responses.rs` to `access.rs` with the deletion.
- The helper `signed_in_organizer` and the calls of `access::grant_organizer` in tests of old modules go through the use cases of Access, so no test of an old module names a table of Access to prepare an organizer.
- New integration tests cover the three routes of the role, the kept answer of a request for a sign-in link after a technical error with its log entry and the technical error in the check of a session.
- The tests of the client cover the scenarios of the two new requirements of the delta.

Not architecture, so neither a section nor a record.

### Affected sections of the architecture documentation

|Section|Change|
|-|-|
|5 Building block view|New black box for the building block of decision 1, in the diagram of level 2 and in the place in the source code. Access: interface with the three routes of the role, place `server/access/`, open points reduced to the mail adapter in the binary, and the sentence why Access has no level 3. Roster: the open point about the routes of members goes. Binary: `access.rs` holds what the binary gives Access, and the open points name the extractor for the old modules.|
|6 Runtime view|The scenario with a refused domain event names the adapter of Access as the receiver, if it names the old code today.|
|8 Cross-cutting concepts|Concurrency: the share lock of a grant, of a request for a sign-in link and of a sign-in as the three exceptions to the key-share lock of other contexts on a member. Structure of a context: the building block that application rings share, with the rejected alternatives of decision 1. Transactions: where the port lives. Authentication and authorization: the organizer of a session as the value that use cases of Access take, and the extractor for the old modules. Validation and error handling: the layer replaces only an answer of status 500, and a failed check of a session reaches the layer.|
|9 Architecture decisions|The table lists ADR 0030.|
|10 Quality requirements|"Duration of the build" names 19 crates. "Technical error in an action" and "Simultaneous changes" name the tests of Access. "Test of a rule" and "Test of an action" hold for two contexts without a change of text.|
|11 Risks and technical debt|State of the migration: Roster done, Access done, binary and the new building block updated. Transitional structures: the translating layer goes, the row of the receivers names only Participation and Delivery, and two rows appear for the mail adapter of decision 6 and the extractor of decision 9. The risk about 18 crates names 19.|

The glossary already holds the terms of Access. One decision needs a record under [ADR 0029](../../../../docs/decisions/0029-records-for-decisions-without-a-place-in-arc42.md), because it changes an existing record. Every other decision has its subject in one of the sections above.

### Record: ADR 0030, Sign-in link and sessions follow their aggregates

The record follows `docs/decisions/_decision_template.md`. If the number 0030 is taken, the next free one is used everywhere.

- Context. [ADR 0010](../../../../docs/decisions/0010-sign-in-by-mail-link.md) says that the request of the button redeems the link in one `UPDATE` statement and that revoking the role ends a session at its next request without extra bookkeeping. Both sentences describe code in which rules and SQL shared one module. In the target a rule lives in the domain, and a repository loads an aggregate for a change and locks it. Sessions that only the check of each request keeps harmless work again when the role returns within 14 days.
- Decision. We will redeem a sign-in link by loading it with a lock, letting the aggregate decide and storing it. We will delete the sessions and the unused sign-in links of a member in the transaction in which the member loses the role, by a revocation or by a deactivation. The check of a session still reads the role and the active state on every request.
- Status. Accepted. It supersedes the two sentences of ADR 0010 named in the context. ADR 0010 stays accepted and names in its status what this record supersedes.
- Consequences. The rule that a link works once is tested without PostgreSQL. Two clicks on one link wait for each other instead of racing in one statement. A role that returns starts without a session, so the organizer signs in again. A loss of the role costs two more statements.

Section 9 lists the record, and the authentication concept of section 8 states the decision in a sentence and links to it.

## Risks / Trade-offs

- [A save of the member form is two requests, and the second one can fail] → The requirement "Role saved after the member" says what the form shows, and a test of the client covers the refused role and the failed request.
- [The lock on a link changes how two clicks on one link behave] → An integration test sends two sign-ins with one secret at the same time and expects one session.
- [An instant of the application and the clock of the database differ] → Every comparison uses the instant of the port. No statement of the adapter calls `now()`, and the migration drops the default that would.
- [The extractor for the old modules adds 33 warnings to every build] → Accepted. Each warning names a route that waits, and the number falls with every context.
- [The check of a session runs on every request and now crosses a port to Roster] → It runs three statements today, on one connection. The repository reads the session with its role in one statement, so the check runs two. The measurement of the build and of the tests goes into the pull request.
- [A grant and a deactivation of the same member run at the same time] → The share lock of decision 4. An integration test runs both at once and expects no inactive member with the role.
- [The answer of status 202 after a technical error hides a broken instance from the person] → The log holds the entry with its identifier, and the health check of the instance reports a database that does not answer.
- [The change touches server, database, API and client in one pull request] → The task groups build on each other and each leaves a state that passes every check, so the commits follow the groups.
- [A nineteenth crate lengthens the build] → The pull request reports the duration of the checks of a push against the limit of 12 minutes of the scenario "Duration of the build".

## Migration Plan

1. The crate `use-case` appears, and Roster uses it. No behavior changes.
2. The crates of Access appear with domain, use cases and outbound adapters, tested without the routes.
3. Migration `0019` moves the tables, the binary wires Access, and the routes for sign-in and session move into the inbound adapter of Access. The client takes the new type of the session.
4. The routes of the role appear, and the routes of members move into the inbound adapter of Roster without the field `organizer`. The client changes in the same step, because the OpenAPI document changes.
5. The transitional structures get their attribute, and the documentation follows.

An operator who updates needs nothing new. The database user already needs the right to create a schema since the schema `roster`. A downgrade is not supported, as for every migration.

## Open Questions

- Where localization and secrets live. The changes that move Delivery and Participation decide it, as the black box of the binary says.
- How the client shows the identifier of a technical error. A change of the client decides it.
