# Design

## Context

See `proposal.md` for the motivation. Three facts of the current state shape the approach.

- The server is one crate. Each feature module is one file with routes, rules and SQL. Nine modules form one dependency cycle, and with the module `api` there are fourteen.
- The quality goals in `docs/arc42/01-introduction-and-goals.md` are operability, data protection and security, accessibility, localization and efficiency. The section on quality requirements holds one scenario for changeability, which covers the API.
- ADR 0007 says that the modules restrict no direction of a dependency.

The source of every decision below is Gernot Starke, "Effektive Softwarearchitekturen", 10th edition, cited as Starke with section and page. Where the book and a rule of the project differ, the book wins. The book itself asks to use a pattern only where it is needed and to weigh a principle against the requirements (Starke 4.1.2, p. 51, and 4.4, p. 88), so each deviation from the book below names its reason.

Adunata has no stable release yet and promises no compatible database schema between versions. The design spends no effort on data migration paths.

## Goals / Non-Goals

**Goals:**

- A target architecture of the server that follows the method of the book from the quality goals down to the checks of the build.
- Architecture documentation that describes this target and says which part of the code already follows it.
- Rules for the skill `arc42` and for Rust that match the target.

**Non-Goals:**

- Any change of code, of the API or of a setting.
- A cut of the client by context. The client is the part of the presentation that runs in the browser (Starke 4.4.1, p. 90). It stays cut by route.
- Scalability beyond one ensemble per instance, a change of the database product and reuse of parts outside Adunata. The book asks to limit the directions in which a system must be flexible (Starke 4.2.2, p. 78).
- Distribution into several processes. Operability has the first rank, and the book advises to avoid distribution (Starke 7.4.3, p. 225).

## Decisions

Each decision ends with a judgement whether it needs a record. A decision needs one when no section of the architecture documentation holds its subject or when it changes an existing record (Starke 5.4.7, p. 148 and p. 149).

### 1. Two new quality goals and their rank

The quality model of the book is ISO 25010 (Starke 3.5, figure 3.2, p. 42). Walking its nine characteristics against the current goals shows two gaps.

|Rank|Goal|State|
|-|-|-|
|1|Operability|unchanged|
|2|Data protection and security|unchanged|
|3|Reliability|new|
|4|Maintainability|new, with the sub-characteristics modularity, modifiability, testability and analysability|
|5|Accessibility|unchanged|
|6|Localization|unchanged|
|7|Efficiency|unchanged|

Reliability ranks above maintainability. Separate contexts suggest separate transactions, while an action that touches several contexts must happen completely or not at all. The rank settles this conflict. Maintainability ranks above efficiency, because more abstraction costs performance (Starke 4.2.2, p. 76 and p. 77).

Reusability, the fifth sub-characteristic of maintainability, gets no scenario. Adunata is one product, and the book warns against flexibility without a need (Starke 4.1.1, p. 50). Functional suitability stays in the specs. Safety does not apply.

Each scenario names an event, a response and a metric (Starke 3.5, figure 3.3, p. 43) and a priority (Starke 4.2.2, table 4.2, p. 74). The metrics count building blocks instead of person days, because coding agents write most of the code.

|No.|Characteristic|Event|Response|Metric|Priority|
|-|-|-|-|-|-|
|1|Modularity|Someone adds a dependency in a forbidden direction or a cycle.|The build fails and names both building blocks.|No cycle and no forbidden dependency in any build|A|
|2|Modularity|A building block of the domain uses the database, HTTP or mail.|The build fails.|No such import in the domain|A|
|3|Modularity|A context reads or writes a table that it does not own.|The build fails.|Each table has one owner, no access by another context|A|
|4|Modifiability|A rule of the domain changes, such as the deadline for responses.|The change lies in one building block of the domain.|One building block changed, no adapter changed|A|
|5|Modifiability|A context gets a new action.|No other context changes.|One context touched|A|
|6|Modifiability|An operator needs another way of delivery or of sign-in.|A new adapter appears.|No change in the domain|B|
|7|Modifiability|The structure of a table changes.|Only its owner changes.|One context touched|B|
|8|Testability|A rule has a defect.|A unit test without I/O shows it.|The test runs without a service in less than one second|A|
|9|Testability|The course of an action is tested.|The test replaces the ports and needs no PostgreSQL.|Every test of domain and use cases runs without a service|A|
|10|Analysability|A coding agent looks for the place of a rule.|The building block view leads to one building block.|Names in documentation and code are equal, checked in the build|A|
|11|Analysability|The maintainer reviews the structure of a change.|The path of each file shows its context and its ring.|No look into the file needed|B|
|12|Analysability|A new context or building block appears.|It has the same inner structure as every other one.|No deviation, checked in the build|B|
|13|Modifiability|A major version of the web framework or of the database library appears.|Only adapters change.|No change in the domain|A|
|14|Modifiability|A page gets a new layout.|Only the folder of its route in the client changes.|No change in the server|B|
|15|Analysability|A reader asks why a rule of the structure holds.|The documentation names the decision, its reason and the rejected alternatives.|Each rule of the structure has one such place|B|
|16|Conceptual integrity|A new building block needs error handling, a transaction, persistence or logging.|It uses the one documented concept.|No second solution for the same task|A|
|17|Reliability|A technical error occurs in the middle of an action.|The action changes nothing. The log holds one entry with an identifier. The person sees only the identifier.|No partial change and no error without a log entry|A|
|18|Reliability|Two people change the same data at the same time.|The result equals one of the two orders.|No lost change|A|
|19|Compatibility|A mail program or a calendar reads what Adunata sends.|The output follows the standard.|Checked against the standard in the build|B|
|20|Reliability|Two use cases change the same aggregates at the same time.|Both lock in one order.|Neither blocks the other for good|A|

