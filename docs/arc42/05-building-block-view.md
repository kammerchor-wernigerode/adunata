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

The split follows [ADR 0003](../decisions/0003-single-page-client-with-api.md). The client holds everything that people see and operate. The server holds every rule and all data. The client therefore decides nothing that the server does not check again. The client depends on the server. The server knows nothing about the client except its built files, which it embeds.

### Contained building blocks

|Building block|Responsibility|Interface|
|-|-|-|
|Client|Renders the pages in the browser, validates forms and sends what people enter to the server.|The pages under the public URL.|
|Server|Checks and stores what the client sends, sends mail and serves the files of the client.|The API under `/api` and the commands of the binary, which the [installation guide](../operating/installation.md#commands) lists.|

### Important interfaces

The API is the only interface between client and server. The server describes it as one OpenAPI document, which the repository tracks as [`client/openapi.json`](../../client/openapi.json). The client calls the API only through code that Orval generates from this document. One test fails when the document differs from the server. A second check fails when the generated code differs from the document.

## Level 2

### White box server

The server is cut into five bounded contexts, a shared kernel, two technical building blocks and a binary. This is the target architecture. [State of the migration](11-risks-and-technical-debt.md#state-of-the-migration) says which part of the code follows it. All contexts run in one process, share one database and complete an action in one transaction, as [ADR 0028](../decisions/0028-one-process-and-one-database-for-all-contexts.md) records. The inner structure that every context shares is described once in [Structure of a context](08-cross-cutting-concepts.md#structure-of-a-context).

The diagram shows the contexts as the context map. A solid arrow points from the context that uses to the context that offers. A dashed arrow points from the context that is notified to the context that raises the domain event. Every context also uses the shared kernel and the technical building blocks, and the binary wires every context. The diagram leaves out these arrows.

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

The elements are the five contexts Roster, Planning, Participation, Access and Delivery, the shared kernel, the technical building blocks use case and web and the binary. The solid arrows follow the table of relations below. The dashed arrows are the domain events. Participation is notified by Planning and by Roster. Access is notified by Roster. Delivery is notified by Roster about a member about to be deleted, so that it deletes every mail of that member. The solid arrows hold no cycle.

The technical building block [web](#web) holds what the HTTP adapters of all contexts share. It belongs to no context and knows none, so only adapter crates and the binary use it. The technical building block [use case](#use-case) holds what the application rings of all contexts share. It knows no context either. Application crates, adapter crates and the binary use it.

#### Reason for the cut

The cut follows the structure of the domain, which the [glossary](12-glossary.md) and the specs describe, and not the modules of the code. Inside a context each term has one meaning. A member is a person with a name, an address, a language, a section and a state in Roster. In Participation a member stands at a gathering. In Access a member may sign in. In Delivery a member is a recipient. Each context has its own model of the member.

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

Roster and Planning know no other context and announce what happened as a domain event. Planning sends no mail. The mail about a cancelled or deleted gathering goes to members that only Participation knows, so Participation sends it when the event arrives. Access is a conformist. It takes what it reads of a member, such as the identifier and the active state, as Roster defines it and has no wish that Roster follows. Its adapter still keeps the types of Roster out of the domain of Access. The table shows who uses whom. A pair that only a domain event connects, such as Delivery and Roster, stands in the table of notifications below. Every other pair of contexts has no relation.

A list that shows data of Planning together with data of Participation, such as the gatherings with their count of answers or a project with the size of its line-up, is a query of Participation. Participation may use Planning, and it reads the gatherings and projects through its port. A dependency from Planning to Participation was rejected, because it closes a cycle. [How contexts connect](08-cross-cutting-concepts.md#how-contexts-connect) holds the rule.

|Notified context|Raising context|Events|
|-|-|-|
|Participation|Planning|A cancelled gathering, a deleted gathering, a gathering that joined or left a project, a deleted project|
|Participation|Roster|A member about to be deleted, a member who became active again|
|Access|Roster|A member about to be deactivated, a member about to be deleted|
|Delivery|Roster|A member about to be deleted|

The list of events is a draft like the cut of the aggregates. Where it differs from the specs of a context, the specs hold.

#### Place in the source code

The target is one folder per context under `server/` with one crate per ring. For a context `<context>` the crates are `<context>-domain`, `<context>-application` and `<context>-adapters` in the folders `server/<context>/domain`, `server/<context>/application` and `server/<context>/adapters`. The shared kernel is `server/kernel`. The technical building blocks are `server/use-case` and `server/web`. The binary is the crate `adunata` in `server/`. Where the code does not follow the target yet, the black box names the files under `server/src/`. `dev/structure.py` compares the crates with the places that the black boxes name.

#### Roster

|Part|Content|
|-|-|
|Responsibility|Keeps the people who belong to the ensemble and the sections they stand in.|
|Interface|Use cases to keep members and sections and to read them, and the domain events about a member who leaves or returns.|
|Place in the source code|`server/roster/`|
|Open points|The routes of members still answer in the old shape with the organizer role. A translating layer in the binary serves them until Access moves, see [transitional structures](11-risks-and-technical-debt.md#transitional-structures).|

#### Planning

|Part|Content|
|-|-|
|Responsibility|Keeps what takes place when, which means gatherings and the projects that collect them.|
|Interface|Use cases to keep gatherings and projects and to read them, and the domain events about a gathering that changes its state or its projects.|
|Place in the source code|Target `server/planning/`. Today `gatherings.rs` and the part of `projects.rs` that keeps name, description and gatherings.|
|Open points|`gatherings.rs` also counts responses and places line-ups, which belong to Participation. `projects.rs` holds both halves of the project in one file and in one query, which joins the line-up to the gatherings. Both lists become queries of Participation.|

#### Participation

|Part|Content|
|-|-|
|Responsibility|Decides who is invited to which gathering and keeps their answers.|
|Interface|Use cases to invite, remind, answer and place line-ups and to read the overview, and the use cases that react to the events of Planning and Roster.|
|Place in the source code|Target `server/participation/`. Today `invitations.rs`, `responses.rs`, `project_links.rs`, `calendar.rs` and the part of `projects.rs` that keeps the line-up.|
|Open points|The cut of the aggregates is a draft, see [White box Participation](#white-box-participation). `calendar.rs` reads the type `Gathering` of Planning and needs its data through a port. `responses.rs` also runs the retention of every context, which each context takes over for its own data. Today these files depend on each other and on `gatherings.rs` in both directions.|

#### Access

|Part|Content|
|-|-|
|Responsibility|Decides who may use organizer functions and keeps their sessions.|
|Interface|Use cases to sign in, to sign out and to grant or revoke the role, the check that issues the proof of an organizer to the context that defines it, and the refusal of a domain event of Roster.|
|Place in the source code|Target `server/access/`. Today `access.rs`, which keeps the role in the table `organizers`.|
|Open points|`access.rs` builds the mail of a sign-in link itself, which the sending context does in an adapter of its own. Sign-in reads a member through the queries of Roster. The command that grants the role and the first organizer call the command of Roster that admits a member without a proof, as [authentication and authorization](08-cross-cutting-concepts.md#authentication-and-authorization) says.|

#### Delivery

|Part|Content|
|-|-|
|Responsibility|Brings a finished message to its recipient.|
|Interface|Use cases to queue, withdraw and deliver a message, and no domain event.|
|Place in the source code|Target `server/delivery/`. Today `mail.rs`.|
|Open points|`mail.rs` also holds helpers for the content of a mail, such as the footer with the legal links. The sending context builds subject and body, so these helpers move to the contexts or to the kernel. The outbox keeps the recipient member, so the event of a deleted member removes every mail of that member, also a sent and a failed one. Today the outbox sends a waiting mail to the address that the member has at the time of sending. A finished message with a fixed address would lose that, so how Delivery learns of a changed address is open. How a sending context finds its waiting mails again is open too. It needs that to withdraw the mails of a deleted gathering, invitation or project and to show the newest state of a mail per invitation, which the code does today through references in the outbox. A key that Delivery returns when a message is queued is the candidate.|

#### Shared kernel

|Part|Content|
|-|-|
|Responsibility|Holds the identifiers of member, gathering and project.|
|Interface|The identifier types.|
|Place in the source code|`server/kernel`. It holds the identifier of a member. Gathering and project are plain integers until Planning moves.|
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
|Responsibility|Holds what the HTTP adapters of every context share, which is the field error, its answer with status 422, the codes of errors, the name of a use case in an answer and the check for control characters in a text field.|
|Interface|Types and functions of the web framework that an adapter returns.|
|Place in the source code|`server/web`|
|Open points|Its check for control characters is a copy of the check of Roster. It serves the old code and the names from the configuration until their contexts move, see [transitional structures](11-risks-and-technical-debt.md#transitional-structures).|

#### Binary

|Part|Content|
|-|-|
|Responsibility|Holds what belongs to no context, which is reading the configuration, wiring adapters to ports, serving the client, health, the legal links, the timers for background work and the one place that handles a technical error.|
|Interface|The commands of the binary, which the [installation guide](../operating/installation.md#commands) lists.|
|Place in the source code|`server/`. `roster.rs` wires Roster, `main.rs`, `api.rs`, `serving.rs`, `client.rs`, `configuration.rs`, `database.rs`, `health.rs` and `legal.rs` hold the rest, and `localization.rs` and `secret.rs` have no home yet.|
|Open points|Localization is open. The adapters of several contexts need it for mail and for error codes, and the architecture names no home for it. The same holds for the creation and hashing of secrets, which lie in `secret.rs` today.|

### White box client

The client is a single-page application, see [ADR 0003](../decisions/0003-single-page-client-with-api.md). The folders under [`client/src/`](../../client/src/) are its building blocks. The libraries behind them are in [ADR 0008](../decisions/0008-client-libraries.md).

```mermaid
flowchart TB
  subgraph clientBox[Client]
    routes[routes]
    components[components]
    hooks[hooks]
    l10n[l10n]
    lib[lib]
    generated[api/generated]
  end
  routes --> components
  routes --> hooks
  routes --> l10n
  routes --> lib
  routes --> generated
  components --> hooks
  components --> l10n
  components --> lib
  components --> generated
  hooks --> lib
  hooks --> generated
  lib --> generated
  l10n --> components
```

|Building block|Responsibility|Interface|
|-|-|-|
|`routes`|Holds one folder per page with the code that only this page uses. A layout route guards the organizer pages.|The pages that the router shows for a path.|
|`components`|Holds the components that several pages share. The folder `ui` holds the copied shadcn components.|React components.|
|`hooks`|Holds the state that several pages share, such as the session of the organizer and the secret from the fragment of the URL.|React hooks.|
|`l10n`|Loads the catalog of the chosen language from the server and formats messages and dates.|A provider around the application and a function that translates a message.|
|`lib`|Holds helpers without a user interface, such as the query client and the reaction to an expired session.|Functions.|
|`api/generated`|Calls the API. Orval generates this code and the mocks for tests from the OpenAPI document of the server.|One function and one query hook per operation.|

Only `api/generated` depends on the API of the server. A change to the API reaches the client as a change of generated code. The [contract checks](08-cross-cutting-concepts.md#testing) fail until document and code match the server.

## Level 3

### White box Participation

Participation is the core domain and the most complex context. The table lists its aggregates. A root entity is the only entry into its aggregate. The other contexts refer to it by its identifier.

|Aggregate and root entity|Further entities inside|Value objects inside|
|-|-|-|
|Invitation|Personal link, which is issued, replaced, revoked and expires|References to member and gathering, notified, taken out, response with status, period of presence, beds, car and comment|
|Line-up, one per project|Member of the line-up, asked member, link to the project|Declines of an asked member, reference to the project|

A response is a value object. It has no identity besides its invitation, and a later answer replaces it as a whole. One domain service places a line-up at the gatherings of its project. This rule joins line-up and invitation and belongs to neither root. Participation reacts to the domain events of Planning and Roster listed in the table of notifications above.

The cut of the aggregates is a draft from the glossary. Where it differs from the specs, the specs hold.

The other contexts have no level 3 for these reasons.

- Roster has two small aggregates, member and section, with no entity inside and no rule that spans them.
- Planning has two small aggregates, gathering and project, whose rules each touch one root.
- Access has three aggregates that share no rule except the one that the events of Roster trigger.
- Delivery has one aggregate, the mail of the outbox, and no rule of the domain.
