## MODIFIED Requirements

### Requirement: Cancel gatherings
An organizer SHALL be able to cancel a gathering that has not ended. A cancelled gathering SHALL stay visible to organizers as cancelled. Adunata SHALL inform every notified member at the gathering by mail, also an inactive one, and no member who is not notified yet. The subject of that mail SHALL name the title and the span of the gathering, separated by a comma, with the same prefix as the browser tab of a cancelled response page.

#### Scenario: Cancellation mail
- **WHEN** an organizer cancels a gathering
- **THEN** Adunata sends every notified member at the gathering a mail in the member's language that names the cancelled gathering, and its subject reads `<prefix>: <title>, <span>` with the span in the member's language, for example `Cancelled: Probenwochenende, March 12–14, 2027`, in German `Abgesagt: Probenwochenende, 12.–14. März 2027`

#### Scenario: Not notified member gets no cancellation
- **WHEN** an organizer cancels a gathering with one notified and one not notified invitation
- **THEN** Adunata queues the cancellation mail for the notified member only

#### Scenario: Notified inactive member gets the cancellation
- **WHEN** an organizer cancels a gathering in a project at which a notified member stands who was deactivated since
- **THEN** Adunata queues the cancellation mail for that member

### Requirement: Joining and leaving projects
Only a gathering that is neither cancelled nor ended and to which no member is invited SHALL join a project. Adunata SHALL refuse every other join: a cancelled gathering with the code `cancelled`, a gathering with an invited member with the code `invited`, both at the field `projectIds`, and an ended gathering as every change of it with the code `ended`. A gathering that joins a project SHALL draw its members from the line-up of the project, as "Gathering draws from the line-up" of `projects` describes. A gathering SHALL leave a project at any time its form is open, and everyone invited to it SHALL stay invited. A gathering in a project SHALL receive no invitation through the action to invite. A project that no longer exists SHALL be refused with the code `deleted` at the field `projectIds` and its id as `conflict`. Joining or leaving a project SHALL send no mail.

#### Scenario: Join without invitations
- **WHEN** an organizer ticks the project Weihnachtsoratorium for a gathering without invited members and saves
- **THEN** the gathering lies in Weihnachtsoratorium and every active member of its line-up stands at it, not notified yet

#### Scenario: Join with invitations
- **WHEN** an organizer saves a gathering with an invited member and a project it does not lie in yet
- **THEN** Adunata refuses the change with the code `invited` at `projectIds` and keeps the gathering as it was

#### Scenario: Join of a cancelled gathering
- **WHEN** an organizer saves a cancelled gathering with a project it does not lie in yet
- **THEN** Adunata refuses the change with the code `cancelled` at `projectIds`

#### Scenario: Join of an ended gathering
- **WHEN** an organizer saves an ended gathering with a project it does not lie in yet
- **THEN** Adunata refuses the change with the code `ended`

#### Scenario: Leave with invitations
- **WHEN** an organizer removes the tick of a project from a gathering with invited members and saves
- **THEN** the gathering lies no longer in the project, every invitation stays and the outbox of mails holds no new mail

#### Scenario: Project deleted meanwhile
- **WHEN** an organizer saves a gathering with a ticked project that was deleted meanwhile
- **THEN** Adunata refuses it with the code `deleted` at `projectIds` with the id of that project as `conflict` and stores nothing

### Requirement: Rows of the gathering list
Each row SHALL show a date block, the title as a link, the location and the state of the responses: for a gathering with invitations that is not cancelled, a tally bar and the counts accepted, tentative, declined and pending as text, and for an upcoming one the note about the deadline. A cancelled gathering SHALL show the label "Cancelled", in German "Abgesagt", and one sentence with the number of invited members who were notified and so received the cancellation, never a tally bar. A cancelled gathering with invitations but none notified SHALL read "Nobody was told of the cancellation.", in German "Niemand hat eine Absage bekommen." A row in the group of a project SHALL name the other projects of its gathering below the location, muted in small text, as "also in Passion", in German "auch in Passion", with several names by name ignoring case and joined as places are joined. In the list by date, upcoming and past, a row of a gathering in one or more projects SHALL show "Part of {names}", in German "Teil von {names}", below the location, muted in small text and without a link, as "Page about one gathering" of `user-interface` describes the line. A row that stands under a project, in the group of a project or on the page of a project, SHALL never show "Part of". A row of the section "Without project" SHALL name no project.