No record. Sections 1 and 10 of the architecture documentation hold goals and scenarios.

### 2. Five bounded contexts

The book starts a design with the structure of the domain and keeps this model free of technical aspects (Starke 4.2.1, p. 67). Inside a bounded context each term has one meaning (Starke 4.2.1, p. 68). The source of the cut is the glossary and the specs, not the modules of today.

|Context|Subject|Terms of the glossary|Kind|
|-|-|-|-|
|Roster|Who belongs to the ensemble|Member, section, active and inactive|supporting|
|Planning|What takes place when|Gathering, project, places, deadline for responses, cancellation|supporting|
|Participation|Who comes when and how|Invitation, response, line-up, asked member, taken out, personal link, link to a project, reminder|core domain|
|Access|Who may organize|Organizer role, sign-in link, organizer session, first organizer|generic|
|Delivery|How a message reaches its recipient|Outbox, mail, mail confinement|generic|

The member passes the test that the book applies to its customer (Starke 4.2.1, p. 70 and p. 71). In Roster a member is a person with name, address, language, section and state. In Participation a member is someone who stands at a gathering. In Access a member is someone who may sign in. In Delivery a member is a recipient. Each context has its own model of the member.

Planning and Participation are two contexts. A project in Planning is a collection of gatherings, and a project in Participation is a line-up. The price is that a gathering that joins a project changes both contexts in one action. The alternative was one context for both, which is simpler and would hold about two thirds of the code.

The organizer role belongs to Access. The glossary defines it as the right to use organizer functions, no gathering and no project has an organizer of its own, and Roster needs the role for no rule of its own. The responsibility of Access then needs no "and", which is the test of the book for mixed concerns (Starke 4.1.2.3, p. 54). The alternative was the role as a property of the member in Roster, which keeps the rule "at least one active organizer" inside one aggregate. With the role in Access, Roster announces that a member is about to be deactivated or deleted, and Access refuses when that member is the last active organizer.

Retention, the calendar file, localization, configuration and health are no contexts. Retention is a rule of data protection that each context carries out for its own data. The calendar file is a representation for other programs.

No record. The cut is a structure of building blocks, which section 5 documents.

### 3. Context map

```mermaid
flowchart TD
    Participation --> Planning
    Participation --> Roster
    Access --> Roster
    Participation --> Delivery
    Access --> Delivery
```

An arrow points from the context that uses to the context that offers. The map has no cycle (Starke 4.1.2.7, p. 56).

|User|Supplier|Relation|
|-|-|-|
|Participation|Planning|Customer and supplier|
|Participation|Roster|Customer and supplier|
|Access|Roster|Conformist|
|Participation, Access|Delivery|Open host service|

The names of the relations are the integration strategies of figure 4.12 (Starke 4.2.1, p. 68). The book names them without a definition and points to Evans.

Access is a conformist. It takes the identifier and the active state of a member as Roster defines them and has no wish that Roster follows. Its adapter still keeps the types of Roster out of the domain of Access.

Roster and Planning know no other context. They announce what happened as a domain event (Starke 4.2.1, p. 69). Participation and Access receive these events. Delivery uses no other context and receives one event of Roster, a member about to be deleted, if the outbox keeps the recipient member. Planning sends no mail. The mail about a cancelled or deleted gathering goes to members that only Participation knows, so Participation sends it when the event arrives.

