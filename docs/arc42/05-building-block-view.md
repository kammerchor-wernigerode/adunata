# Building block view

## Whitebox overall system

Adunata has two building blocks, the client and the server. The diagram shows them and their one dependency. In every diagram of this section a box inside another box is a part of it. An arrow means that a block depends on the public interface of the block it points to. The diagrams show no data flow. The [runtime view](06-runtime-view.md) shows what the blocks exchange. The [deployment view](07-deployment-view.md) shows where they run.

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

The server is a set of modules in one crate, see [ADR 0007](../decisions/0007-modular-monolith.md). The diagram shows the three kinds of modules and the dependencies between the feature modules. The table below lists every dependency, because the diagram draws the dependencies of the other two kinds once per group.

```mermaid
flowchart TB
  subgraph serverBox[Server]
    subgraph assembly[Assembly modules]
      main[main]
      api[api]
      serving[serving]
      clientModule[client]
    end
    subgraph features[Feature modules]
      access[access]
      members[members]
      gatherings[gatherings]
      invitations[invitations]
      responses[responses]
      sections[sections]
      projects[projects]
      projectLinks[project_links]
    end
    subgraph technical[Technical modules]
      configuration[configuration]
      database[database]
      mail[mail]
      localization[localization]
      calendar[calendar]
      secret[secret]
      validation[validation]
      health[health]
      legal[legal]
    end
  end
  assembly --> features
  assembly --> technical
  responses --> invitations
  responses --> gatherings
  responses --> sections
  invitations --> gatherings
  invitations --> members
  invitations --> responses
  access --> members
  members --> access
  gatherings --> access
  invitations --> access
  responses --> access
  sections --> access
  sections --> members
  projects --> gatherings
  projects --> invitations
  gatherings --> projects
  projects --> access
  gatherings --> invitations
  gatherings --> projectLinks
  members --> gatherings
  members --> projects
  members --> invitations
  invitations --> projectLinks
  projects --> projectLinks
  projects --> responses
  responses --> projects
  responses --> projectLinks
  projectLinks --> members
  projectLinks --> projects
  projectLinks --> gatherings
  projectLinks --> invitations
  projectLinks --> access
  features --> technical
```

The server has three kinds of modules. A feature module owns one part of the domain with its routes, its rules and its tables. A technical module solves one problem for several other modules, such as mail or localization. An assembly module puts the others together into one router and one process.

