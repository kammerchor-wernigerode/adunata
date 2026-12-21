# Runtime view

## Sign-in

An organizer requests a sign-in link on a laptop and opens the mail on a phone or on the same laptop. The sequence shows the building blocks that take part, see [ADR 0010](../decisions/0010-sign-in-by-mail-link.md) for the reasons.

```mermaid
sequenceDiagram
  actor Organizer
  participant Client
  participant access
  participant members
  participant mail
  participant Mailserver as Mail server
  Organizer->>Client: enters mail address
  Client->>access: POST /api/sign-in-requests
  access->>access: checks limits per network address
  access->>members: finds active organizer by address
  access->>access: checks limit per address, stores hash of new secret
  access->>mail: adds sign-in mail to the outbox
  access-->>Client: 202, the same answer for every address
  mail->>Mailserver: delivers in the background, then clears the content
  Organizer->>Client: opens /sign-in#secret from the mail and presses the button
  Client->>access: POST /api/sessions with Authorization Bearer secret
  access->>access: redeems the link in one UPDATE, stores hash of session secret
  access-->>Client: 201 with the session cookie
  Client->>access: GET /api/session with the cookie
  access->>members: loads the active organizer
  access-->>Client: 200 with the organizer
```

|Step|Building block|What happens|
|-|-|-|
|Request|`access`|Counts the request against the network address and then the links of the address in the last hour. Only for an active organizer within both limits it stores a link and queues its mail. The answer is always 202.|
|Delivery|`mail`|Sends the mail from the outbox with the organizer's name and clears its content once the mail server accepts it.|
|Confirmation|Client|Reads the secret from the fragment, which the browser never sends, and sends it only in the `Authorization` header when the organizer presses the button.|
|Redemption|`access`|Marks the link as used in the statement that finds it, so a second request fails. It starts a session for 14 days.|
|Every later request|`access`, `members`|The extractor for organizer routes loads the session with its member and rejects the request unless the member is still an active organizer.|

## Inviting members

An organizer chooses active members, checks the choice and invites them to a gathering. Mail leaves through the outbox, see [ADR 0006](../decisions/0006-outbox-for-mail.md), and loses its content once its delivery ends, see [ADR 0013](../decisions/0013-mail-loses-its-content-once-its-delivery-ends.md).

```mermaid
sequenceDiagram
  actor Organizer
  participant Client
  participant invitations
  participant gatherings
  participant members
  participant mail
  participant Mailserver as Mail server
  Organizer->>Client: ticks members, applies preselections, checks the choice and sends
  Client->>invitations: POST /api/gatherings/{id}/invitations with the chosen memberIds
  invitations->>gatherings: finds the gathering, refuses if cancelled, ended or in a project
  invitations->>members: lists the chosen active members
  loop each chosen member not invited yet
    invitations->>invitations: stores the invitation with the hash of a new secret
    invitations->>mail: adds the mail with the personal link in the member's language
  end
  invitations-->>Client: 201 with the number of invitations
  mail->>Mailserver: delivers each mail, then clears its content
```

|Step|Building block|What happens|
|-|-|-|
|Choose|Client|The organizer chooses the members on a page of the client, as the [invitations specification](../../openspec/specs/invitations/spec.md) describes. This step is no check of the server.|
|Check|`invitations`, `gatherings`|A cancelled or ended gathering takes no invitations. A gathering in a project takes none either, because its members come from the line-up.|
|Invite|`invitations`|One transaction stores every new invitation and its mail, so a failure leaves neither behind. A unique key per gathering and member skips members who are invited already.|
|Deliver|`mail`|Each mail goes out with the member's name and loses recipient, subject and bodies once the mail server accepts it or it fails for good. The list of invitations shows where the newest mail of each stands.|

## Inviting members to a project

