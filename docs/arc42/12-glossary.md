# Glossary

|Term|Context|Definition|
|-|-|-|
|Ensemble|all|A choir or an instrumental ensemble that uses Adunata.|
|Member|Roster|A person who belongs to an ensemble and can be invited to gatherings. A member has a first and a last name, a mail address that no other member has in any case, a language for mail and is active or inactive. Only active members receive new invitations.|
|Member|Participation|Someone who stands at a gathering. Participation knows a member by its identifier and asks Roster for names, sections and sheet music forms.|
|Member|Access|Someone who may sign in. Access knows a member by its identifier and the organizer role and asks Roster for everything else.|
|Member|Delivery|A recipient of a mail, with a mail address and a name.|
|Organizer|Access|An active member with the organizer role. Organizers keep the member list, create gatherings and invite members.|
|Organizer role|Access|The right to use organizer functions. Organizers grant it to active members and revoke it. An instance always keeps at least one active organizer.|
|Section|Roster|A voice or instrument group of an ensemble, such as alto or first violin. German calls it Register. Organizers keep the sections with unique names in an order they set.|
|Sheet music form|Roster|Whether a member uses sheet music on paper or digitally. German calls it Notenform. It holds for every project, and only organizers see it. Without an entry it is not specified.|
|Gathering|Planning|A continuous span of one or more days on which an ensemble meets to rehearse or to give concerts, such as a rehearsal weekend, a rehearsal camp during the week or a concert.|
|Invitation|Participation|The request to one member to attend one gathering. An invitation gets its own personal link with its first mail, with a mail of a project that names its gathering or with the first answer of its member through a link to a project. Until then it is not notified yet.|
|Organizer session|Access|The signed-in state of an organizer in one browser. It ends after 14 days, on sign-out or when the member loses the role or is deactivated.|
|Sign-in link|Access|The single-use link that Adunata mails to an organizer who wants to sign in. It works once within one hour and only after the organizer presses a button.|
|Personal link|Participation|A secret link that lets a member answer without an account. A link to a gathering opens one invitation, a link to a project opens the gatherings of a project.|
|Period of presence|Participation|When a member who comes arrives and leaves, as wall-clock times at the place of the gathering without a time zone, in steps of 30 minutes within the days of a gathering. Without a stated period the member is present for the whole gathering.|
|Tentative|Participation|The status of a member who will probably come but cannot promise it yet. Tentative attendees count separately from those who accepted.|
|Retention period|all|The number of days after the last day of a gathering for which Adunata keeps comments or responses, and after the last day of the last gathering of a project for which it keeps the line-up, the asked members, the shortlist and the links of the project. Each period is a [changeable setting](08-cross-cutting-concepts.md#settings-that-change-while-adunata-runs) and can also keep the data for good. Each context deletes its own expired data.|
|Response|Participation|A member's answer to an invitation, with status, period of presence, beds, car and comment.|
|Project|Planning|A collection of gatherings with a name and a description, such as the rehearsals and concerts of a Christmas oratorio. A gathering lies in no, one or several projects. A project spans from the first day of its first gathering to the last day of its last one. A project is never a gathering.|
|Project|Participation|A line-up with its asked members, its shortlist and links to the project. Participation refers to the project in Planning by its identifier.|
|Line-up|Participation|The members who take part in a project. A member of the line-up stands at every gathering of the project that is neither past nor cancelled, unless taken out there, which means the member has an invitation there.|
|Taken out|Participation|A member who keeps the invitation at a gathering but does not stand there, because an organizer took the member off that gathering or out of the line-up of its project. German calls it herausgenommen. A member taken out counts nowhere and receives no mail about the gathering.|
|Asked member|Participation|A member who was asked for a project and is not in its line-up. The first mail of the project makes a member outside the line-up asked. An asked member stands at no gathering of the project except through another project and can decline single gatherings. The first Yes or Maybe through the link to the project puts the member in the line-up. An organizer can invite an asked member again with a new link, stop asking the member or add the member to the line-up. Taking a member out of the line-up ends the asked state too. German calls it Angefragt.|
|Shortlist|Participation|The members whom the organizers of a project plan to invite. Organizers invite new members to a project here. All organizers share it. A shortlisted member stands at no gathering through it and gets no mail. An organizer can add active members who are neither asked nor in the line-up. The members who get an invitation become asked. A member who becomes asked or joins the line-up leaves the shortlist. German calls it Vorgemerkt.|
|Link to a project|Participation|The personal link of one member to one project. It opens every gathering of the project for an asked member and the own gatherings for a member of the line-up, until the last day of the last gathering of the project has passed. An organizer can revoke it. Stopping to ask the member and taking the member out of the line-up end it.|
|Instance|all|One installation of Adunata, run by one ensemble.|
|Operator|all|The person who installs, configures and updates an instance.|
|Minor release|all|A release with the patch version 0. It may need an action from the operator.|
|Patch release|all|A release with a patch version above 0. It needs no action from the operator.|
|Changeable setting|all|One of the seven settings that organizers and operators can change while Adunata runs, such as the name of the ensemble. Its value can live in the database. A value in the environment or the configuration file wins and locks the setting, so neither the page nor the command can change it.|
|Setting of the start|all|A setting that only the environment or the configuration file can set, such as the mail server. A change of it needs a restart.|
|Message|Delivery|A finished mail with its recipient, its content and at most one reference. It can carry an expiry, from which on Delivery no longer sends it. It waits, is sent or has failed for good, and it keeps recipient and content only while it waits.|
|Reference|Delivery|A short text that the sender of a message chooses to find the message again. Delivery compares it and never reads its parts.|
|Outbox|Delivery|The table `delivery.messages`, in which Adunata stores each message before a background task sends it.|
|First organizer|Access|The organizer whom the operator names in the configuration, so that someone can sign in to a new instance.|
|Notification of a project|Participation|The first mail of a project to the active members of its line-up whom no gathering of the project has notified. It names every gathering of the project that is neither cancelled nor ended and at which the member stands, notifies the member there and carries a link to the project. It asks nobody. It can also take the place of a reminder of the project and then names fewer gatherings, as [Mail delivery](08-cross-cutting-concepts.md#mail-delivery) describes.|
|Reminder|Participation|The mail that an organizer sends to every member of a gathering who has not answered. It carries a new personal link. The reminder of a project goes to every active member of the line-up who is notified in the project and has not answered one or more gatherings of the project that take responses, names those gatherings in one mail and carries a new link to the project. A notification of the project can take its place, as [Mail delivery](08-cross-cutting-concepts.md#mail-delivery) describes.|
|Cancellation|Planning|The act of an organizer that marks a gathering as cancelled. A cancelled gathering stays visible to organizers until one of them deletes it.|
|Change mail|Participation|The mail that tells a member new days, times or places of a gathering, or that its days or places became or are no longer probable. It goes out some minutes after the last such change, once an organizer decided for it, and names what the member heard before.|
|Cancellation|Participation|The reaction to a cancelled gathering, which informs by mail every notified member and every member a mail of a project named the gathering to.|
|Revocation|Participation|The act of an organizer that makes a personal link invalid without sending a new one.|
|Probable|Planning|The mark of an organizer that the days and times or the places of a gathering are not fixed yet. A gathering has one mark for its days and times and one for its places. Members read "Probably" before what is marked, German calls it voraussichtlich.|
|Deadline for responses|Planning|The optional number of days from the last day to answer to the first day of a gathering. A member can answer until the end of the last day to answer and then only decline until the gathering begins.|
|Beds|Participation|Whether a member who comes needs beds, offers beds or needs none, with their number.|
|Car|Participation|Whether a member who comes arrives by car, arrives without one or looks for a ride, and with a car the free seats from 0 to 8, not counting the driver. Only organizers see it.|
|Calendar file|Participation|The file in iCalendar format that describes a gathering. Members download it from the response page and receive it with mail about the gathering.|
|Local mode|all|The mode of `adunata serve --local` for debug runs on `localhost`, which writes sign-in links to the log.|
|Mail confinement|Delivery|The state in which Adunata sends every mail to one redirect address instead of its recipient. Two settings turn it on, and only `adunata serve --dev` accepts them.|
|Day strip|client|The row of cells that shows the days of a gathering, one cell per day or, for a long gathering, its first day, its number of days and its last day.|
|Presence bar|client|The line divided into the days of a gathering on which a member's period of presence shows, filled when firm and hatched when tentative.|
|Wide frame|client|The frame of the organizer area, which gives content and footer one width with room for the columns of a list.|
|Sidebar|client|The column beside the wide frame that shows the name of the ensemble, the destinations and the account menu when the organizer area has room for both.|
|Destination|client|An entry of the navigation in the organizer area that leads to one of its parts, such as the gatherings. All destinations stand in one list.|
|Breadcrumbs|client|The row above the main heading that names the pages above the shown one as links, from the destination down, and then the page itself.|
|Narrow frame|client|The frame of every page outside the organizer area and of every page without a session, such as the response page and the sign-in page.|
|Narrow column|client|The column at the left edge of the wide frame that holds the forms and other pages without a list. It is as wide as the reading width. On a page with two groups the second group may stand beside it.|
|Reading width|client|The largest width of running text and messages, which keeps lines readable.|
|Skeleton|client|The grey shapes that stand for content whose data are still missing. They have the shape of that content, so that it takes their place without moving, except below a line that only the answer tells and where the skeleton can only estimate whether a button follows.|
|Area of a page|client|A part of a page with a heading that loads and fails on its own, such as the responses on the page of a gathering.|
|Roster|architecture|The bounded context that knows who belongs to the ensemble. It owns members and sections. See [Roster](05-building-block-view.md#roster).|
|Planning|architecture|The bounded context that knows what takes place when. It owns gatherings and projects as collections of gatherings. See [Planning](05-building-block-view.md#planning).|
|Participation|architecture|The bounded context that knows who comes when and how. It owns invitations, responses, line-ups and personal links, and it is the core domain of Adunata. See [Participation](05-building-block-view.md#participation).|
|Access|architecture|The bounded context that decides who may organize. It owns the organizer role, sign-in links and organizer sessions. See [Access](05-building-block-view.md#access).|
|Delivery|architecture|The bounded context that gets a message to its recipient. It owns the outbox. See [Delivery](05-building-block-view.md#delivery).|
|Bounded context|architecture|A part of the server in which each term has exactly one meaning. Adunata has five, and each has its own model, its own tables and the rings of the [structure of a context](08-cross-cutting-concepts.md#structure-of-a-context).|
|Shared kernel|architecture|The small part of the model that every context uses with the same meaning. It holds the identifiers of member, gathering and project.|
|Context map|architecture|The diagram of the bounded contexts and of the direction in which each one uses or is notified by another.|
|Ring|architecture|One of the layers inside a context, which are domain, application and adapters. A ring depends only on a ring further inside.|
|Domain module|client|A folder of the client that holds the components, hooks and helpers of one bounded context that several pages share. It carries the name of that context.|
|Read model|architecture|The data that a query returns for a page or a list. It is no aggregate and cannot be changed.|
|Aggregate|architecture|The entities and value objects of a context that always change together. Its root entity is the only entry, and objects outside refer to it by its identifier.|
|Entity|architecture|An object with an identity that never changes and a life cycle, such as a member or a gathering.|
|Value object|architecture|An object without identity that describes the state of another object, such as a mail address or a response. It checks itself when it is created.|
|Domain service|architecture|A rule of the domain that belongs to no single aggregate, such as placing a line-up at the gatherings of its project.|
|Expand migration|architecture|A migration that adds a new shape of the data and keeps the old one working for the previous minor release. See [persistence and migrations](08-cross-cutting-concepts.md#persistence-and-migrations).|
|Contract migration|architecture|A migration that removes the old shape one minor release after its expand migration.|
|Domain event|architecture|A fact that a context announces, such as a cancelled gathering. It takes effect in the transaction of the use case that raised it, and a receiver may refuse it.|
|Repository|architecture|The port that loads and stores whole aggregates through their root. Each aggregate has one.|
|Use case|architecture|One action of a context, either a command or a query. It runs in one [transaction](08-cross-cutting-concepts.md#transactions).|
|Port|architecture|An interface that a context defines for what lies outside of its domain. A primary port is a function of a use case. A secondary port is a trait that an adapter implements.|
|Adapter|architecture|Code of a context that connects it to the outside. An inbound adapter calls use cases, and an outbound adapter implements a secondary port, for example with SQL.|