The feature modules follow the things that the domain names, which are members, sections, gatherings, projects, invitations and responses. The module `access` holds sign-in. `responses` depends on `invitations` and `sections`. `sections` depends on `members`, because a section stores its members through a function of `members` in the same transaction as its name. A deletion locks the members of the section through another function of `members`. The [runtime view](06-runtime-view.md#deleting-a-section) shows the order of the locks. `invitations` depends on `gatherings` and `members`, and on `responses`, which deletes the responses of a member taken out at a gathering. `projects` depends on `gatherings`, because the page of a project lists its gatherings, and `gatherings` depends on `projects`, because the gathering list names every project in its order and a gathering with invited members that joins a project puts the members who accepted in its line-up. `gatherings`, `projects` and `members` depend on `invitations`, because a gathering that joins a project, a member who joins a line-up and a member who turns active all gain invitations through one function of `invitations`. That function asks `project_links` at which gatherings a mail of a project named the member, so `invitations` and `project_links` depend on each other. `gatherings` also depends on `project_links`, because such a join makes the members who declined or never answered asked and keeps their old links. The [runtime view](06-runtime-view.md#joining-a-gathering-with-invited-members) shows this join. `members` also depends on `projects` and `gatherings`, which lock the line-ups of a member who turns active. The [runtime view](06-runtime-view.md#placing-a-line-up-and-notifying-it) shows the order of these steps. `project_links` keeps the links to projects and the asked members and depends on `members`. It also asks members for a project and sends them the mail of the project, so it depends on `projects`, which it locks, on `gatherings`, whose gatherings the mail names, and on `invitations`, which marks the invitations at the named gatherings notified. `responses` depends on `project_links` and `projects`, because it serves the routes behind a link to a project and a first Yes or Maybe through such a link joins the line-up. `projects` depends on `project_links` and `responses`, because a member who joins a line-up leaves the asked state and the stored declines become responses, a member taken out of a line-up loses the link and the asked state, and the page of one member in a project shows the link and the declines. The [runtime view](06-runtime-view.md#answering-through-a-link-to-a-project) shows these steps. The modules `access` and `members` depend on each other, because a session belongs to a member and the member routes need a session. [ADR 0007](../decisions/0007-modular-monolith.md) restricts no direction.

Every module with routes takes the shared state of the server, such as the connection pool and the public URL, from `api`. The table does not repeat this dependency.

|Building block|Kind|Responsibility|Interface|Depends on|
|-|-|-|-|-|
|`main`|Assembly|Parses the command line, reads the configuration and starts the command that the operator chose.|The commands of the binary, which the [installation guide](../operating/installation.md#commands) lists.|`configuration`, `database`, `access`, `members`, `mail`, `responses`, `health`, `api`, `client`, `serving`|
|`api`|Assembly|Collects the routes of all modules into one router and one OpenAPI document and holds the shared state of the server.|The router, the OpenAPI document and the shared state.|every module with routes, `serving`, `configuration`|
|`serving`|Assembly|Accepts connections, sets the headers of every response, builds the Content Security Policy of every response as the concept [Security headers](08-cross-cutting-concepts.md#security-headers) describes and lets requests in progress finish when the process stops.|Functions that wrap a router and serve it until a termination signal arrives, and the type `StyleNonce`, the nonce of the entry page that only the random generator can create.|`secret`|
|`client`|Assembly|Serves the files of the built client from the binary and renders the entry page with a fresh nonce.|The router for all paths outside the API.|`serving`|
|`access`|Feature|Signs organizers in, keeps their sessions and decides whether a request may change data.|The sign-in and session routes, the extractor `Organizer` and the layer for the `Origin` check.|`members`, `mail`, `localization`, `secret`, `configuration`|
|`members`|Feature|Keeps the member list with the organizer role.|The member routes, functions that read members, one that sets the section of given members and one that locks the members of a section.|`access`, `gatherings`, `projects`, `invitations`, `localization`, `validation`|
|`sections`|Feature|Keeps the sections of the ensemble with their names and their order, which stays strict when several organizers change it at once.|The section routes.|`members`, `access`, `validation`|
|`projects`|Feature|Keeps the projects of the ensemble with their names, descriptions and line-ups, derives their span from their gatherings and orders them.|The project and line-up routes, including the page of one asked member or member of the line-up, a function that lists the projects in their order, one that locks the projects of a member's line-ups, one that puts members in a line-up, one that locks the projects whose last gathering lies before a date and one that deletes the line-ups of given projects.|`gatherings`, `invitations`, `project_links`, `responses`, `access`, `validation`|
|`project_links`|Feature|Keeps the links of members to projects with the asked members and what they declined or were mailed, asks members for a project, again with a new link, or stops asking them, and reminds the line-up of a project.|The routes of asking, of the asked members, of reminding the line-up, of revoking a link and of stopping to ask, the extractor `ProjectLink`, which also resolves the old link of a gathering that joined the project, functions that read, store, hand over, end and expire these records, one that deletes the mails, line-ups and links of given projects and one that names the recipients of the reminder of a project.|`members`, `projects`, `gatherings`, `invitations`, `access`, `calendar`, `mail`, `localization`, `secret`, `validation`, `configuration`|
|`gatherings`|Feature|Keeps gatherings with their days and the projects they lie in and serves the gathering list with the counts of responses of each gathering and every project.|The gathering routes, among them the check before a gathering with invited members joins a project, and functions that find, lock and list gatherings.|`projects`, `project_links`, `invitations`, `access`, `secret`, `validation`|
|`invitations`|Feature|Keeps the invitations of members to gatherings with their personal links, places the line-ups at the gatherings of their projects, takes members out at a gathering and back and queues the mail about a gathering.|The invitation routes, the routes of the line-up at a gathering, the extractor `PersonalLink`, the function that places line-ups, the one that takes members who leave a line-up out, the reads of a member's gatherings in a project and of the acceptances that lapse, one that deletes invitations, one that cancels a gathering about to be deleted, keeps its waiting cancellation mails and queues its cancellation mails, and one that reads the recipients of the cancellation mail.|`gatherings`, `members`, `responses`, `project_links`, `access`, `mail`, `calendar`, `localization`, `secret`, `validation`, `configuration`|
|`responses`|Feature|Stores the response to each invitation, serves the overview of a gathering and applies the retention periods.|The routes behind a link to a gathering and behind a link to a project, the response and overview routes for organizers, the retention task and a function that deletes the responses of given invitations.|`invitations`, `gatherings`, `sections`, `projects`, `project_links`, `access`, `calendar`, `localization`, `validation`, `configuration`|
|`configuration`|Technical|Reads and checks the settings of the instance.|The settings as one typed value.|`localization`, `validation`|
|`database`|Technical|Opens the connection pool and applies pending migrations.|A connected pool and the exit status of a failed start.|none|
|`mail`|Technical|Stores mail in the outbox and delivers it in the background.|A function that adds a mail within a transaction, one that drops the waiting mail of given invitations, one that detaches the waiting mail of given invitations queued at a given time from them, one that deletes every mail of given projects, the footer that links the privacy notice and the imprint and the delivery task.|`configuration`, `localization`|
|`localization`|Technical|Holds one catalog per language and formats messages.|Functions that format messages and date ranges as well as the catalog route.|none|
|`calendar`|Technical|Writes the calendar file of a gathering without I/O.|A function that turns a gathering into the text of the file.|`gatherings`|
|`secret`|Technical|Creates the secret of a link and its hash and the random bits of the nonce of the entry page.|Functions that create a secret, one that reports a failure of the random generator instead of panicking, one that hashes a given secret and one that writes the SHA-256 of a text in hexadecimal.|none|
|`validation`|Technical|Describes rejected fields the same way for every module, decides whether a text holds a control character and leaves out of one list of a request the ids that another list names.|The types of a field error, the response that carries them, the shared check for control characters and a function that leaves out the ids that another list of the request names.|none|
|`health`|Technical|Reports whether the instance can serve requests.|The health route and the readiness check behind the command `healthcheck`.|none|
|`legal`|Technical|Exposes the addresses of the privacy notice and the imprint, the contact mail address and the name of the ensemble.|The route for the legal links.|none|

The compiler enforces the boundaries in Rust code, because a module reaches into another one only through what that module marks `pub`. It does not see SQL. The [data model](08-cross-cutting-concepts.md#data-model) says which module writes which table.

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
