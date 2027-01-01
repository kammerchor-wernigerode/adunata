# Building block view

## Whitebox overall system

Adunata has two building blocks, the client and the server. The diagram shows them and their one dependency. In every diagram of this section a box inside another box is a part of it. A solid arrow means that a block depends on the public interface of the block it points to. Where a diagram has another kind of arrow, its legend names it. The diagrams show no data flow. The [runtime view](06-runtime-view.md) shows what the blocks exchange. The [deployment view](07-deployment-view.md) shows where they run.

```mermaid
flowchart LR
  subgraph adunata[Adunata]
    client[Client]
    server[Server]
  end
  client --> server
```

### Motivation

The split follows [ADR 0003](../decisions/0003-single-page-client-with-api.md). The client holds everything that people see and operate. The server holds every rule and all data. The client therefore decides nothing that the server does not check again. The client depends on the server. The server knows nothing about the client except its built files, which it embeds, and the paths of the pages that its mails link to.

### Contained building blocks

|Building block|Responsibility|Interface|
|-|-|-|
|Client|Renders the pages in the browser, validates forms and sends what people enter to the server.|The pages under the public URL.|
|Server|Checks and stores what the client sends, sends mail and serves the files of the client.|The API under `/api` and the commands of the binary, which the [installation guide](../operating/installation.md#commands) lists.|

### Important interfaces

The API is the only interface between client and server. The server describes it as one OpenAPI document, which the repository tracks as [`client/openapi.json`](../../client/openapi.json). The client calls the API through code that Orval generates from this document. Every generated call passes through one request function of the client, which the [white box of the client](#white-box-client) describes. Two places send their request by hand, which are the loading of a catalog and the download of the CSV file of the overview. One test fails when the document differs from the server. A second check fails when the generated code differs from the document.

## Level 2

### White box server

The server is cut into five bounded contexts, a shared kernel, three technical building blocks and a binary. All contexts run in one process, share one database and complete an action in one transaction, as [ADR 0028](../decisions/0028-one-process-and-one-database-for-all-contexts.md) records. The inner structure that every context shares is described once in [Structure of a context](08-cross-cutting-concepts.md#structure-of-a-context).

The diagram shows the contexts as the context map. A solid arrow points from the context that uses to the context that offers. A dashed arrow points from the context that is notified to the context that raises the domain event. Every context also uses the shared kernel and the technical building blocks use case and web, and the binary wires every context. The diagram leaves out these arrows.

```mermaid
flowchart TB
  subgraph serverBox[Server]
    roster[Roster]
    planning[Planning]
    participation[Participation]
    access[Access]
    delivery[Delivery]
    kernel[Shared kernel]
    useCase[Use case]
    web[Web]
    testSupport[Test support]
    binary[Binary]
  end
  participation --> planning
  participation --> roster
  access --> roster
  participation --> delivery
  access --> delivery
  participation -.-> planning
  participation -.-> roster
  access -.-> roster
  delivery -.-> roster
```

|Arrow|Meaning|
|-|-|
|Solid|The context at the tail uses the use cases of the context at the head.|
|Dashed|The context at the tail is notified by the context at the head through a domain event.|

The elements are the five contexts Roster, Planning, Participation, Access and Delivery, the shared kernel, the technical building blocks use case, web and test support and the binary. The solid arrows follow the table of relations below. The dashed arrows are the domain events. Participation is notified by Planning and by Roster. Access is notified by Roster. Delivery is notified by Roster about a member about to be deleted, so that it deletes every mail of that member, and about a member whose name or address changed, so that it corrects the mails that wait. Access and Participation are notified by Roster about a member with a new address, so that they stop the links that went to the old one. The solid arrows hold no cycle.

The technical building block [web](#web) holds what the HTTP adapters of all contexts share. It belongs to no context and knows none, so only adapter crates and the binary use it. The technical building block [use case](#use-case) holds what the application rings of all contexts share. It knows no context either. Application crates, adapter crates and the binary use it. The technical building block [test support](#test-support) holds what the tests of several crates share. Only the tests of adapter crates and of the binary use it.

#### Reason for the cut

The cut follows the structure of the domain, which the [glossary](12-glossary.md) and the specs describe, and not the modules of the code. Inside a context each term has one meaning. A member is a person with a name, an address, a language, a section, a [sheet music form](12-glossary.md) and a state in Roster. In Participation a member stands at a gathering. In Access a member may sign in. In Delivery a member is a recipient. Each context has its own model of the member.

|Context|Subject|Kind|
|-|-|-|
|Roster|Who belongs to the ensemble|supporting|
|Planning|What takes place when|supporting|
|Participation|Who comes when and how|core domain|
|Access|Who may organize|generic|
|Delivery|How a message reaches its recipient|generic|

Retention, the calendar file, localization, configuration and health are no contexts. Retention is a rule of data protection that each context carries out for its own data. The calendar file is a representation for other programs.

Two decisions shape the cut.

- Planning and Participation are two contexts. A project in Planning is a collection of gatherings. A project in Participation is a line-up. The price is that a gathering that joins a project changes both contexts in one action. The alternative was one context for both. It is simpler and would hold about two thirds of the code, which hides the core domain inside it.
- The organizer role belongs to Access. It is the right to use organizer functions, no gathering and no project has an organizer of its own, and Roster needs the role for no rule of its own. The responsibility of Access then needs no "and". The alternative was the role as a property of the member in Roster, which keeps the rule "at least one active organizer" inside one aggregate. With the role in Access, Roster announces that a member is about to be deactivated or deleted, and Access refuses when that member is the last active organizer.

[How contexts connect](08-cross-cutting-concepts.md#how-contexts-connect) holds the rules for a connection between two contexts, such as what the shared kernel holds and when a domain event takes effect.

#### Relations between contexts

|User|Supplier|Relation|
|-|-|-|
|Participation|Planning|Customer and supplier|
|Participation|Roster|Customer and supplier|
|Access|Roster|Conformist|
|Participation and Access|Delivery|Open host service|

Roster and Planning know no other context and announce what happened as a domain event. Planning sends no mail. The mail about a cancelled or deleted gathering goes to members that only Participation knows, so Participation sends it when the event arrives. The mail about changed days, times, places or marks as [probable](12-glossary.md) follows the same rule. Before Planning announces such a change without a decision of the organizer, it asks through a port of its own how many members a mail would tell, and the binary answers it with the number of Participation. Letting the receiver of the event refuse with the question was rejected, because every use case that raises an event would then have to handle a case that only one event can raise. Access is a conformist. It takes what it reads of a member, such as the identifier and the active state, as Roster defines it and has no wish that Roster follows. Its adapter still keeps the types of Roster out of the domain of Access. The table shows who uses whom. The event about a gathering about to be cancelled announces only the attempt. Planning raises it before it locks the gathering for a cancellation and for every deletion, so a receiver cannot conclude that a cancellation follows. A pair that only a domain event connects, such as Delivery and Roster, stands in the table of notifications below. Every other pair of contexts has no relation.

A list that shows data of Planning together with data of Participation, such as the gatherings with their count of answers or a project with the size of its line-up, is a query of Participation. Participation may use Planning, and it reads the gatherings and projects through its port. A dependency from Planning to Participation was rejected, because it closes a cycle. [How contexts connect](08-cross-cutting-concepts.md#how-contexts-connect) holds the rule.

|Notified context|Raising context|Events|
|-|-|-|
|Participation|Planning|A gathering about to be cancelled, a cancelled gathering, a gathering about to be deleted, a gathering whose projects changed, a gathering whose days, times, places or marks as [probable](12-glossary.md) changed, a project about to be deleted|
|Participation|Roster|A member about to be deleted, a member who became active again, a member with a new address|
|Access|Roster|A member about to be deactivated, a member about to be deleted, a member with a new address, a member who became inactive|
|Delivery|Roster|A member about to be deleted, a member whose name or address changed|

#### Place in the source code

Each context has one folder under `server/` with one crate per ring. For a context `<context>` the crates are `<context>-domain`, `<context>-application` and `<context>-adapters` in the folders `server/<context>/domain`, `server/<context>/application` and `server/<context>/adapters`. The shared kernel is `server/kernel`. The technical building blocks are `server/use-case`, `server/web` and the crates in `server/support/`. The binary is the crate `adunata` in `server/`. `dev/structure.py` compares the crates with the places that the black boxes name.

The folder `server/support/` holds technical help that says nothing about a ring or a context. Each kind of help is a crate and a building block of its own, named after its content, such as `support-testing` in `server/support/testing`. So a rule can hold for one kind of help, for example that only tests use it. One crate for all help was rejected, because the helpers of the tests, which create and drop databases, could then reach the server. What the rings of several contexts share does not belong there. It lives in the shared kernel, in use case or in web.

#### Roster

|Part|Content|
|-|-|
|Responsibility|Keeps the people who belong to the ensemble and the sections they stand in.|
|Interface|Use cases to keep members and sections, to read them in an order that the caller names, to read the stored data of one member, to hold members against their deletion and to read members under a lock that a change of their data waits for, and the domain events about a member who leaves, returns or gets another name or address. A port asks how many links of a member a new address stops, and the binary answers it with the numbers of Access and Participation.|
|Place in the source code|`server/roster/`|
|Open points|None.|

#### Planning

|Part|Content|
|-|-|
|Responsibility|Keeps what takes place when, which means gatherings and the projects that collect them.|
|Interface|Use cases to keep gatherings and projects and to read them, to hold them under a lock for a context that writes data about them and to find those that ended before a day, and the domain events about a gathering that is about to be cancelled, that changes its state, its projects or its days, times, places or marks as probable and about a project about to be deleted. A port asks how many members a mail about a changed gathering would tell, and the binary answers it with the number of Participation.|
|Place in the source code|`server/planning/`|
|Open points|None.|

#### Participation

|Part|Content|
|-|-|
|Responsibility|Decides who is invited to which gathering and keeps their answers.|
|Interface|Use cases to invite, notify, remind, answer and place line-ups and to read the overview, the stored data of one member, the number of links to gatherings and projects that a new address of a member stops and the number of members that a mail about a changed gathering would tell, a use case that sends the due mails about changed gatherings and the use cases that react to the events of Planning and Roster.|
|Place in the source code|`server/participation/`|
|Open points|None.|

#### Access

|Part|Content|
|-|-|
|Responsibility|Decides who may use organizer functions and keeps their sessions.|
|Interface|Use cases to sign in, to sign out, to list, grant or revoke the role and to read the stored data of one member, the check of a session with which the binary issues the proof of each context, the number of unused sign-in links that a new address of a member stops, and the reaction to the events of Roster, which can refuse one.|
|Place in the source code|`server/access/`|
|Open points|None.|

#### Delivery

|Part|Content|
|-|-|
|Responsibility|Brings a finished message to its recipient.|
|Interface|Use cases to queue a message, to withdraw, release or remove messages by the reference that their sender chose, to withdraw them for one member only, to read how far the newest one per reference and member got, to read the stored messages to one member and to deliver the next one, the building blocks for the content of a mail, and the reaction to the events of Roster. It raises no domain event.|
|Place in the source code|`server/delivery/`|
|Open points|None.|

#### Shared kernel

|Part|Content|
|-|-|
|Responsibility|Holds the identifiers of member, gathering and project.|
|Interface|The identifier types.|
|Place in the source code|`server/kernel`|
|Open points|Nothing else may enter the kernel without a decision, because each addition couples every context.|

#### Use case

|Part|Content|
|-|-|
|Responsibility|Holds what the application rings of every context share, which is the opaque technical error, the port for transactions and the commit after a success.|
|Interface|The type of the technical error, the port for transactions and one function that commits a transaction once its use case succeeded.|
|Place in the source code|`server/use-case`|
|Open points|None.|

#### Web

|Part|Content|
|-|-|
|Responsibility|Holds what the HTTP adapters of every context share, which is the field error, its answer with status 422, the codes of errors, the name of a use case in an answer and the secret that a request carries in its header.|
|Interface|Types and functions of the web framework that an adapter returns.|
|Place in the source code|`server/web`|
|Open points|None.|

#### Test support

|Part|Content|
|-|-|
|Responsibility|Holds what the tests of several crates share, which is a database of its own for each test with the migrations of all contexts, the wait for a request that waits for a lock and the settings that lead a test to the services of its checkout.|
|Interface|Functions that create an empty or a migrated database, wait for a lock or read a setting.|
|Place in the source code|`server/support/testing`|
|Open points|None.|

#### Binary

|Part|Content|
|-|-|
|Responsibility|Holds what belongs to no context, which is reading the configuration, storing the [settings that change while Adunata runs](08-cross-cutting-concepts.md#settings-that-change-while-adunata-runs), wiring adapters to ports, serving the client, health, the legal links, the timers for background work, the catalogs, the creation and hashing of secrets, the export of the data of one member and the one place that handles a technical error of a request to the API.|
|Interface|The commands of the binary, which the [installation guide](../operating/installation.md#commands) lists, and the routes of the API that belong to no context.|
|Place in the source code|`server/`. `roster.rs` wires Roster, `planning.rs` wires Planning, `access.rs` gives Access its members, secrets, clock and texts, `participation.rs` gives Participation its suppliers, clock, secrets and texts, `delivery.rs` wires Delivery and holds the timer of its delivery, `settings.rs` reads and stores the settings that change while Adunata runs, `config_command.rs` holds the command `adunata config`, `member_export.rs` puts the export of one member together, `actions.rs` logs each action and handles a technical error, `main.rs`, `api.rs`, `serving.rs`, `client.rs`, `configuration.rs`, `database.rs`, `health.rs` and `legal.rs` hold the rest, `localization.rs` holds the catalogs and `secret.rs` creates and hashes secrets.|
|Open points|None.|

### White box client

The client is a single-page application, see [ADR 0003](../decisions/0003-single-page-client-with-api.md). The folders under [`client/src/`](../../client/src/) are its building blocks. The libraries behind them are in [ADR 0008](../decisions/0008-client-libraries.md) and [ADR 0039](../decisions/0039-zustand-for-client-state-that-outlives-a-page.md).

The building blocks lie on four levels. A block may use the blocks of its own level and of every level below it. It never uses a block of a level above it. The diagram shows the levels from top to bottom. Its arrows are the dependencies between two blocks of the same level. The diagram leaves out the dependencies from one level to a lower one, the dependencies between the shared blocks and the folder `testing`.

```mermaid
flowchart TB
  subgraph clientBox[Client]
    subgraph pages[Pages]
      routes[routes]
      app[app]
    end
    subgraph modules[Domain modules]
      participation[participation]
      planning[planning]
      roster[roster]
      access[access]
    end
    subgraph shared[Shared]
      components[components]
      hooks[hooks]
      lib[lib]
      l10n[l10n]
    end
    generated[api/generated]
  end
  pages ~~~ modules
  modules ~~~ shared
  shared ~~~ generated
  routes --> app
  participation --> roster
```

|Building block|Responsibility|Interface|
|-|-|-|
|`routes`|Holds one folder per page with the code that only this page and the pages below it use. One layout route guards the organizer pages and gives them the wide [frame](12-glossary.md). Another gives the public pages the narrow one. Each route of the organizer area below a destination states the steps of its [breadcrumbs](12-glossary.md).|The pages that the router shows for a path.|
|`app`|Holds the wide frame with the [sidebar](12-glossary.md), or in a narrow room the header with the dialog that opens the navigation, and the narrow frame with its header. It also holds the list of [destinations](12-glossary.md), the [breadcrumbs](12-glossary.md), the footer, the page for a failed request, the page about a fault in the client, the page for an unknown address or a missing record and the one reaction to an ended session. That reaction clears the state with personal data and opens the sign-in page. The sign-out uses it too.|React components and functions.|
|`participation`, `planning`, `roster`, `access`|Each is a [domain module](12-glossary.md). It holds the components, hooks and helpers that belong to one bounded context of the server and that several pages share. `access` also holds how the last session ended and the address that opens after the next sign-in.|React components, React hooks and functions.|
|`components`|Holds the components that belong to no single context, such as the section of a page and the strip of days. The folder `ui` holds the copied shadcn components.|React components.|
|`hooks`|Holds the state that belongs to no single context, such as the state of a submission.|React hooks.|
|`l10n`|Loads the catalog of the chosen language from the server and formats messages and dates.|A provider around the application and a function that translates a message.|
|`lib`|Holds helpers without a user interface that belong to no single context, such as the query client.|Functions.|
|`api/generated`|Calls the API. Orval generates this code and the mocks for tests from the OpenAPI document of the server.|One function per operation, with a query hook for a read and a mutation hook for a write.|
|`testing`|Holds helpers that render the application and answer its requests in a test. It stands outside the levels. Only tests use it. It may use every block and the private files of every route.|Functions.|

Code stays with the page that uses it. A file or a folder with the prefix `-` belongs to the route that holds it, and only that route and the routes below it import it. Code that belongs to one context moves into the domain module of that context once pages of two parts of the route tree use it. The other parts of the same flow move with it, such as the state that the flow keeps. A domain module carries the name of the bounded context of the server that owns the term, so nobody has to decide anew where a term belongs. A page may use several domain modules, because a page often shows the data of several contexts. A file is imported by its own path. A [check](../../CONTRIBUTING.md#tests-and-lints) holds the direction of the levels and the border of a route.

These alternatives were rejected.

- Folders by kind alone, with every shared component in `components`, every hook in `hooks` and every helper in `lib`. Parts that change together then lie in three folders. Nothing shows which of them belong to a context.
- Folders by the size of a component, as atomic design names its levels. They sort by what a component looks like and not by who owns it, and they give no place to hooks and helpers.
- One level for entities and one for features, as Feature-Sliced Design has them. The border between the two is hard to draw. One level for domain code is enough for the size of the client.
- An index file per domain module that exports its parts again. It makes the bundler load a whole module for one part and hides no file from an import by path.

Besides the two places named under [important interfaces](#important-interfaces), only `api/generated` sends requests to the API of the server. Every generated query passes through one function beside `api/generated`, which lets a query fail on an unexpected status, as the concept [State of a source of data](08-cross-cutting-concepts.md#state-of-a-source-of-data) describes. Every generated call passes through a second function there, the request function. It tells `app` about an ended session, as the concept [End of the session](08-cross-cutting-concepts.md#end-of-the-session) describes. Both functions lie there because generated code imports from no level above it. Some pages name a path of the API again to find the cached answers that a change makes stale. A change to the API reaches the client as a change of generated code. The [contract checks](08-cross-cutting-concepts.md#testing) fail until document and code match the server.

## Level 3

### White box Participation

Participation is the core domain and the most complex context. The table lists its aggregates. A root entity is the only entry into its aggregate. The other contexts refer to it by its identifier.

|Aggregate and root entity|Further entities inside|Value objects inside|
|-|-|-|
|Invitation|None|References to member and gathering, hash of the personal link, notified, taken out, response with status, period of presence, beds, car and comment|
|Line-up, one per project|Link of a member to the project, which says whether the member is asked|References to the project, to the members of the line-up and to the shortlisted members, hash of the link, declines of an asked member, gatherings that a mail named and which of them the newest mail named, old links of gatherings that joined|

A response is a value object. It has no identity besides its invitation, and a later answer replaces it as a whole. One domain service places a line-up at the gatherings of its project. This rule joins line-up and invitation and belongs to neither root. The join of a gathering with invited members uses the same service. Participation reacts to the domain events of Planning and Roster listed in the table of notifications above.

A line-up is loaded as a whole and names the members whose rows a change touches, and the repository writes only the differences of these members. Writing every row was rejected, because a deletion of another member or of a gathering at the same time would then bring back rows that name something gone. An aggregate per member of a project was rejected, because the rules about the line-up as a set would then span aggregates.

The line-up also holds the shortlist of its project. A member of a project is shortlisted, asked or in the line-up and never two of these. The methods that ask a member or add one to the line-up take the member off the shortlist, so no use case has to think of it. A change of the shortlist leaves out members who are asked or in the line-up. An aggregate of its own for the shortlist was rejected, because this rule would then span two aggregates and every use case that asks or adds a member would have to load both.

An invitation from the shortlist has a use case and a route of its own beside the ones that ask any member. It asks only the named members who are still shortlisted when it holds the lock of the project. The page that named them can be old, and a member who left the shortlist meanwhile gets no mail through it. A flag in the request of the other route was rejected. A server that does not know the flag or a client that forgets it would mail members who are no longer shortlisted, and nobody can call a mail back.

Next to its aggregates, Participation keeps the days, times and places of a changed gathering and its marks as [probable](12-glossary.md) that a member heard last. Such a row stands for a member who is behind. When the gathering gets the state back that the member heard, the row stays while mails about the gathering wait, because a further change can put the member behind again. Its presence alone therefore does not say that a member is behind. The first change that no mail carried creates it with the state before the change. Every mail that names the gathering to the member deletes it. The comparison of the row with the gathering says who gets a mail about the change and which parts it names. A row for every notified member was rejected, because each place that notifies a member would then have to write one. A history of versions in Planning was rejected, because Planning would keep data that only Participation reads.

The marks as probable belong to the schedule of a gathering in Planning and in Participation. The mark of the days counts to the date and the mark of the places to the places, so a mark that an organizer sets or clears follows every rule of a changed day or place. An event of its own for a mark was rejected, because it would need its own state per member and its own rules for a mail that waits.

The other contexts have no level 3 for these reasons.

- Roster has two small aggregates, member and section, with no entity inside and no rule that spans them.
- Planning has two small aggregates, gathering and project, whose rules each touch one root. The membership of a gathering in projects belongs to the gathering.
- Access has three small aggregates, organizer role, sign-in link and session. None refers to another one. The only rule that spans them is that a loss of the role ends the sessions and the unused sign-in links. The loss also withdraws the sign-in mail that still waits.
- Delivery has one aggregate, the message of the outbox. Its rules say when the next attempt follows a failed one, which attempt is the last, when a message expires and what may still change while a message waits.
