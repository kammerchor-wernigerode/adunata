# member-data-export Specification

## Purpose
Lets an organizer hand a person a complete, machine-readable copy of the data that Adunata stores about them, without a look into the database and without a secret in the file.

## Requirements

### Requirement: Export of one member
`GET /api/members/{id}/export` SHALL answer an organizer with one JSON file that holds the data Adunata stores about this member, whether the member is active or not. The export SHALL change nothing.

#### Scenario: Export
- **WHEN** an organizer requests the export of a member
- **THEN** Adunata answers with status 200, the content type `application/json` and one JSON object with exactly the keys `member`, `invitations`, `projects`, `changesToHear`, `mails` and `organizer`

#### Scenario: Inactive member
- **WHEN** an organizer requests the export of an inactive member with a response to a past gathering
- **THEN** the file holds the member with `"active": false` and the response

#### Scenario: Member without further data
- **WHEN** an organizer requests the export of a member who was just added
- **THEN** `invitations`, `projects`, `changesToHear` and `mails` are empty lists and `organizer` is `{"role": false, "signInLinks": [], "sessions": []}`

#### Scenario: Unknown member
- **WHEN** an organizer requests the export of an id that no member has
- **THEN** Adunata answers with status 404 and sends no file

### Requirement: Only organizers export
Only a request with the session of an organizer SHALL get the export. A personal link of a member SHALL give no access to it, and no command SHALL start it.

#### Scenario: No session
- **WHEN** a request without an organizer session asks for the export of a member
- **THEN** Adunata answers with status 401 and sends no file

#### Scenario: Personal link
- **WHEN** a request carries the secret of a working personal link of the member in the header `Authorization` and no session
- **THEN** Adunata answers with status 401 and sends no file

### Requirement: Data of this member only
The export SHALL hold no data of another member.

#### Scenario: Shared gathering and project
- **WHEN** Anna and Ben are invited to the same gathering, stand in the line-up of the same project, both answered with a comment and both have a waiting mail
- **THEN** the export of Anna holds neither the name, the mail address nor the comment of Ben

### Requirement: Name of the export file
The answer SHALL name the file as attachment `member-<id>.json`. The name SHALL hold no personal data besides the id.

#### Scenario: File name
- **WHEN** an organizer exports the member with the id 12
- **THEN** the browser saves the file as `member-12.json`

### Requirement: Values in the export
A key whose value is not stored SHALL be present with `null`. An instant SHALL be written in UTC as in RFC 3339, such as `2027-02-20T08:30:00Z`. Arrival and departure SHALL be the wall-clock time at the place of the gathering, without a time zone, such as `2027-03-14T18:00`. A gathering SHALL be written as an object with `id`, `title`, `firstDay` and `lastDay`, and a project as an object with `id` and `name`.

#### Scenario: Missing value
- **WHEN** an organizer exports a member without a section
- **THEN** the file holds `"section": null` in `member`

#### Scenario: Arrival
- **WHEN** a member stated an arrival on 14 March 2027 at 18:00 at the gathering "Rehearsal weekend"
- **THEN** the response holds `"arrival": "2027-03-14T18:00"` and its invitation holds the title "Rehearsal weekend" with both days

### Requirement: Member record in the export
`member` SHALL hold `id`, `firstName`, `lastName`, `mail`, `language`, `active`, `section`, `sheetMusicForm` and `createdAt`. `section` SHALL be an object with `id` and `name`. `sheetMusicForm` SHALL be `paper`, `digital` or `null`.

#### Scenario: Member with a section
- **WHEN** an organizer exports a member of the section "Alto"
- **THEN** `member` holds the names, the mail address, the language, the time of creation and a `section` with the name "Alto"

#### Scenario: Member with a sheet music form
- **WHEN** an organizer exports a member who uses digital sheet music
- **THEN** `member` holds `"sheetMusicForm": "digital"`

#### Scenario: Member without a sheet music form
- **WHEN** an organizer exports a member whose sheet music form is not specified
- **THEN** `member` holds `"sheetMusicForm": null`

### Requirement: Invitations in the export
`invitations` SHALL hold every stored invitation of the member, also one to a past or cancelled gathering and one that the member was taken out of. Each SHALL hold `id`, `gathering`, `createdAt`, `notified`, `takenOut`, `linkStored` and `response`. `takenOut` SHALL be `gathering`, `lineUp` or `null`. `linkStored` SHALL say whether the hash of a link is stored.

#### Scenario: Taken out
- **WHEN** an organizer took the member off a gathering and no line-up of a project of that gathering holds the member
- **THEN** the file holds the invitation with `"takenOut": "gathering"`