The shared kernel is small and holds only the identifiers of member, gathering and project. An identifier means the same in every context. The alternative was an identifier type per context with a translation in every adapter, which adds code without a benefit.

No record. The context map is a structure of building blocks, which section 5 documents.

### 4. Tactical model

The tactical building blocks are those of figure 4.14 (Starke 4.2.1, p. 69 and p. 70).

- An entity has an identity that never changes and a life cycle. A value object has no identity and describes the state of another object. It may consist of value objects and never of entities.
- An aggregate holds the entities and value objects that always change together. Its root is one entity. The root is the only entry into the aggregate and controls the life cycle of everything inside. An object outside holds a reference only to the root, which here is its identifier.

|Context|Aggregate and its root entity|Further entities inside|Value objects inside|
|-|-|-|-|
|Roster|Member|none|Names, mail address, language, state, reference to a section|
|Roster|Section|none|Name, place in the order|
|Planning|Gathering|none|Title, span of days, places, description, deadline, cancelled|
|Planning|Project|none|Name, description, references to gatherings|
|Participation|Invitation|Personal link, which is issued, replaced, revoked and expires|References to member and gathering, notified, taken out, response with status, period of presence, beds, car and comment|
|Participation|Line-up, one per project|Member of the line-up, asked member, link to the project|Declines of an asked member, reference to the project|
|Access|Organizer role, one per member|none|Reference to the member|
|Access|Sign-in link|none|Secret, time of expiry|
|Access|Organizer session|none|Secret, time of expiry|
|Delivery|Mail of the outbox|none|Recipient, content, state of the delivery|

- A response is a value object. It has no identity besides its invitation, and a new answer replaces it as a whole.
- One domain service places a line-up at the gatherings of its project. This rule joins line-up and invitation and belongs to neither root.
- Domain events are a cancelled gathering, a deleted gathering, a gathering that joined or left a project, a deleted project, a member about to be deactivated, a member about to be deleted and a member who became active again.
- Each aggregate has one repository. A repository loads and stores whole aggregates through their root and never an inner entity alone.
- Figure 4.14 also names factories. An aggregate here is created by a function of its root that checks every rule of creation. A factory as a building block of its own appears only where creating an aggregate needs data that the root does not hold.

The cut of the aggregates is a first draft from the glossary. The change that builds a context checks it against the specs of that context and corrects this table.

No record. The tactical model is the inner structure of building blocks, which section 5 documents.

### 5. Ports and adapters inside each context

The style follows from the scenarios (Starke 4.2.2, p. 74). The book names two criteria for ports and adapters (Starke 4.4.2, p. 93). Both hold. The structures of the domain live long, which scenario 13 states, and the domain needs high test coverage, which scenarios 8 and 9 state.

Each context has four rings (Starke 4.4.2, figure 4.23, p. 92). Source code dependencies always point inward (Starke 4.4.2, p. 91).

|Ring|Content|Knows|
|-|-|-|
|Domain|Aggregates with their entities and value objects, domain services, domain events|nothing|
|Application|One use case per action, and the secondary ports as traits|the domain|
|Adapters|Inbound adapters call use cases. Outbound adapters implement ports.|application and domain|
|Frameworks|The web framework, the database library, the mail library|not applicable|

- A primary port is a function of a use case. A secondary port is a trait that the infrastructure implements and that a mock implements in a test (Starke 4.4.2, p. 93).
- Commands and queries are separate use cases, which is the first step of CQRS. Both use the same database, which the book calls the simplest case (Starke 4.4.9, p. 108). There are no tables only for reading and no event sourcing.
- The binary is the outermost building block. It reads the configuration and gives each port its adapter.

Rejected alternatives:

- Plain layers. Domain logic leaks into application and presentation, and details of persistence enter the domain (Starke 4.4.1, p. 90 and p. 91). That breaks scenarios 2 and 4.
- Several services. See the non-goals.
- A store without a trait, as issue #408 sketched. Testability would then come only from rules without I/O, and scenario 9 would not hold.

The price is more files per action and one port per aggregate. The book names it. A pattern adds abstractions (Starke 4.4, p. 88), and more indirection lowers comprehensibility (Starke 4.2.2, p. 77).

No record. The rings hold for every context, which section 8 documents as a concept.

### 6. How contexts connect