#### Scenario: Cancelled gathering in a year
- **WHEN** an open year holds a cancelled past gathering to which 3 notified members were invited
- **THEN** its row shows the label "Cancelled", in German "Abgesagt", with a dashed edge, no tally bar and "3 invitees were told of the cancellation.", in German "3 Eingeladene haben eine Absage bekommen."

#### Scenario: Row with responses
- **WHEN** an upcoming gathering has 18 accepted, 3 tentative, 6 declined and 4 pending invitations and its last day to answer is 25 February 2027
- **THEN** its row shows a date block, the title as a link, the location, a tally bar, "18 yes, 3 maybe, 6 no, 4 pending", in German "18 Ja, 3 vielleicht, 6 Nein, 4 offen", and "Answers until 02/25/2027", in German "Antworten bis 25.02.2027"

#### Scenario: Deadline passed
- **WHEN** the last day to answer of an upcoming gathering with invitations has passed
- **THEN** its row reads "The deadline has passed.", in German "Die Frist ist abgelaufen.", below the counts

#### Scenario: No deadline or past gathering
- **WHEN** an upcoming gathering with invitations has no deadline, or a gathering with invitations is past
- **THEN** its row shows the counts and no note about the deadline

#### Scenario: No invitations
- **WHEN** a gathering that is not cancelled has no invitations
- **THEN** its row reads "Nobody invited yet.", in German "Noch niemand eingeladen.", and shows no tally bar

#### Scenario: Cancelled with one or no invitee
- **WHEN** a cancelled gathering had one notified invitation, or no invitation
- **THEN** its row reads "One invited person was told of the cancellation." or "Nobody was invited.", in German "Eine eingeladene Person hat eine Absage bekommen." or "Niemand war eingeladen."

#### Scenario: Cancelled with members who were not notified
- **WHEN** a cancelled gathering in a project had 5 invitations, 2 of them notified
- **THEN** its row reads "2 invitees were told of the cancellation."

#### Scenario: Cancelled without a notified member
- **WHEN** a cancelled gathering in a project had 5 invitations and none was notified
- **THEN** its row reads "Nobody was told of the cancellation.", in German "Niemand hat eine Absage bekommen."

#### Scenario: Also in another project
- **WHEN** a gathering lies in the projects Weihnachtsoratorium and Passion and the organizer looks at its row in the group of Weihnachtsoratorium
- **THEN** the row reads "also in Passion", in German "auch in Passion", below the location, and shows no "Part of", in German "Teil von"

#### Scenario: Also in two other projects
- **WHEN** a gathering lies in the projects Weihnachtsoratorium, passion and Johannes and the organizer looks at its row in the group of Weihnachtsoratorium in English
- **THEN** the row reads "also in Johannes and passion"

#### Scenario: Row of a gathering in projects
- **WHEN** an organizer opens the gathering list by date with an upcoming gathering in the projects "Weihnachtsoratorium 2027" and "Passion 2028" and an open past year with a gathering in the project "Passion 2028"
- **THEN** the upcoming row shows "Part of Passion 2028 and Weihnachtsoratorium 2027", in German "Teil von Passion 2028 und Weihnachtsoratorium 2027", below the location, muted in small text and without a link
- **AND** the past row shows "Part of Passion 2028", in German "Teil von Passion 2028", below the location

#### Scenario: Row of a gathering without a project
- **WHEN** the gathering list by date shows a gathering that lies in no project
- **THEN** its row shows no "Part of", in German "Teil von"

#### Scenario: Row under a project
- **WHEN** an organizer opens the page of the project "Weihnachtsoratorium 2027" with a gathering that also lies in "Passion 2028"
- **THEN** the row of that gathering reads "also in Passion 2028", in German "auch in Passion 2028", below the location and shows no "Part of", in German "Teil von"