#### Scenario: No answer and no link
- **WHEN** a member is invited, not notified and has not answered
- **THEN** the invitation holds `"notified": false`, `"linkStored": false` and `"response": null`

### Requirement: Responses in the export
`response` SHALL hold `status`, `arrival`, `departure`, `beds`, `bedCount`, `car`, `freeSeats`, `comment`, `changedAt` and `changedBy`. The values of `status`, `beds`, `car` and `changedBy` SHALL be those of the overview of a gathering in the API.

#### Scenario: Full answer
- **WHEN** a member accepted with a period, needs 2 beds, comes by car with 3 free seats and left the comment "Late on Friday"
- **THEN** `response` holds `"status": "accepted"`, both times, `"beds": "need"`, `"bedCount": 2`, `"car": "drive"`, `"freeSeats": 3`, the comment, `"changedBy": "member"` and the time of the change

#### Scenario: Ride
- **WHEN** a member accepted and looks for a ride
- **THEN** `response` holds `"car": "ride"` and `"freeSeats": null`

### Requirement: Projects in the export
`projects` SHALL hold one entry for each project whose shortlist or line-up holds the member or that has a stored record of a link for the member. Each SHALL hold `project`, `shortlisted`, `inLineUp` and `link`. `link` SHALL be `null` without such a record and otherwise hold `asked`, `linkStored`, `createdAt`, `declines`, `gatheringsNamedInMail` and `gatheringsWithOldLink`. A decline SHALL hold `gathering`, `comment` and `changedAt`.

#### Scenario: Asked member with a decline
- **WHEN** a member who is asked for a project declined one of its gatherings with a comment
- **THEN** the entry holds `"inLineUp": false`, `"asked": true`, `"linkStored": true` and the decline with gathering, comment and time

#### Scenario: Record after "Stop asking"
- **WHEN** an organizer chose "Stop asking" for a member
- **THEN** the file still holds the project with `"inLineUp": false`, and its `link` holds `"asked": false`, `"linkStored": false` and the time of creation

#### Scenario: Record after "Remove from the line-up"
- **WHEN** an organizer removed a member with a link to the project from its line-up
- **THEN** the file still holds the project with `"inLineUp": false` and a `link` with `"linkStored": false`

#### Scenario: Line-up without a link
- **WHEN** a member stands in the line-up of a project and never got a mail of the project
- **THEN** the entry holds `"inLineUp": true` and `"link": null`

#### Scenario: Shortlisted member
- **WHEN** a project shortlists a member who never got a mail of the project
- **THEN** the entry holds the id and the name of the project, `"shortlisted": true`, `"inLineUp": false` and `"link": null`

#### Scenario: Member not on the shortlist
- **WHEN** a member is in the line-up of a project
- **THEN** the entry holds `"shortlisted": false`

#### Scenario: Gatherings behind a link
- **WHEN** a mail of the project named a gathering to the member and the hash of an old link to another gathering is stored
- **THEN** `gatheringsNamedInMail` holds the first gathering and `gatheringsWithOldLink` the second

### Requirement: Mails in the export
`mails` SHALL hold every stored message to the member. Each SHALL hold `state`, `about`, `queuedAt`, `attempts`, `plannedAttemptAt`, `sentAt`, `failedAt`, `linkExpiresAt`, `recipientName`, `recipientAddress`, `subject` and `calendar`. `state` SHALL be `waiting`, `sent` or `failed`. `about` SHALL be `invitation/<id>` or `project/<id>`, with an id that the file holds under `invitations` or `projects`, `sign-in/<id>` with the id of the member for a sign-in mail, or `null`.

#### Scenario: Waiting mail
- **WHEN** an invitation to the member with the id 7 waits in the outbox with a calendar file
- **THEN** the entry holds `"state": "waiting"`, `"about": "invitation/7"`, the name and address of the recipient, the subject and the text of the calendar file

#### Scenario: Sent mail
- **WHEN** a mail about a project was sent at the second attempt
- **THEN** the entry holds `"state": "sent"`, `"attempts": 2` and `sentAt`, and `recipientName`, `recipientAddress`, `subject` and `calendar` are `null`

#### Scenario: Sign-in mail
- **WHEN** a sign-in mail to the organizer whose member id is 5 was sent
- **THEN** the entry holds `"about": "sign-in/5"` and the time at which its link expires in `linkExpiresAt`

#### Scenario: Sign-in mail of an earlier release
- **WHEN** the outbox holds a sign-in mail that a release without this reference queued
- **THEN** the entry holds `"about": null` and the time at which its link expires in `linkExpiresAt`