- Domain and application of a context never know another context. Only an adapter crosses the border, and only in the direction of the context map.
- The context that needs something defines a port for it in its own words. Its adapter implements the port, calls a use case of the supplier and translates into the own model.
- Participation stores only the identifier of a member and asks Roster for names and sections through its port. The port answers for many members in one call. The alternative was an own copy of the names that events keep current, which is closer to the advice that each context stores the data it needs (Starke 4.2.1, p. 71). Data protection has the second rank, and personal data in one place can be deleted reliably.
- A domain event takes effect at once and in the transaction of the use case that raised it. A receiver that refuses makes the whole action fail. The alternative was a later delivery through a queue, which couples the contexts less and leaves them in disagreement for a time (Starke 4.4.4, p. 100 and p. 101). Reliability ranks above maintainability, and the rule for the last organizer needs the refusal.
- The context that raises a domain event defines a port for it in its application ring and names no receiver. An adapter of each notified context implements the port and calls a use case of its own context. The binary gives the port every such adapter. A refusal travels back through the port as an error of the domain.
- A list that shows data of two contexts, such as the gatherings with their count of answers, is a query of the context that may use the other one, here Participation. Its port answers for many entries in one call. The alternatives were a dependency from Planning to Participation, which closes a cycle (Starke 4.1.2, p. 56), and a layer in the binary that joins two read models, which puts knowledge of two models outside every context.

No record, because section 8 documents how contexts connect. The single transaction is part of decision 8.

### 7. Cross-cutting concepts

The book asks to keep its table 7.1 as a checklist and to extend it (Starke 7, p. 184 and p. 185). Each line below becomes one concept in section 8 of the architecture documentation.

|Topic|Concept|Source|
|-|-|-|
|Context|Every context has the four rings of decision 5. This structure is described once and not per context.|Starke 5.4.6, figures 5.13 and 5.14, p. 147 and p. 148|
|Persistence|One repository per aggregate as a port. The adapter holds SQL written by hand. Queries have ports of their own and return read models, never aggregates.|Starke 4.2.1, p. 70, 4.4.2, p. 93, 7.1, p. 201|
|Ownership of tables|Each context has its own schema in PostgreSQL. Only its adapters name that schema. The alternative was one schema with a prefix per table, which is harder to check.|Starke 4.1.2.1, p. 53, 4.2.1, p. 71|
|Transactions|One use case is one transaction. It includes every domain event that the use case raises.|Starke 7.1.7, p. 205|
|Business rules|Rules live in the domain as functions of aggregates and domain services. There is no rule engine. A rule about a set, such as the gatherings that take responses, is stated once in the domain. The repository offers a named query for it, the adapter for PostgreSQL writes it in SQL, and a test of the adapter checks the edge cases against the rule of the domain. The alternative was to load everything and filter in the domain.|Starke 7.2.1, p. 208 and p. 209, 7.2.3, p. 212 and p. 213|
|Error handling|Three categories. An error of the domain has a type per rule, and the person gets a code and can correct. An error of format or syntax arises in an inbound adapter or a value object and is refused with a code per field. A technical error arises in an outbound adapter. The domain does not handle it, the use case ends and the transaction rolls back. One central place in the binary stands around every inbound adapter, receives the error as a return value, writes the log entry and gives the person only a unique identifier.|Starke 7.9.2, p. 254 to p. 256, 7.9.3, p. 257|
|Logging|The domain writes no log. The binary logs each action once, with the name of the use case that the inbound adapter called, its outcome and the identifier of an error, without personal data.|Starke 7.1.7, p. 204, 7.8.2, p. 251|
|Validation|A value object checks itself when it is created. The inbound adapter turns input into value objects. The client checks the same before.|Starke 7, table 7.1, p. 185|
|Authorization|A use case for organizers takes a value that only Access can issue. The compiler then proves that the check happened. The command that grants the role and the start that makes sure the first organizer exists have no session, so Access offers a use case of its own for each, which only the binary calls. The alternative was a check only in the inbound adapter, which a second adapter such as a background job can forget.|Starke 7.7, p. 240|
|Secrets and sessions|A secret is a value object and is stored only as a hash. Sessions belong to Access.|Starke 7.7.4, p. 248 and p. 249|
|Mail content|The sending context builds subject and body in an adapter of its own and hands the finished message to Delivery. The alternative was that Delivery holds every template, which makes Delivery know Participation and adds a cycle to the context map.|decision 3|
|Configuration|The binary reads the configuration once and passes values on. The domain receives values, never an environment variable.|Starke 4.1.2.8, p. 62|
|Background work|A background job is an inbound adapter. A timer calls use cases, such as delivering the outbox.|Starke 7, table 7.1|
|Concurrency|A repository loads an aggregate for a change and locks it. The order of locks is defined once and holds for every use case. It is the project, then its gatherings in ascending order of their identifier, then invitations. Several projects are locked in ascending order of their identifier. A use case that changes one gathering first takes a shared lock on the projects of that gathering. A rule about a set, such as the last active organizer, locks every element of the set in its own context. Access then asks Roster which of these members are active and leaves out the member that the event names, because Roster has not stored its change yet.|scenarios 18 and 20|
|Time|A port for the clock. The time zone of the instance is a value.|scenarios 8 and 9|
|Retention|Each context has a use case that deletes what has expired among its own data. One timer calls all of them.|decision 2|
|Testing|Unit tests without I/O for the domain. Tests with mocks of the ports for use cases. Tests against PostgreSQL for adapters. Checks of the build for the structure.|Starke 4.4.2, p. 93, 7.12, p. 274|
|User interface|The client holds no logic of the domain except the doubled check of input.|Starke 7.6.5, p. 237|

