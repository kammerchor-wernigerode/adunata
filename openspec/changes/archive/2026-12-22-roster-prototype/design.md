# Design

## Context

See [proposal.md](proposal.md) for the motivation. The target is described in the [building block view](../../../../docs/arc42/05-building-block-view.md#white-box-server) and in the [structure of a context](../../../../docs/arc42/08-cross-cutting-concepts.md#structure-of-a-context). This design says how Roster reaches it while every other context stays in the old structure.

The code of today, as far as it shapes the approach:

- `server/` is one binary crate `adunata` without a library. `members.rs` and `sections.rs` hold routes, rules and SQL of Roster and 59 integration tests, which all need PostgreSQL.
- `members.organizer` holds the organizer role. `members.rs` guards the last active organizer with a lock on every active organizer.
- Seven functions of `members.rs` and one of `sections.rs` are called from `access.rs`, `invitations.rs`, `project_links.rs`, `responses.rs` and `main.rs`, most of them inside the transaction of the caller.
- Sixteen statements outside the two files read `members` in a join. No other module writes `members` or `sections`.
- `sign_in_links`, `sessions`, `invitations`, `mail_outbox`, `line_ups` and `project_links` reference `members` with `ON DELETE CASCADE`. Deleting a member relies on these cascades and calls no other module.
- A member who becomes active again is placed in line-ups by a direct call from `members.rs` into `projects.rs`, `gatherings.rs` and `invitations.rs`.
- The flake and `factory/checks.sh` call Cargo without a package argument. A test needs a service when its module is named `integration`.

Sources for the approach are Gernot Starke, "Effektive Softwarearchitekturen", 10th edition, and the patterns it points to. The book names the anti-corruption layer (Starke 8.3, p. 284) and the practices of a migration (Starke 8.6.2, p. 288 to 291) and refers to Evans and Newman for the details. Those details come from Eric Evans, "Domain-Driven Design Reference" and "Getting Started with DDD When Surrounded by Legacy Systems", from Martin Fowler, "Refactoring" and "Patterns of Legacy Displacement", and from Sam Newman, "Monolith to Microservices".

## Goals / Non-Goals

**Goals:**

- Roster follows the target in every ring, and the old code uses it only through its use cases.
- The prototype answers the open points that the building block view assigns to it and the three risks of section 11 that name it.
- Every transitional structure is named with the change that removes it.
- The behavior of the API and every existing test of behavior stay as they are.

**Non-Goals:**

- No other context moves. `access.rs` keeps the organizer role in the old structure.
- The API does not change, and neither does the client.
- No limit for the duration of the build is set. The measurement of this change is the basis for it, and the limit is decided before a second context starts.
- The three changes of the software factory that the target names are changes of their own.
- The joins of the old code on `members` do not become calls of a port. Each context replaces its joins when it moves.

## Decisions

### 1. The workspace keeps the binary at its root

`server/Cargo.toml` holds the package `adunata` and the workspace. The other crates are members in the folders that the building block view names.

|Crate|Folder|Depends on|
|-|-|-|
|`kernel`|`server/kernel`|nothing|
|`web`|`server/web`|the web framework and the library for the OpenAPI document|
|`roster-domain`|`server/roster/domain`|`kernel`|
|`roster-application`|`server/roster/application`|`roster-domain`, `kernel`|
|`roster-adapters`|`server/roster/adapters`|`roster-application`, `roster-domain`, `kernel`, `web`, the web framework and the database library|
|`adunata`|`server`|every crate above|

Versions of libraries, the edition, the license and the lints move to the workspace tables of the manifest, so every crate inherits them. `src/`, `migrations/`, `locales/`, `tests/startup.rs` and `.env` stay where they are, so the paths of `rust-embed`, of `sqlx::migrate!` and of the settings for tests hold.

The alternative was a manifest that holds only the workspace, with the binary in a folder of its own. It moves every file of the old code and breaks the path to `../client/dist`, the version that the flake and the release workflow read from `server/Cargo.toml` and the working directory of the tests. The building block view already places the binary in `server/`.

No record. The [building block view](../../../../docs/arc42/05-building-block-view.md#place-in-the-source-code) holds the place of each crate.

### 2. A use case owns its transaction through an opaque type

This decision answers the risk "One transaction has to pass through the ports of several contexts while the domain knows no database".

- The application ring names no type of the database library. A port names the transaction as an associated type or a type parameter that the application never looks into.
- One port begins a transaction and commits it. Every other port of the use case takes the transaction as an argument. That covers the repositories, the event port and the ports that ask another context.
- An outbound adapter binds the type to the connection of the database library. An adapter of a notified context receives the same connection through the event port, so its changes belong to the same transaction.
- Each use case has two entries. One begins and commits. The other takes a transaction that the caller holds. The old code calls the second one from inside its own transactions, and so does an adapter that reacts to an event.
- A technical error travels through the application as one opaque error type of the application ring. The adapter puts the error of the library into it. Decision 13 says how it reaches the log.
- A port is a trait with generic parameters. Its functions return `impl Future<Output = ...> + Send`, as the extractor in `access.rs` already does, because a handler of the web framework needs a future that may move between threads. An implementation may still write `async fn`. No `dyn` and no library for async traits is added. A port that answers from memory, such as the supported languages, is a plain function without a future.

The first task group builds one use case this way before anything else. If the type cannot stay opaque without a lifetime parameter on a struct of the application, the fallback is a port that runs a closure inside a transaction and hands it the handle. The [concept of transactions](../../../../docs/arc42/08-cross-cutting-concepts.md#transactions) records the form that holds.

The spike showed that the form holds without the fallback. The port for transactions declares the connection and the transaction as associated types, and the transaction dereferences to the connection. Every other port is generic over the connection. The adapter for PostgreSQL binds the transaction to a transaction of the database library with the lifetime `'static`, which a pool hands out, so no type of the application carries a lifetime. The first entry of a use case hands the dereferenced transaction to the second, and the old code hands in the connection it holds. The first entry takes the port for transactions and the repositories as separate arguments, so the adapter splits them into a type that holds the pool and a type without state for the repositories. Old code that holds only a connection then reaches the queries of Roster without a pool. The tests of the application run the futures of the mocks with a small executor of the standard library, so the crate needs no runtime.

The alternative was a repository that holds a pool and opens a transaction per call. A use case then spans several transactions, which the concept rejects. A second alternative was a transaction in task-local storage. It hides the transaction from the signature, and a reader no longer sees which ports take part.

No record. Section 8, "Transactions", holds the subject.

### 3. The aggregates and use cases of Roster

The domain crate holds two aggregates.

- Member with the value objects name, mail address and language, the active state and the reference to a section. It holds no organizer role.
- Section with the value object name and its position.

A value object checks itself when it is created. The length limits, the refusal of control characters and the basic shape of a mail address are rules of the domain. Whether the mail library accepts the address is an error of format, which the [concept](../../../../docs/arc42/08-cross-cutting-concepts.md#validation-and-error-handling) assigns to the inbound adapter. The book places checks of syntax and format at the entry interfaces (Starke 7.9.2, p. 255). The inbound adapter of Roster therefore parses the address with the mail library as the code does today, and the caller of the command without an organizer does the same. The behavior of the API then stays exactly as it is. The alternatives were a parser of its own in the domain, which matches the library only on the cases that a test lists, and a port "is a valid address", after which the value object no longer checks itself.

The domain owns its check for control characters. The copy in `web` serves the old code and the names from the configuration until their contexts move. One test compares both on the same inputs.

Whether a language is supported is not knowledge of Roster. The application asks through a secondary port in its own words, and the binary answers from the catalogs. Localization itself stays in the binary. Its home for the contexts that send mail stays an open point of the binary.

The application crate holds one use case per action.

|Kind|Use cases|
|-|-|
|Commands for organizers|add a member, change a member, delete a member, add a section with its members, change a section with its members, delete a section, move a section|
|Command without an organizer|admit a member by mail address, which creates the member or makes it active again|
|Queries|all members, the active members, one member by identifier, members by identifier, one member by mail address, the sections in order|

The command without an organizer serves the first organizer and the command `grant-organizer` of the binary. Only the binary and the code of Access call it, as the [concept](../../../../docs/arc42/08-cross-cutting-concepts.md#authentication-and-authorization) says for the two callers without a session. The structure check of decision 9 fails on any other caller. This answers the open point "which use cases of Roster Access calls".

The repositories lock as follows. A member is loaded for a change with `FOR NO KEY UPDATE` on its row, so a writer of another context that references the member never waits for it. A member is loaded for its deletion with `FOR UPDATE`. That lock waits for every writer that references the member, so the receivers of the event see every such row and the foreign key cannot refuse the deletion afterwards. Today the `DELETE` itself waits and the cascade removes the rows. The members of a section are locked in ascending order of their identifier. Section commands take the lock of the order of sections first.

The order of locks starts with the member, then the organizer roles, then project, gathering and invitation. A use case of Roster holds the member while a receiver of its event locks roles, projects and gatherings. The order is safe because every other context takes only a key-share lock on a member when it writes a reference. The deletion is the one case with a stronger lock, and it takes that lock first. The code of today locks the organizers before the own row. That order goes, because Roster cannot lock rows of Access before it loads its own aggregate. Section 8, "Concurrency", gets this order and loses the open point about members and organizer roles.

No record. Section 5 holds the black box of Roster and section 8 the concepts.

### 4. The organizer role moves to the code of Access behind an anti-corruption layer

The role belongs to Access in the target. It is data of Access that sits in a table of Roster and in the resource of the member.

The book favors small steps (Starke 8.2, p. 280) and names the anti-corruption layer to isolate clients from changes inside a subsystem (Starke 8.3, p. 284). The data moves now and the API keeps its shape. That is a parallel change for the data and a legacy mimic for the API (Fowler, "Patterns of Legacy Displacement").

- The migration creates a table `organizers` with the member as its key and fills it from the rows that are active and hold the role. The API refuses an inactive organizer today, yet no constraint does, so a stray row gets no role. The column `members.organizer` goes. The table lies in the old schema, because `access.rs` is old code. It moves when Access moves.
- `access.rs` owns the table and the rules of the role: who holds it, that only an active member may hold it and that one active organizer must remain. It reads the active state through a query of Roster.
- `/api/members` keeps the field `organizer`. A translating layer in the binary answers these routes. It calls the use case of Roster first and then the functions of `access.rs`, both in one transaction, and merges the two answers. A grant of the role therefore runs while Roster holds the member, so no race gives the role to a member who turns inactive. The layer turns a refusal into the field and code of today. It holds no rule. The list of members reads the members and the roles in one snapshot of the database, so no row mixes two committed states of a member and its role.
- The layer turns input into value objects through the functions of the inbound adapter of Roster, so the checks of format exist once.
- The routes of the sections belong to the inbound adapter of Roster as they are, because a section has no role.

The layer lies on the side of the old code. An anti-corruption layer belongs to the downstream side (Evans, "Domain-Driven Design Reference", p. 34), and the old code is downstream of Roster. Roster never learns of the role.

The change that moves Access removes the layer. It decides whether the API then offers the role as a resource of its own.

Two alternatives were rejected. Splitting the API now changes the client and the end-to-end tests in a change about the server, and the resource of Access would be written in the old structure and again in the new one. Leaving the role in Roster until Access moves keeps a column of another context in the schema of Roster and leaves the event with a refusal untested, which is the riskiest part of the structure (Starke 4.1.3, p. 66).

No record. Section 5 holds the black boxes of Roster and Access, and section 11 holds the transitional structure.

### 5. Roster defines the proof of an organizer in its own words

This decision answers the open point "which building block obtains the value that proves the organizer check, and where its type lives".

- The application crate of Roster defines a concrete type for the proof, in its own words. A use case for organizers takes a value of it, so the compiler still proves that no such use case runs without one.
- The inbound adapter of Roster defines a trait for the check in its own words. Its router is generic over the state of the web framework and requires that the state implements the trait. The binary implements it for its state with the check of Access, which is the extractor `Organizer` of `access.rs` today, and issues the proof. An extractor of the inbound adapter asks the state and answers with status 401 when the check fails. The handlers stay plain functions that are not generic, so `routes!` registers them in the OpenAPI document as today.
- The structure check fails when a crate other than the binary or a crate of Access constructs the proof.
- `every_organizer_operation_requires_a_session` fails when the check of the binary issues the proof without a session.

The spike first planned a layer of the binary that runs the check and puts the proof into the request. A layer that needs the state of the binary has to receive it when the routes are built, yet the OpenAPI document is built from the same routes without a state. A missing layer would also only make a route answer 401 to everyone, which no test of the protection sees. The trait on the state makes the compiler refuse a router whose state cannot issue the proof.

The interface belongs to the building block that uses it (Starke 4.1.2.7, p. 57). Inner building blocks use only interfaces they define themselves (Starke 4.4.2, p. 93). The book counts shared data types as tight coupling (Starke 10.3, p. 347).

Three alternatives were rejected. A trait for the proof itself with an inbound adapter that is generic over it lets any crate implement the proof, and the macro `routes!` of utoipa-axum takes no generic handler. One type in the shared kernel couples every context to a type of authorization and widens the kernel beyond identifiers. A check only in the inbound adapter is what the concept already rejects.

The price is a trait with one implementation in production. The spike of decision 2 includes the proof and one route for organizers, so the form is proven before the rest is built.

No record. Section 8, "Authentication and authorization", holds the subject.

### 6. A technical building block holds what the HTTP adapters share

This decision answers the open point of the binary about the types of a field error.

A new crate `web` holds the field error, the list of field errors with its answer of status 422, the codes of errors and the check for control characters in a text field. Only adapter crates and the binary may depend on it. The domain and the application never see it. An inbound adapter turns an error of the domain into a field error.

The codes stay one type, because the OpenAPI document describes them as one schema and the client reads them as one list. A code per context would change the API.

The book asks for one uniform concept of error handling (Starke 7.9.3, p. 257), keeps technical errors out of the building blocks of the domain (Starke 7.9.2, p. 255) and separates technical from domain parts (Starke 4.1.2.3, p. 54).

The alternatives were the shared kernel, which would put types near HTTP into every domain, and a copy per context, which the book weighs as independence against coupling without a verdict (Starke 10.3, p. 348). A copy also puts five schemas of the same shape into the OpenAPI document.

The home of localization and of the creation and hashing of secrets stays open, because Roster needs neither beyond the port of decision 3.

No record. Section 5 gets a black box for the building block, and section 8 holds validation and error handling.

### 7. Tables of Roster move into their schema, and foreign keys stop deleting

This decision answers the open point "whether a foreign key may cross schemas".

- A migration creates the schema `roster` and moves `members` and `sections` into it. PostgreSQL keeps every index, constraint and foreign key of a moved table. The migration names the view and the tables of the old schema without a schema, because the database URL may set a search path.
- A foreign key from a table of another context into `roster.members` stays, without `ON DELETE CASCADE`. The database then refuses to delete a member while a row of another context still names it.
- Roster raises the domain event "member about to be deleted". Each receiver deletes its own rows in the transaction of the use case.
- The foreign key from a member to its section lies inside Roster and stays as it is.

Each context stores its own data (Starke 4.2.1, p. 71). The book warns against logic of the domain as a side effect of the database (Starke 7.1.4, p. 197, about triggers). It does not say whether a constraint between two contexts stays. Reliability ranks above maintainability in the quality goals, so the constraint stays as protection. A receiver that forgets a row then makes the deletion fail instead of leaving personal data behind unnoticed.

The price is that a migration of one context names the schema of another. The structure check of decision 9 reads adapter crates and not migrations.

This is the first migration that creates a schema. ADR 0028 already says that the database user of Adunata needs that right, and the installation guide does not name it yet. The guide gets it, and the pull request says so for operators who update.

The alternative was no constraint across schemas (Newman, "Monolith to Microservices", chapter 4, "Move Foreign-Key Relationship to Code"). It fits separate databases. In one database it gives up a protection that costs nothing at runtime. The second alternative was to keep the cascades until each context moves, which leaves the deletion of a member untested as an event.

No record. Section 8, "Ownership of tables", holds the subject.

### 8. The old code stays connected through named transitional structures

The old code is downstream of Roster. It reaches Roster in three ways, and each one has an end.

|Transitional structure|What it does|Removed by|
|-|-|-|
|Translating layer for `/api/members`|Keeps the shape of the API, see decision 4.|The change that moves Access.|
|View `members` in the old schema|Shows the columns of `roster.members` under the old name, so the joins of the old code and its tests keep working.|The change that moves the last context that still joins. Each change removes the joins of its context.|
|Old modules as receivers of the events of Roster|One adapter in the binary implements the event port and calls one function per old module for the tables of that module.|Context by context. The adapter of each moved context takes over its part.|

The receivers react as the table shows.

|Event|Code of Access|Code of Participation|Code of Delivery|
|-|-|-|-|
|Member about to be deactivated|Refuses when the member is the last active organizer. Otherwise takes the role away.|Nothing|Nothing|
|Member about to be deleted|Refuses when the member is the last active organizer. Otherwise deletes the role, the sessions and the sign-in links.|Deletes the invitations, the line-up entries and the links to projects of the member.|Deletes every mail of the member in the outbox, also a sent and a failed one, which keep the reference to the member after they lose their content.|
|Member became active again|Nothing|Places the member in the line-ups, as `members.rs` does today.|Nothing|

For the last active organizer, the code of Access locks the rows of its table in ascending order and asks Roster which of these members are active. It leaves out the member that the event names, as the [concurrency concept](../../../../docs/arc42/08-cross-cutting-concepts.md#concurrency) describes.

Other old modules call the queries of Roster through their adapter entry with the connection they hold. The functions of `members.rs` that look for an organizer move to `access.rs`, which joins its table with a query of Roster.

The view is a database view as an interim interface (Fowler and Sadalage, "Evolutionary Database Design"). The alternative was to rewrite every join to name `roster.members`. That edits sixteen statements and many tests now and again when their context moves. The view has no write path for production code. The structure check fails when code outside a test module writes through it. `sections` gets no view, because no production code outside Roster reads it. The four statements in the tests of `responses.rs` that write it name `roster.sections`.

Fowler warns that the leftovers of a transitional architecture make later maintenance harder. Section 11 therefore lists each structure with its end. Each item of Rust that belongs to a transitional structure also carries `#[deprecated]` with a note that names the change that removes it. The compiler then warns at every use in every build, so no structure is forgotten. This covers the translating layer, the functions of the receivers and the copy of the check for control characters in `web`. The view is SQL, so only the structure check and section 11 watch it.

No record. Section 11 holds transitional structures as technical debt.

### 9. The build checks the structure

|Scenario of section 10|Check|Means|
|-|-|-|
|Forbidden dependency|A crate depends only on the crates that the table of decision 1 allows for its ring.|`dev/structure.py` reads the manifests of the workspace.|
|Infrastructure in the domain|A crate of the domain or of the application and the kernel depend only on the libraries that a list in the script allows for them.|`dev/structure.py`. A list of banned libraries in `cargo deny` was rejected, because it misses the crates behind them, such as `sqlx-core`, `axum-core`, `http` and `hyper`, and ages with every release.|
|Foreign table|An adapter crate names no schema of another context.|`dev/structure.py` searches the sources of each adapter crate.|
|Place of a rule and building block added|Every crate of the workspace lies in a folder that the building block view names, and every folder it names for a moved building block exists.|`dev/structure.py` compares the manifests with the tables of section 5.|
|Test of a rule and test of an action|The tests of `kernel`, `web`, `roster-domain` and `roster-application` pass without a service.|The check `serverUnitTests` runs them in the sandbox of Nix.|

The check of places treats a building block as moved once its row in the state of the migration no longer says "not started". `dev/structure.py` also fails when a crate other than the binary or a crate of Access constructs the proof of decision 5 or calls the command without an organizer of decision 3, and when code outside a test module writes through the view of decision 8. Each failure names the two building blocks, the rule with its place in the architecture documentation and the way that works, such as the port to define or the use case to call. A contributor or a coding agent then fixes it in one round. Its tests live in `dev/test_structure.py`, as for the other scripts in `dev/`. Each test breaks one rule in a copy of the tree and expects the failure with both names.

`dev/structure.py` joins the target `lint` of the flake and the path without Nix in `factory/checks.sh`, next to the check of the links. It reads the manifests with the TOML parser of the standard library, so the path without Nix needs Python 3.11, which `README.md` names. It needs only Python and reads files, so it runs for a pull request that changes only documentation through `factory/checks.sh`, as the target design says.

The alternative was a library for architecture tests. Nothing here needs a rule inside one crate, so no dependency is added.

No record. Checks belong to the development environment.

### 10. Tests keep their levels

- Unit tests of the value objects and rules live in the domain crate.
- Tests of the use cases live in the application crate and replace every port with a mock written by hand. They cover the course of each command, each refusal of an event and that a failed step commits nothing.
- The 59 integration tests of `members.rs` and `sections.rs` stay in the binary with their assertions. They are the server integration tests that secure the move. The tests that call the private functions `delete_guarded` and `change_guarded` call the use case instead and keep what they assert, among them `deletion_lets_a_writer_of_a_line_up_reference_an_organizer`, which gets a twin for a writer of an invitation.
- Tests of other modules read or write the column `organizer` too, in `access.rs`, `main.rs` and `responses.rs`. The helper `signed_in_organizer` of `access.rs` moves to the table of the role first, and the statements follow.
- Tests of the repositories against PostgreSQL also run from the binary, in a module named `integration`. The helpers for a fresh database read the settings from the working directory `server/` and embed the migrations of the binary, and an adapter crate cannot depend on the binary. A crate for test support is the way out once a second context needs the helpers.
- New tests cover what the cascades did before: each receiver deletes its rows, and a deletion fails as a whole when a receiver refuses.

The unit check runs the crates `kernel`, `web`, `roster-domain` and `roster-application` and the tests of the binary outside a module named `integration`. The integration check runs the rest with the services.

No record. Tests belong to the development environment, and the [testing concept](../../../../docs/arc42/08-cross-cutting-concepts.md#testing) already names the levels.

### 11. The build runs for the whole workspace

- `flake.nix` passes the workspace to Clippy, to the build and to the tests. The sources of the notices derivation hold every manifest of the workspace. The checks keep their names.
- `factory/checks.sh` gets the same arguments on its path without Nix. A person edits this file, because it is a protected path of the software factory.
- `server/deny.toml` and `server/about.toml` cover every crate. Every new crate sets `publish = false`, and the bans allow a wildcard for a dependency by path, so the checks of licenses and of wildcards pass for the workspace. The notices do not list the crates of the workspace.
- Clippy no longer turns every warning into an error. The flake and `factory/checks.sh` drop `--deny warnings`. A lint that must stop a build gets the level `deny` in the workspace. A warning such as the one of `#[deprecated]` then shows in every build and stops none. The workspace allows the pedantic lints that ask for a section of documentation on errors and panics, because the code holds no comments. It denies `unused_must_use`, so a future or a result that nobody awaits or reads, such as a forgotten commit, still stops the build.
- `dev/comments-baseline.json` follows the moved files.
- `CONTRIBUTING.md` and `docs/maintenance/releases.md` name the changed commands.
- The workflows under `.github/workflows/` do not change.

The change measures before and after: the duration of the job `Build (x86_64-linux)`, the duration of `factory/checks.sh` with a warm and a cold cache, and the number of tests of Roster with and without a service. The pull request reports the numbers. They are the basis for the limit that the [risks](../../../../docs/arc42/11-risks-and-technical-debt.md#risks) ask for before a second context starts.

No record. The build belongs to the development environment.

### 12. Rules for the time of the migration

Every rule that this change adds to `AGENTS.md` says what the wanted way gains and what the other way costs, and none is worded as a ban. The rule about new features says that a feature built in the old structure is built twice, once now and once when its context moves, and that an issue therefore waits for its context.

`AGENTS.md` gets the rule that the server takes no new feature until the last context follows the target, as the strategy of the target design says. It names `dev/structure.py` among the checks and `web` among the crates that may use an infrastructure library. Two rules for Rust go, because nobody asked for them. One says that any warning fails the build. The other says that a trait or a generic parameter needs two real implementations. The second one also contradicts the ports of the target, which the book puts before it (Starke 4.4.2, p. 93). The risk about Rust that is hard to change in section 11 names strict lints as a mitigation and gets the new wording. ADR 0002 words both rules too. Its status says that the rules for plain Rust live in `AGENTS.md` alone, so the record and the rules cannot differ.

No record. It is a rule of work.

### 13. One place in the binary handles a technical error and logs each action

Roster follows the target in every ring, so its routes get the handling of the [concept](../../../../docs/arc42/08-cross-cutting-concepts.md#validation-and-error-handling). Today a route answers a technical error with status 500 and writes no log entry.

- An inbound adapter returns the opaque error of decision 2 and the name of the use case with its answer and never calls the binary. It puts both into the extensions of the response.
- One layer of the binary around the routes of Roster reads them. The routes of the translating layer for members stand under the same layer, so every action on a member or a section has its entry. For a technical error it writes one log entry with a unique identifier and gives the person only that identifier. For an error of the database the entry names its code and constraint and never its message, which may repeat a value. For every action it writes one entry with the name of the use case and the outcome, as the [logging concept](../../../../docs/arc42/08-cross-cutting-concepts.md#logging) says. The entries hold no personal data.
- A use case that an adapter for events calls inside the action gets no entry of its own.
- The answer of status 500 carries the identifier as its body. The OpenAPI document does not describe this answer, so it stays as it is. How the client shows the identifier is not part of this change.
- An integration test makes a port fail in the middle of an action and expects that nothing is stored, that the log holds one entry with the identifier and that the answer holds only the identifier. It fills "Verified by" for the scenario "Technical error in an action".

The book asks for one uniform interface for technical errors (Starke 7.9.3, p. 257) and keeps their handling out of the building blocks of the domain (Starke 7.9.2, p. 255).

The alternative was to leave it to a later change. The form in which an adapter hands an error to the binary shapes every adapter, and the second context would then invent it. The routes of the other old modules keep their answer until their context moves.

No record. Section 8 holds validation and error handling and logging.

### Affected sections of the architecture documentation

|Section|Change|
|-|-|
|5 Building block view|Roster: the place in the source code is the target alone, and the open points name what remains, which is the routes of members behind the translating layer. Access: the open points about the proof and about the use cases of Roster are answered, and the role names its table. Delivery: the event of a deleted member removes every mail of the member and not only a waiting one. Shared kernel: holds the identifier of a member. Binary: the open point about field errors is answered, localization and secrets stay open. A new black box for the building block `web`, and its place in the text and the table of the white box. The table of notifications no longer names "a member about to be deactivated" for Participation.|
|8 Cross-cutting concepts|Structure of a context: `web` as the technical building block of inbound adapters. Ownership of tables: the rule for foreign keys of decision 7 replaces the open point. Transactions: the form of decision 2. Concurrency: the order of locks of decision 3. Authentication and authorization: the proof as a type of the using context that the binary issues through a trait of the inbound adapter, and who calls the use case without a proof. Validation and error handling: where the field error lives and how an adapter hands a technical error to the binary.|
|10 Quality requirements|The column "Verified by" names the checks of decision 9 and the tests that now exist for the scenarios they cover.|
|11 Risks and technical debt|State of the migration: Roster, the shared kernel and the binary get their new state. The risk about the transaction and the risk about the workspace get their answer or go, and the number of crates of the target becomes 18. The mitigation of the risk about Rust that is hard to change no longer names warnings as errors. A table of the transitional structures of decision 8 with the change that removes each.|

Sections 6 and 12 stay as they are. The runtime view already shows the event with a refusal between Roster and Access, and no term changes its meaning. Outside `docs/arc42/`, the [installation guide](../../../../docs/operating/installation.md) names the right to create a schema.

## Risks / Trade-offs

- [The transaction type does not stay opaque without lifetimes in the application] → The first task group proves it on one use case before the rest is built, and decision 2 names the fallback.
- [A receiver forgets a table, and the deletion of a member fails in production] → The foreign key makes it fail in the tests first. One test deletes a member that has a row in every table that references it.
- [The check for the last organizer changes its locks and lets two revocations pass] → `two_concurrent_revocations_leave_one_organizer` stays and runs against the new code. A second test does the same for two deactivations.
- [The view hides a write of the old code to a table of Roster] → The structure check fails on a write through the view outside the tests.
- [The translating layer grows rules] → It may only call, merge and translate. The code review of the change reads it against decision 4.
- [The build of six crates is much slower] → The measurement of decision 11. The number of crates per context is the first thing to reduce, as section 11 says.
- [The inbound adapter and a later caller check a mail address differently] → The inbound adapter of Roster holds the one function that parses an address with the mail library, and the caller of the command without an organizer uses it too.
- [The change is large for one pull request] → The task groups build on each other and each leaves a state that passes every check, so the commits follow the groups.

## Migration Plan

The migration of the database moves forward only, as every migration of Adunata does. Going back means restoring a backup. Adunata gives no guarantee for the compatibility of the schema yet.

1. Workspace and build first, with no change of behavior.
2. The spike of decision 2 on one use case.
3. Domain, application and adapters of Roster with the migration of the database.
4. The old code moves to the use cases, and the transitional structures appear.
5. The checks of the structure, the documentation and the measurement.

## Open Questions

- Which limit holds for the duration of the build. The measurement of this change is its basis, and the decision comes before a second context starts.
- Whether the API offers the organizer role as a resource of its own. The change that moves Access decides it.
- How the client shows the identifier of a technical error. A change of the client decides it.