### Requirement: Organizer data in the export
`organizer` SHALL hold `role`, `signInLinks` and `sessions`. A sign-in link SHALL hold `createdAt`, `expiresAt` and `usedAt`, and a session SHALL hold `expiresAt`.

#### Scenario: Organizer
- **WHEN** an organizer with one used sign-in link and one session is exported
- **THEN** `organizer` holds `"role": true`, the link with its three times and the session with its expiry

### Requirement: No secret in the export
The export SHALL hold neither the hash of a personal link, an old link, a sign-in link or a session nor the text or HTML content of a mail. It SHALL say of a waiting mail only what "Mails in the export" lists.

#### Scenario: Waiting mail with a link
- **WHEN** an invitation, a mail of a project and a sign-in mail wait for the same organizer and the organizer is exported
- **THEN** the file holds none of the three secrets, none of the stored hashes and no text of the three mails, and it holds the three records

### Requirement: One state of the data
All parts of the export SHALL show the data at one moment.

#### Scenario: Change during the export
- **WHEN** another request deletes the member after the export has read its first part
- **THEN** the file still holds the invitations, projects and mails of the member

### Requirement: Export on the page of a member
The page of a member SHALL offer the section "Export data", in German "Daten exportieren", between the form and the section "Delete member", in German "Mitglied löschen". It SHALL hold the link "Download JSON", in German "JSON herunterladen", which downloads the export. The link SHALL be a shadcn component. The page of a new member SHALL not offer the section. A failed download SHALL leave the page and its unsaved entries as they are.

#### Scenario: Link
- **WHEN** an organizer opens the page of the member with the id 12
- **THEN** the page shows the heading "Export data" and the link "Download JSON" with the address `/api/members/12/export`

#### Scenario: New member
- **WHEN** an organizer opens the page to add a member
- **THEN** the page shows no section "Export data"

#### Scenario: Failed download
- **WHEN** an organizer changed the last name in the form without saving, the session has expired and the organizer chooses "Download JSON"
- **THEN** the browser saves no file, and the page still shows the form with the changed last name

### Requirement: Texts next to the export
The section SHALL say "The stored data about { $name }, as a JSON file. Texts elsewhere that mention { $name } are not in it.", in German "Die gespeicherten Daten über { $name }, als JSON-Datei. Texte an anderer Stelle, die { $name } erwähnen, stehen nicht darin." It SHALL also show the notice about personal data that the overview shows next to "Download CSV". Both SHALL describe the link and show without hover or click.

#### Scenario: Texts
- **WHEN** an organizer opens the page of Anna Bergmann
- **THEN** the section reads "The stored data about Anna Bergmann, as a JSON file. Texts elsewhere that mention Anna Bergmann are not in it." and "The file holds personal data. It is not deleted automatically, so delete it once you no longer need it.", and the accessible description of the link holds both

#### Scenario: Narrow screen
- **WHEN** an organizer opens the page of a member with a long name in German at 390 px with the text enlarged to 200 %
- **THEN** the section shows its whole text and the whole label of the link, the link is at least 44 px high and the page scrolls only vertically

### Requirement: Changes still to hear in the export
`changesToHear` SHALL hold one entry for each gathering whose changed days, times, places or marks no mail told the member yet, as the capability `gathering-changes` keeps them. Each SHALL hold `gathering` as an invitation holds it and `heard` with the first day, the last day, the start and end time with their time zones, the places and the marks `daysProbable` and `placesProbable` that the member heard last. A member without such a gathering SHALL get an empty list.

#### Scenario: Change saved without a mail
- **WHEN** an organizer moved the gathering "Rehearsal weekend" from 12 March 2027 to 19 March 2027 without a mail and exports a member who was invited before
- **THEN** `changesToHear` holds one entry with the gathering "Rehearsal weekend" and a first day of `2027-03-12` in `heard`

#### Scenario: Nothing to hear
- **WHEN** an organizer exports a member whom a mail told every change of every gathering
- **THEN** `changesToHear` is an empty list

#### Scenario: Mark cleared without a mail
- **WHEN** an organizer clears the mark of the places of a gathering without a mail and exports a member who was invited before
- **THEN** `heard` holds `"placesProbable": true` and `"daysProbable": false`

### Requirement: Waiting mail about a change in the export
`mailWaits` of an entry in `changesToHear` SHALL say whether a mail about the change waits.

#### Scenario: Member who declined while a mail waits
- **WHEN** Ben declined, an organizer moves the gathering with a mail and exports Ben one minute later
- **THEN** `mailWaits` is true, because Ben gets the mail if he takes the decline back before it leaves