Distribution, scalability and cloud need no concept.

The identifier on the message for a technical error and the log entry for each use case are behavior that people and operators notice. The changes that build the error concept carry the deltas for the specs `user-interface` and `service-operation`.

No record, because each line is a concept of section 8. The schema per context is part of decision 8.

### 8. One process, one database and one transaction for all contexts

This decision gets a record, because it changes the record ADR 0007. An operator runs one process and one database, sees one schema per context in that database, and a running instance completes an action that touches several contexts completely or not at all. It becomes a record that supersedes ADR 0007. Draft:

> # ADR 0028: One process and one database for all contexts
>
> ## Context
>
> Ensembles host Adunata themselves, often without operations experience. At most about 10 people use one instance at the same time. Each additional process or service adds work for every operator.
>
> The server consists of bounded contexts, which the building block view describes. Separate contexts could run as separate processes, could each own a database and could each commit on their own. An action such as a gathering that joins a project changes data of two contexts. Reliability ranks above maintainability among the quality goals.
>
> ## Decision
>
> We will run all contexts in one process. We will keep the data of all contexts in one PostgreSQL database, with one schema per context. We will run each action in one transaction, also when it changes data of several contexts.
>
> We considered separate services per context, which add deployment and operations work without a benefit at this scale. We considered a transaction per context with a later exchange of events, which leaves the contexts in disagreement for a time and cannot refuse an action that another context forbids.
>
> ## Status
>
> Accepted. Supersedes ADR 0007, as a link.
>
> ## Consequences
>
> Operators run one process and back up one database. An action either changes every context it touches or none. The database user of Adunata needs the right to create schemas in its database.
>
> Whether one transaction can pass through the ports of several contexts without much code is not proven yet. If the first context that is built shows that it cannot, a new record supersedes this one.
>
> The contexts are coupled at run time through the shared transaction. A slow or failing part of one context delays or fails the whole action.
>
> The structure of the code inside the process is no part of this record. The building block view and the cross-cutting concepts describe it, each as a link.

ADR 0007 gets the status "Superseded by ADR 0028" and no other change. The number 0028 holds if no other record takes it first.

### 9. Where a decision is documented

The book assigns each decision a place (Starke 5.4.7, p. 148 and p. 149).

|Kind of decision|Place|
|-|-|
|An external interface|Context and scope|
|Structure and dependencies of building blocks|Building block view, and the runtime view for what happens over time|
|Holds for several building blocks, or the choice of a technology|Cross-cutting concept|
|Fulfils an essential quality goal|Solution strategy|
|Fits none of these places, or changes an existing record|Decision record|

ADR 0001 asks for a record for almost every decision, so ADR 0029 supersedes it with the rule of the book. Decisions 1 to 7 therefore live in the architecture documentation, each with its reason and its rejected alternatives (Starke 5.3, p. 130).

This decision gets a record, because it changes the record ADR 0001. ADR 0029 holds it.

### 10. Enforcement in the build

The book asks to enforce the architecture (Starke 8.6.2, p. 289), to measure dependencies in every build (Starke 6, p. 180) and names fitness functions for it (Starke 7.12, p. 274). It says nothing about Rust. The means below are a choice of this design.

