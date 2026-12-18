# Glossary

|Term|Definition|
|-|-|
|Ensemble|A choir or an instrumental ensemble that uses Adunata.|
|Member|A person who belongs to an ensemble and can be invited to gatherings. A member has a first and a last name, a mail address that no other member has in any case, a language for mail and is active or inactive. Only active members receive new invitations.|
|Organizer|An active member with the organizer role. Organizers keep the member list, create gatherings and invite members.|
|Organizer role|The right to use organizer functions. Organizers grant it to active members and revoke it. An instance always keeps at least one active organizer.|
|Section|A voice or instrument group of an ensemble, such as alto or first violin. German calls it Register. Organizers keep the sections with unique names in an order they set.|
|Gathering|A continuous span of one or more days on which an ensemble meets to rehearse or to give concerts, such as a rehearsal weekend, a rehearsal camp during the week or a concert.|
|Invitation|The request to one member to attend one gathering. An invitation gets its own personal link with its first mail, with a mail of a project that names its gathering or with the first answer of its member through a link to a project. Until then it is not notified yet.|
|Organizer session|The signed-in state of an organizer in one browser. It ends after 14 days, on sign-out or when the member loses the role or is deactivated.|
|Sign-in link|The single-use link that Adunata mails to an organizer who wants to sign in. It works once within one hour and only after the organizer presses a button.|
|Trusted proxy|A reverse proxy whose network the operator names in `ADNT_HTTP_TRUSTED_PROXIES`. Adunata takes the network address of a client from its `X-Forwarded-For` header.|
|Personal link|A secret link that lets a member answer without an account. A link to a gathering opens one invitation, a link to a project opens the gatherings of a project.|
|Period of presence|When a member who comes arrives and leaves, as wall-clock times of the instance in steps of 30 minutes within the days of a gathering. Without a stated period the member is present for the whole gathering.|
|Tentative|The status of a member who will probably come but cannot promise it yet. Tentative attendees count separately from those who accepted.|
|Retention period|The number of days after the last day of a gathering for which Adunata keeps comments or responses, and after the last day of the last gathering of a project for which it keeps the line-up, the asked members and the links of the project. Operators set each period or keep the data.|
|Response|A member's answer to an invitation, with status, period of presence, beds, car and comment.|
|Project|A collection of gatherings with a name and a description, such as the rehearsals and concerts of a Christmas oratorio. A gathering lies in no, one or several projects. A project spans from the first day of its first gathering to the last day of its last one. A project is never a gathering.|
|Line-up|The members who take part in a project. A member of the line-up stands at every gathering of the project that is neither past nor cancelled, unless taken out there, which means the member has an invitation there.|
|Taken out|A member who keeps the invitation at a gathering but does not stand there, because an organizer took the member off that gathering or out of the line-up of its project. German calls it herausgenommen. A member taken out counts nowhere and receives no mail about the gathering.|
|Asked member|A member who was asked for a project and is not in its line-up. The first mail of the project makes a member asked. An asked member stands at no gathering of the project except through another project and can decline single gatherings. The first Yes or Maybe through the link to the project puts the member in the line-up. An organizer can invite an asked member again with a new link, stop asking the member or add the member to the line-up. Taking a member out of the line-up ends the asked state too. German calls it Angefragt.|
|Link to a project|The personal link of one member to one project. It opens every gathering of the project for an asked member and the own gatherings for a member of the line-up, until the last day of the last gathering of the project has passed. An organizer can revoke it. Stopping to ask the member and taking the member out of the line-up end it.|
|Instance|One installation of Adunata, run by one ensemble.|
|Operator|The person who installs, configures and updates an instance.|
|Outbox|The table in which Adunata stores each mail before a background task sends it.|
|First organizer|The organizer whom the operator names in the configuration, so that someone can sign in to a new instance.|
|Reminder|The mail that an organizer sends to every member of a gathering who has not answered. It carries a new personal link. The reminder of a project goes to every active member of the line-up who has not answered one or more gatherings of the project that take responses, names those gatherings in one mail and carries a new link to the project.|
|Cancellation|The act of an organizer that marks a gathering as cancelled and informs by mail every notified member and every member a mail of a project named the gathering to. A cancelled gathering stays visible to organizers until one of them deletes it.|
|Revocation|The act of an organizer that makes a personal link invalid without sending a new one.|
|Deadline for responses|The optional number of days before the first day of a gathering after which a member can only decline.|
|Beds|Whether a member who comes needs beds, offers beds or needs none, with their number.|
|Car|Whether a member who comes arrives by car, arrives without one or looks for a ride, and with a car the free seats from 0 to 8, not counting the driver. Only organizers see it.|
|Calendar file|The file in iCalendar format that describes a gathering. Members download it from the response page and receive it with mail about the gathering.|
|Local mode|The mode of `adunata serve --local` for debug runs on `localhost`, which writes sign-in links to the log.|
|Mail confinement|The state in which Adunata sends every mail to one redirect address instead of its recipient. Two settings turn it on, and only `adunata serve --dev` accepts them.|
|Feature module|A module of the server that owns one part of the domain with its routes, its rules and its tables.|
|Technical module|A module of the server that solves one problem for several feature modules.|
|Day strip|The row of cells that shows the days of a gathering, one cell per day or, for a long gathering, its first day, its number of days and its last day.|
|Presence bar|The line divided into the days of a gathering on which a member's period of presence shows, filled when firm and hatched when tentative.|
|Reading width|The width of pages that people read or fill in, such as the response page and the forms.|
|Listing width|The width of pages with a list, such as the overview of a gathering and the list of members.|