An organizer chooses active members on the selection of a project and asks them for the whole project. Each member gets one mail with a new link to the project, which names the open gatherings of the project. A member who is asked already gets the mail "Invite again", and the new link replaces the old one. The same route invites one asked member again from the page of the member. The reminder of the project goes to the members that the requirement "Recipients of the reminder of a project" of the [projects specification](../../openspec/specs/projects/spec.md) names. "Remind line-up" mails every recipient and "Resend" mails one member. The reminder gives each of them a new link to the project as [personal links](08-cross-cutting-concepts.md#personal-links) describe.

```mermaid
sequenceDiagram
  actor Organizer
  participant Client
  participant project_links
  participant projects
  participant gatherings
  participant invitations
  participant mail
  Organizer->>Client: ticks members, checks the choice and sends
  Client->>project_links: POST /api/projects/{id}/invitations with the chosen memberIds
  project_links->>projects: locks the project
  project_links->>gatherings: locks the gatherings of the project that have not ended and reads them
  project_links->>project_links: refuses when none takes responses
  loop each chosen active member not in the line-up
    project_links->>invitations: leaves out the gatherings where an organizer took the member off by hand
    project_links->>project_links: stores the hash of a new secret, asks the member and records the named gatherings
    project_links->>invitations: marks the invitations at the named gatherings notified
    project_links->>mail: adds the first mail of the project or the mail "Invite again", with the link and one calendar file
  end
  project_links-->>Client: 201 with the number of invited members
```

|Step|Building block|What happens|
|-|-|-|
|Lock|`projects`, `gatherings`|The route locks the project before its gatherings, in the order of every writer of a line-up, so a join through the link, a save of the line-up and a second press wait until the commit.|
|Check|`project_links`|The route refuses or skips members under the lock, as the capability `projects` states, and creates nothing when it refuses. Without chosen members it asks every active member neither asked nor in the line-up, so no asked member gets a mail again without being chosen.|
|Ask|`project_links`, `invitations`, `mail`|One transaction asks each member, records the gatherings the mail names and queues the mail. An invitation that the member has at a named gathering already turns notified. The capability `projects` states the rules.|
|Remind|`project_links`, `invitations`, `mail`|`POST /api/projects/{id}/reminders` takes the same lock of the project and its gatherings. It skips "Check" and "Ask" of the invitation route and never refuses. Without a recipient it queues nothing and answers 201 with the count 0. Otherwise one transaction replaces or creates the link of each recipient, records the gatherings the reminder names, marks the invitations there notified and queues the reminder.|
|Join|`invitations`, `project_links`|When the member later stands at a gathering through any line-up, by joining it, by turning active again or because the gathering joins a project, `invitations` places the member and asks `project_links` which of the invitations it created or let stand again lie at a gathering that a mail of any project named to the member. It marks those notified. Placing already skips cancelled and ended gatherings, and an invitation that an organizer took back by hand is no such invitation.|

## Placing a line-up and notifying it

An organizer adds members to the line-up of a project and later sends them the invitation mail from the overview of a gathering. Placing stores invitations without a mail and without a personal link. Notifying gives each a link and queues its mail through the outbox.

```mermaid
sequenceDiagram
  actor Organizer
  participant Client
  participant projects
  participant gatherings
  participant invitations
  participant project_links
  participant mail
  Organizer->>Client: ticks members on the page "Edit line-up" and saves
  Client->>projects: POST /api/projects/{id}/line-up with the memberIds
  projects->>projects: locks the project
  projects->>gatherings: locks the gatherings of the project that have not ended
  projects->>projects: adds the active members to the line-up
  projects->>invitations: places the added members at the locked gatherings
  invitations->>invitations: stores each invitation as not notified, without a secret
  invitations->>project_links: reads which of the placed invitations a mail of a project named
  invitations->>invitations: marks those invitations notified
  projects-->>Client: 201 with the number of placed members not notified at one gathering or more
  Organizer->>Client: chooses "Notify members" on the overview and confirms
  Client->>invitations: POST /api/gatherings/{id}/notifications
  invitations->>gatherings: locks the gathering, refuses if cancelled or ended
  loop each active member not notified yet
    invitations->>invitations: stores the hash of a new secret and marks the invitation notified
    invitations->>mail: adds the invitation mail with the personal link
  end
  invitations-->>Client: 201 with the number of members notified
```

|Step|Building block|What happens|
|-|-|-|
|Lock|`projects`, `gatherings`|Every writer locks the project before its gatherings and the gatherings before their invitations, so a gathering that joins the project at the same time waits and then draws the new members itself.|
|Place|`invitations`, `projects`, `project_links`|One function places line-ups for every caller: adding to a line-up, a gathering that joins a project and a member who turns active. It skips a gathering that is cancelled or ended and a member who has an invitation there already, unless the member was taken out there by leaving a line-up. A new invitation is notified at once where a mail of any project named its gathering to the member, see [inviting members to a project](#inviting-members-to-a-project).|
|Notify|`invitations`, `mail`|One transaction gives each invitation of an active member that is not notified yet a link and queues its mail, as the [invitations specification](../../openspec/specs/invitations/spec.md) describes.|

## Taking members out

An organizer takes members out of the line-up of a project with `POST /api/projects/{id}/line-up`, either by clearing ticks on the page "Edit line-up" or from the page of one member in the project. An organizer takes members off one gathering and back with `POST /api/gatherings/{id}/line-up`, from the page of one invitation, the list "Taken out" of the overview or the page "Line-up at this gathering". Neither sends a mail.

```mermaid
sequenceDiagram
  actor Organizer
  participant Client
  participant projects
  participant gatherings
  participant invitations
  participant project_links
  participant responses
  participant mail
  Organizer->>Client: clears ticks on the page "Edit line-up" and saves
  Client->>projects: POST /api/projects/{id}/line-up with memberIds and removedMemberIds
  projects->>projects: locks the project
  projects->>gatherings: locks the gatherings of the project that have not ended
  projects->>projects: deletes the removed members from the line-up
  projects->>invitations: takes the removed members out at the locked gatherings
  invitations->>invitations: marks each invitation unless another line-up of the gathering holds the member
  invitations->>responses: deletes the responses of the marked invitations
  invitations->>mail: drops the waiting mail of the marked invitations at gatherings that are not cancelled
  projects->>project_links: ends the link and the asked state of the removed members
  projects->>projects: adds the active members to the line-up
  projects->>invitations: places the added members at the open gatherings among the locked ones
  projects-->>Client: 201 with the number of placed members not notified at one gathering or more and of members taken out
  Organizer->>Client: clears ticks on the page "Line-up at this gathering" and saves
  Client->>invitations: POST /api/gatherings/{id}/line-up with takeOff and takeBack
  invitations->>projects: locks the projects of the gathering for share
  invitations->>gatherings: locks the gathering, refuses if cancelled or ended
  invitations->>invitations: marks the invitations to take off and clears the mark of those to take back
  invitations->>responses: deletes the responses of the invitations taken off
  invitations->>mail: drops their waiting mail
  invitations-->>Client: 200 with the numbers taken off and taken back
```

|Step|Building block|What happens|
|-|-|-|
|Lock|`projects`, `gatherings`, `invitations`|Both routes lock projects before gatherings and gatherings before invitations, in the order of every writer of a line-up. Saving a line-up deletes its rows before it takes members out, so the check for another line-up sees the line-ups as they end up. A change at one gathering waits for a change of one of its line-ups.|
|Take out|`invitations`, `project_links`|One function takes the members who leave a line-up out at the gatherings that `projects` locked and leaves them where another line-up of the gathering holds them. In the same transaction `project_links` ends the link of each removed member to the project and the asked state, so the old link fails even after the member is added again.|
|Take off and back|`invitations`|Taking off marks the invitation as taken off by hand, a mark that placing never clears. Taking back clears the mark and the link.|
|Lapse|`responses`, `mail`|Taking out and taking off share one step that deletes the responses of the invitations taken out, at a cancelled gathering too. It also drops the mail about them that waits in the outbox, except at a cancelled gathering, whose waiting mail tells of the cancellation. The requirements "Taking a member off one gathering" of the [responses specification](../../openspec/specs/responses/spec.md) and "Taking a member out of the line-up" of the [projects specification](../../openspec/specs/projects/spec.md) say which responses lapse. The requirement "Mails after taking a member out of the line-up" of the [projects specification](../../openspec/specs/projects/spec.md) says which mail lapses.|

## Answering through a personal link

A member opens the personal link from the invitation mail and answers. See [ADR 0011](../decisions/0011-personal-links-in-the-url-fragment.md) for why the secret stays in the fragment and [ADR 0012](../decisions/0012-wall-clock-times-in-the-instance-time-zone.md) for the times.

```mermaid
sequenceDiagram
  actor Member
  participant Client
  participant responses
  participant invitations
  participant gatherings
  Member->>Client: opens /invitation#secret
  Client->>responses: GET /api/invitation with Authorization Bearer secret
  responses->>invitations: extractor PersonalLink resolves the hash of the secret
  invitations->>gatherings: loads the gathering
  responses->>responses: decides from the date of the instance whether the member can answer
  responses-->>Client: gathering, state, stored response and attendees
  Member->>Client: chooses status, period, beds, car and comment
  Client->>responses: PUT /api/invitation/response
  responses->>responses: validates against the days of the gathering and stores
  responses-->>Client: 200 with the stored values, announced on the page
```

|Step|Building block|What happens|
|-|-|-|
|Open|`responses`, `invitations`|An unknown or revoked secret ends in status 404 that names nothing. Otherwise the page shows the gathering, the member's stored response and who comes.|
|State|`responses`, `gatherings`|`responses` derives the state of the page from the gathering and the date of the instance. The state decides whether the page offers a form. The [responses specification](../../openspec/specs/responses/spec.md) defines the states.|
|Store|`responses`|Validates the answer against the days of the gathering and stores it with a note that the member changed it last. It stores the answer only while the invitation still carries the hash of the opened link, so an answer through a link that was replaced meanwhile stores nothing and ends in status 404.|

## Answering through a link to a project

A member asked for a project opens the link to the project, declines one gathering and then answers Yes to another, which puts the member in the line-up. The secret stays in the fragment as for a link to a gathering.

```mermaid
sequenceDiagram
  actor Member
  participant Client
  participant responses
  participant project_links
  participant projects
  participant gatherings
  participant invitations
  Member->>Client: opens /project#secret
  Client->>responses: GET /api/project with Authorization Bearer secret
  responses->>project_links: extractor ProjectLink resolves the hash of the secret
  responses->>project_links: reads the link again in the snapshot of the page
  responses-->>Client: project, gatherings and own answers
  Member->>Client: answers No on one card
  Client->>responses: PUT /api/project/gatherings/{id}/response
  responses->>projects: locks the project
  responses->>project_links: reads the link again
  responses->>responses: checks gathering, state and values without a lock of a gathering
  responses->>gatherings: locks the gatherings of the project that have not ended
  responses->>responses: checks again under the lock
  responses->>project_links: stores the decline
  responses-->>Client: 200 with the stored values
  Member->>Client: answers Yes on another card
  Client->>responses: PUT /api/project/gatherings/{id}/response
  responses->>projects: locks the project, checks, locks the gatherings that have not ended and checks again
  responses->>projects: joins the member to the line-up
  projects->>gatherings: locks the gatherings that have not ended, which the transaction holds already
  projects->>invitations: places the member at the locked gatherings
  invitations->>project_links: reads which of the placed invitations a mail of a project named
  invitations->>invitations: marks those invitations notified
  projects->>project_links: ends the asked state and hands over the declines
  projects->>responses: stores each handed-over decline
  responses->>invitations: records the answer at the invitation
  responses->>responses: stores the Yes
  responses-->>Client: 200 with the stored values
```

|Step|Building block|What happens|
|-|-|-|
|Open|`responses`, `project_links`|The extractor resolves the link, and the page reads it again inside its read-only snapshot, so the state of the member and the gatherings agree. The capability `projects` states which links work and what each member sees.|
|Lock|`responses`, `projects`, `gatherings`|Every answer locks the project first and reads the link again under that lock, so two cards that save at once never join the line-up twice. An answer that the checks refuse takes no further lock. Every other answer, a decline of an asked member included, then locks the gatherings of the project that have not ended, cancelled ones included, in ascending order and checks again, so a cancellation or a placement at the same moment is either seen by the answer or waits for it. Joining the line-up takes the same locks, which the transaction already holds.|
|Write|`project_links`, `projects`, `invitations`, `responses`|`project_links` stores a decline that has no invitation. `projects` joins the line-up, `invitations` marks the invitations it placed at gatherings that a mail of a project named to the member notified, `projects` hands over the stored declines, `invitations` records the answer at the invitation, and `responses` stores it. The capability `projects` and the [invitations specification](../../openspec/specs/invitations/spec.md) state the rules.|

## Joining a gathering with invited members

An organizer ticks a project for a gathering that already has invited members. The form first asks the server what the save would do and shows the step "Check the change". Saving from the step sends the confirmation the check returned, so the server refuses with `changed` once the outcome moved in between.

```mermaid
sequenceDiagram
  actor Organizer
  participant Client
  participant gatherings
  participant project_links
  participant invitations
  participant projects
  Organizer->>Client: ticks a project and chooses "Save"
  Client->>gatherings: POST /api/gatherings/{id}/join-check with the projectIds and the first and last day of the form
  gatherings-->>Client: counts per project, the project of the old link, members who leave and the confirmation
  Organizer->>Client: chooses "Save and add to the project"
  Client->>gatherings: PUT /api/gatherings/{id} with the joinConfirmation
  gatherings->>projects: locks the named projects in id order
  gatherings->>gatherings: locks this gathering and the unended gatherings of the projects in id order
  gatherings->>invitations: locks the invitations of the gathering
  gatherings->>gatherings: checks the values and the confirmation, writes the projects and the fields
  loop each member who leaves the gathering
    gatherings->>project_links: makes the member asked and keeps the old link for the project of the old link
    gatherings->>project_links: stores a decline with its comment
  end
  gatherings->>invitations: deletes the invitations of those members
  gatherings->>projects: joins the members who accepted to each new line-up
  projects->>invitations: places them at the locked gatherings
  gatherings->>invitations: places the line-ups at the gathering
  gatherings->>gatherings: compares the placed members with the confirmed outcome
  gatherings-->>Client: 200 with the saved gathering
  Client->>Client: opens the overview with the notice of the save
```

|Step|Building block|What happens|
|-|-|-|
|Check|`gatherings`|One function computes the outcome from the stored state and the days of the form for the check and for the save, so both agree. The first day the form holds decides the project of the old link. While the last day the form holds lies before today, no member of a line-up comes. The confirmation is a hash of that outcome with the members behind each count and, when a member becomes asked, the project of the old link. When every count is 0, the client saves at once without the step.|
|Lock|`gatherings`, `projects`, `invitations`|A save with a confirmation locks the projects first, then the gatherings by id and then the invitations of the gathering, in the order every writer of a line-up keeps. An answer through a link waits on its invitation until the join commits. A save without a confirmation that turns out to join a gathering with invited members is refused with `changed` before it writes anything. A save whose line-ups place other members at the gathering than the confirmed outcome names is refused with `changed` before the commit.|
|Write|`project_links`, `invitations`, `projects`|The members who leave the gathering become asked and lose their invitations, and a decline moves to the project with its comment. The others enter the line-up or stay as they are. The capability `projects` states who counts where and which project keeps the old link.|
|Arrive|Client, `responses`, `project_links`|An old link to the gathering answers 404 on `GET /api/invitation`. The response page then asks `GET /api/project` with the same secret and on 200 replaces its address with `/project#secret`, whose page names the gathering that moved. On a 404 it shows the invalid link, and when the request fails the page shows the error of the route. The [personal links](08-cross-cutting-concepts.md#personal-links) concept says how long the old link works.|

## Deleting a gathering

An organizer deletes a gathering from its overview. The client sends the request once the period ends in which the organizer may withdraw the deletion, as the capability `user-interface` states. The members who were told of an open gathering, by an invitation or by a mail of a project, learn that it is cancelled.

```mermaid
sequenceDiagram
  actor Organizer
  participant Client
  participant gatherings
  participant invitations
  participant mail
  participant Mailserver as Mail server
  Organizer->>Client: deletes the gathering and lets the withdraw period pass
  Client->>gatherings: DELETE /api/gatherings/{id}
  gatherings->>gatherings: locks the gathering
  gatherings->>invitations: cancels an open gathering
  invitations->>mail: detaches, at a gathering cancelled before, the waiting cancellation mails from their invitations
  invitations->>mail: adds a cancellation mail without invitation for each notified member and each member a mail of a project named the gathering to, unless taken out there
  gatherings->>gatherings: deletes the gathering, which deletes every row that refers to it
  gatherings-->>Client: 204
  Client->>Client: opens the gathering list with the notice of the deletion
  mail->>Mailserver: delivers each mail, then clears its content
```

|Step|Building block|What happens|
|-|-|-|
|Lock|`gatherings`|The deletion locks the row of the gathering like every change of it. A change that waits behind the deletion answers 404 once the deletion commits.|
|Cancel|`invitations`|An open gathering becomes cancelled and its calendar sequence rises, so each cancellation mail carries a calendar file that removes the event. Each member gets one mail, also one named by mails of two projects. The record of a project mail counts even after the gathering left that project. A gathering that is cancelled or ended already gets no new mail. Its cancellation mails that still wait lose their invitation instead. They were queued in the transaction that set the time of the cancellation, so a waiting mail queued at that time is a cancellation mail. The mails refer to the member and to no invitation, so they outlive the deletion. They go in before the deletion, and the invitations are locked before their waiting mails, because a member deleted at the same time locks the rows in that order.|
|Delete|`gatherings`|One transaction deletes the gathering. Foreign keys delete its invitations, their responses, its place in projects, the stored declines of asked members, the record of project mails that named it, the old links of project links that name it and the mails that still refer to an invitation, such as a waiting invitation or reminder. A waiting cancellation mail stays and goes out. Projects stay. A personal link of the gathering then opens the page of an invalid link.|
|Deliver|`mail`|The cancellation mails go out like any other mail of the outbox.|

## Deleting a section

An organizer deletes a section from its form. The client sends the request once the withdraw period ends, as the capability `ensemble-sections` states. The members of the section then have no section. A save of another section may tick some of these members at the same time.

```mermaid
sequenceDiagram
  actor Organizer
  participant Client
  participant sections
  participant members
  Organizer->>Client: deletes the section and lets the withdraw period pass
  Client->>sections: DELETE /api/sections/{id}
  sections->>sections: locks the order of the sections and the section
  sections->>members: locks the members of the section in the order of their ids
  sections->>sections: deletes the section, which leaves its members without a section
  sections-->>Client: 204
```

|Step|Building block|What happens|
|-|-|-|
|Lock|`sections`, `members`|The deletion locks the row of the section first and then its members in the order of their ids. A save of a section takes the same order, because it writes the name of the section before it locks the members it changes. So a deletion and a save that share members wait for each other and never deadlock. A deletion of a section that no longer exists answers 404.|
|Delete|`sections`|One transaction deletes the section. The foreign key sets the section of its members to none, and the other sections keep their order.|

## Start-up

The operator or the service manager runs `adunata serve`. The order matters, because each step fails before the next one causes an effect. The [installation guide](../operating/installation.md#commands) lists the exit statuses, see [ADR 0019](../decisions/0019-exit-statuses-from-sysexits-for-a-failed-start.md).

```mermaid
sequenceDiagram
  participant Manager as Service manager
  participant main
  participant configuration
  participant database
  participant mail
  participant responses
  participant access
  participant serving
  Manager->>main: adunata serve
  main->>configuration: reads and checks every setting
  configuration-->>main: typed settings or every problem at once
  main->>database: opens the pool
  database->>database: compares the schema with the binary, applies pending migrations
  main->>mail: starts the delivery task
  main->>responses: starts the retention task
  main->>main: opens the listen address
  main->>access: creates the first organizer if the instance has none
  main->>serving: serves the router
  serving-->>Manager: accepts requests until SIGTERM
```

|Step|Building block|What happens|
|-|-|-|
|Configuration|`main`, `configuration`|An invalid configuration ends the start before Adunata touches the database or opens a port.|
|Database|`database`|A database that is unreachable or newer than the binary ends the start. Otherwise the pending migrations run before any other module uses the pool.|
|Background tasks|`mail`, `responses`|Both tasks run inside the process of the server, so an instance is one process.|
|Organizers|`access`|The first organizer exists before the first request arrives, so someone can sign in.|
|Serving|`serving`|On SIGTERM it stops accepting connections and lets requests in progress finish. Mail that waits stays in the outbox.|

## Delivering mail from the outbox

The delivery task of `mail` runs for as long as the process runs. The scenario shows a mail server that rejects the first attempt. See [ADR 0006](../decisions/0006-outbox-for-mail.md) for the outbox and [ADR 0013](../decisions/0013-mail-loses-its-content-once-its-delivery-ends.md) for the content.

```mermaid
sequenceDiagram
  participant mail
  participant Database as PostgreSQL
  participant Mailserver as Mail server
  mail->>Database: locks the oldest mail that is due
  mail->>Mailserver: sends the mail
  Mailserver-->>mail: rejects it or does not answer
  mail->>Database: counts the attempt and sets a later time for the next one
  mail->>Database: locks the mail again once it is due
  mail->>Mailserver: sends the mail
  Mailserver-->>mail: accepts it
  mail->>Database: marks the mail as sent and clears its content
```

|Step|Building block|What happens|
|-|-|-|
|Pick|`mail`|One transaction locks a due mail and skips mail that another transaction holds, so two deliveries never pick the same mail at the same time. The mail counts as sent only when this transaction commits. If the process stops after the mail server accepted the mail and before the commit, the next delivery sends the mail again.|
|Retry|`mail`|Each failed attempt moves the next one further away. After the configured number of attempts the mail fails for good and loses its content too.|
|Result|`mail`|The outbox keeps the row with its time of delivery or failure. `invitations` reads it to show where the mail of an invitation stands.|

The [mail delivery specification](../../openspec/specs/mail-delivery/spec.md) holds the requirements for retries. The [configuration reference](../operating/configuration.md#settings) names the setting for the number of attempts.