- The server becomes a Cargo workspace. Each context has three crates, one per ring, named `<context>-domain`, `<context>-application` and `<context>-adapters`. The shared kernel is the crate `kernel`. The binary stays `adunata`. That makes 17 crates.
- Cargo refuses a cycle between crates, which enforces the half of scenario 1 about cycles. A domain crate that lists no infrastructure library cannot import one, which enforces scenario 2. The compiler checks both.
- Cargo accepts a dependency without a cycle that the rules forbid, such as a domain crate of one context on a domain crate of another. A check of the build therefore compares the dependencies between the crates of the workspace with the allowed ones, which enforces the other half of scenario 1. The change that creates the workspace chooses the means.
- Rejected: two crates per context, which leaves the direction between domain and application unchecked. Rejected as the only means: one crate with a library for architecture tests or an own program that reads imports. Such a tool reads imports from the source text. Two counts of the current dependencies made that way came to nine and to ten mutual pairs.
- A library for architecture tests may still cover what crates cannot express, such as a rule inside one crate. Candidates are `archrules`, `rust_arkitect`, `archunit` and `cargo-pup`. The change that first needs such a rule judges them by fit, maintenance and license.
- Nothing stops a change from adding an infrastructure library to the manifest of a domain or application crate, and the build would pass. A check of the build therefore allows the web framework, the database library and the mail library only as dependencies of adapter crates and of the binary. The first choice is `cargo deny`, which already runs in the target `lint`. If it cannot express the rule, the manifests of the domain and application crates join `human_paths` of the software factory, so that a person approves each change to them.
- Scenario 3 gets a check that each adapter crate names only the schema of its context.
- Scenarios 8 and 9 get a run of the domain and application crates without a database.
- Scenarios 10 and 12 get a comparison of the crates of the workspace with the table of the building block view.

Metrics follow the advice to watch three to five over time (Starke 6, p. 180): the number of contexts a change touches, the duration of the tests that need no service and the complexity of the code. Test coverage is no metric, because a team then works toward the number (Starke 6, p. 179).

No record. Crates and checks belong to the development environment.

### 11. Strategy of the migration

The book asks to choose the approach first (Starke 8.6.2, p. 288 and p. 289) and names the maxims to improve iteratively, to prototype an improvement and to verify every change (Starke 8.6.1, p. 288). It calls every refactoring without effective automated tests risky (Starke 8.6.2, p. 289).

- The migration replaces the old structure step by step. A context appears next to the old code, takes over its tasks, and the old code goes. The alternative was one long branch with one switch at the end, on which the rework runs behind every new feature.
- Issue #345 comes first, because it repairs tests that cannot fail.
- Roster is the first context and the prototype. It is small and needs every part: aggregate, repository, use case, HTTP adapter, domain event and transaction.
- The server gets no new feature while the migration runs. The change that creates the workspace adds this rule to `AGENTS.md`, and the change that finishes the last context removes it. The alternative was a switch per context, with new code in the new structure as soon as a context is under way and with issues that wait for the context they touch. It keeps features moving and makes the migration more complex than it already is.

No record. The strategy is a plan of work, and section 11 holds the state of the migration.

### 12. The documentation shows the target from the start

The architecture documentation describes the target architecture as soon as this change lands. A table in the section on risks and technical debt says for each context, for the shared kernel and for the binary whether the code follows the target. Each change of the migration updates the table, and the last one removes it. The alternative was to change the documentation only with each step, which leaves the target in OpenSpec changes, where a coding agent does not look before it writes code.

Text that no longer holds is deleted without a replacement. The book asks for documentation that is correct and current and leaves "complete" out of its list on purpose (Starke 5.2, p. 128 and p. 129).

No record. It is a rule of the documentation, which `AGENTS.md` holds.

### 13. Build with Nix

The flake builds `server/` as one crate today. The book counts build pipelines and automated tests among the concepts (Starke 7.12, p. 274 and p. 275) and says nothing about Nix.

- `server/` stays the root of the Cargo workspace, with one `Cargo.lock`. The flake, Dependabot and the workflow `advisories` all point there. The alternative was the root of the repository.
- The crate decides whether a test needs a service. The tests of the domain and application crates run without PostgreSQL and without Mailpit, and the sandbox of Nix proves that for scenarios 8 and 9. The tests of the adapter crates and of the binary run with the services. The checks keep their names `serverUnitTests` and `serverIntegrationTests`, which the role `builder` of the software factory names. The alternative was to keep the test module name `integration` as the filter.
- The new checks of decision 10 join the existing target `lint` of the flake and the path without Nix in `factory/checks.sh`. The chain of the targets `lint`, `build`, `test` and `integration` stays. The alternative was a target of its own.
- The lints move to the workspace and hold for every crate.
- The workflows under `.github/workflows/` do not change. Everything new is part of the flake target that the job `build` already builds. The alternative was a job of its own for the tests without a service, which needs a second Nix store and more time.
- A pull request that changes only documentation skips the comparison of the building block view with the crates in CI. That comparison then runs only in `factory/checks.sh`, as the link check does today. The alternative was to take the building block view out of the list of documentation paths, which starts the full CI for every change to that file.
- The duration of the build is part of development efficiency, a goal of architecture in the book (Starke 2, p. 13). Today the job `Build (x86_64-linux)` takes about 12 minutes, of which the server compiles for about 2 minutes in each of three passes. The 514 integration tests take 48 seconds and the 224 unit tests 0.03 seconds. The prototype measures the job and `factory/checks.sh` again and derives what one more context adds. A limit for the duration becomes a scenario only after that measurement, and no second context starts before the limit is set. If the duration grows too much, the number of crates per context is the first thing to reduce.
- The share of tests that need no service is expected to rise, because rules and use cases get tests with mocks of the ports. The prototype reports the share for Roster before and after.
- The binary, the release archive, the image and the NixOS module do not change.

No record. The build belongs to the development environment.

### 14. Software factory

The software factory needs one change and gets three more.

- `factory/checks.sh` calls Cargo for one crate on its path without Nix. The change that creates the workspace changes these calls by hand, because the file is a protected path.
- A new role `reviewer-architecture` reviews every job that changes the server against the building block view and the concepts, after the model of `reviewer-ui`. No compiler sees a rule of the domain that sits in an adapter, and the book warns that domain logic leaks into outer layers (Starke 4.4.1, p. 90 and p. 91). The alternative was to rely on the rules of `AGENTS.md` through the existing code review.
- `openspec/config.yaml` gets a rule that a design names the context, the ring and the aggregate or use case that it changes. The new reviewer measures a job against it.
- The software factory records the number of contexts that a job touches and shows it on the dashboard. That is the first metric of decision 10.

The three additions change files of the factory and of the agents. Each is a change of its own, built by hand. This change and the prototype with workspace and Roster are built by hand too, because they change paths that a person must approve.

No record. The software factory belongs to the development environment.

## Affected arc42 sections

|Section|What changes|
|-|-|
|1 Introduction and goals|Seven quality goals in the order of decision 1. A short table of quantities for one instance (Starke 5.5.1, p. 151).|
|4 Solution strategy|The row "Decomposition" names bounded contexts with ports and adapters and links to ADR 0028 and to the building block view. Two new rows say how the architecture reaches reliability and maintainability. The row for efficiency links to ADR 0028 instead of ADR 0007.|
|5 Building block view|Level 1 stays. Level 2 of the server shows the five contexts, the shared kernel and the binary, which is the context map, with the reason for the cut and the rejected alternatives. Level 3 opens only Participation. Each black box names responsibility, interface, place in the source code and open points. The diagram of all modules and the paragraph that explains each cycle are deleted.|
|6 Runtime view|Three scenarios: one use case, one domain event across contexts with a refusal and one technical error. Every other scenario and the locks named per scenario are deleted.|
|8 Cross-cutting concepts|One concept per line of decision 7. The data model across all tables and the sentence that no decision covers reads of foreign tables are deleted. Concepts that the target does not touch stay.|
|9 Architecture decisions|ADR 0028 and ADR 0029 added, ADR 0007 superseded and ADR 0001 partly superseded.|
|10 Quality requirements|The 20 scenarios with a column for the priority, under the headings reliability, maintainability and compatibility. The existing scenario for the API moves under maintainability. Each scenario names its check, or says that the check does not exist yet.|
|11 Risks and technical debt|The table of the migration from decision 12. The risks below. The risk about reads of foreign tables stays for the code of today, and the mitigation "checked module boundaries" is deleted.|
|12 Glossary|The five context names and the terms bounded context, aggregate, entity, value object, domain service, domain event, repository, use case, port and adapter. A column that names the context in which a term holds. "Feature module" and "Technical module" are deleted.|

Section 2 links to ADR 0029 as the convention for records. Sections 3 and 7 do not change.

## Changes to the skill `arc42`

1. Section 1 holds the five to ten most important quality goals (Starke 5.5.1, p. 151).
2. Level 2 of the server shows contexts. The rule that it lists every module of `server/src/main.rs` goes.
3. The inner structure of a context is one concept in section 8 and is never repeated per context.
4. Section 5 uses two kinds of arrows with a legend, "uses" and "is notified by" (Starke 5.4.2, p. 142).
5. A black box of the server names responsibility, interface, place in the source code and open points (Starke 9.2, p. 323 to p. 327). A block of level 1 or of the client names responsibility and interface.
6. A diagram has about a dozen elements at most, and its names equal those of the code (Starke 5.3, p. 133).
7. The table of decision 9 says where a decision is documented.
8. The runtime view holds few scenarios, those that are essential or especially complex (Starke 5.4.4, p. 145).
9. What no longer holds is deleted without a replacement.
10. The glossary names the context of each term. `client` and `architecture` stand for a term outside the contexts, and `all` for a term that holds everywhere.
11. The rule of section 2 for a chosen condition points to the table of decision 9.
12. The table of updates sends a decision to the place that the table of decision 9 names, and to section 9 only when a record is written or superseded.
13. A scenario without a check names its priority, which orders the work on the checks (Starke 4.2.2, table 4.2, p. 74).
14. The checklist asks for the four parts only from a black box of the server.

## Changes to the rules for Rust in `AGENTS.md`

- A secondary port is a trait, also with one implementation in production, because a mock in a test is its second one. Every other trait still needs two real implementations.
- A new rule names crates and rings: a crate of the domain or of the application depends on no crate of another context and on no infrastructure library, and only an adapter crate crosses the border of a context.
- The rule about modules and their visibility stays for code that does not follow the target yet, and says so. Without it the code of today would have no rule until its context is migrated. The change that finishes the last context deletes it.

## Risks / Trade-offs

|Risk or trade-off|Mitigation|
|-|-|
|One transaction has to pass through the ports of several contexts while the domain knows no database. Whether Rust allows this without much code is open.|The prototype with Roster answers it before any other context starts.|
|Lists that show data of two contexts, such as names from Roster or gatherings from Planning next to answers, need calls across a port.|The port answers for many entries in one call.|
|A domain event with a refusal is a course of action that the code does not show at first sight.|Each event is an arrow "is notified by" in the building block view.|
|Locks across several contexts can block each other.|The concept for the order of locks. No check exists yet.|
|The server gets no new feature until the migration is done.|Accepted. The migration moves context by context without a pause between them.|
|A workspace of 17 crates links up to 17 test binaries, which may lengthen the build in CI and the gate of the software factory.|The measurement of decision 13 after the prototype, before a second context starts.|
|The tests of today secure the migration, and some of them cannot fail.|Issue #345 first.|
|The documentation describes a target that the code does not follow yet.|The table of decision 12 names the state per context.|
|Ports for persistence add code to every action.|Accepted for scenarios 8 and 9.|
|A rule about a set exists in the domain and in SQL.|The test of the adapter named in decision 7.|

## Open Questions

None of these changes this change, which only writes documentation.

- Whether the build with Nix and crane and the license checks handle a workspace of 17 crates without extra work. The change that creates the workspace answers it.
- Which means checks that an adapter crate names only its own schema. The change that builds the first context answers it.
- Whether a library for architecture tests is worth a dependency next to the crates. See decision 10.
- Whether a foreign key may cross the schemas of two contexts. The architecture documentation names it as open under the ownership of tables. The change that builds the second context needs the answer.
- Which building block obtains the value that proves the organizer check, and where its type lives. A use case of Roster or Participation takes the value, yet neither context may depend on Access. The building block view names it as an open point of Access. The prototype needs the answer.
- Whether Delivery sends a waiting mail to the address that the member has at the time of sending, as the code does today. The building block view names it as an open point of Delivery. The change that builds Delivery needs the answer.
- How a sending context finds its waiting mails again, to withdraw them or to show their state per invitation. A key that Delivery returns when a message is queued is the candidate. The building block view names it as an open point of Delivery. The change that builds Delivery needs the answer.
- Where the line-up, the members and the organizer roles stand in the order of locks. The concurrency concept names it as open. The change that builds Participation needs the answer.
- Which use cases of Roster Access calls to create or reactivate a member for the first organizer and for the command that grants the role, and how that passes the organizer check. The building block view names it as an open point of Access. The prototype needs the answer.
- Which aggregate the retention of a line-up and the join of a gathering both lock. The retention concept names it as open. The change that builds Participation needs the answer.
- Where localization, the creation and hashing of secrets and the types of a field error live, which the adapters of several contexts need. The building block view names it as an open point of the binary. The prototype needs the answer.
- Which limit holds for the duration of the build in CI and of `factory/checks.sh`. The measurement of the prototype answers it. See decision 13.
- Whether `cargo deny` can restrict a library to named crates. The change that creates the workspace answers it. See decision 10.
