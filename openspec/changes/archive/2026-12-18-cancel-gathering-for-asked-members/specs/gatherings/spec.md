## MODIFIED Requirements

### Requirement: Cancel gatherings
An organizer SHALL be able to cancel a gathering that has not ended. A cancelled gathering SHALL stay visible to organizers as cancelled until an organizer deletes it. Adunata SHALL inform by mail every member who has a notified invitation at the gathering and every member to whom a mail of a project named the gathering, also an inactive one, once per member, and no member who is taken out there. A member who is neither notified nor named SHALL get no mail. The subject of that mail SHALL name the title and the span of the gathering, separated by a comma, with the same prefix as the browser tab of a cancelled response page.

#### Scenario: Cancellation mail
- **WHEN** an organizer cancels a gathering
- **THEN** Adunata sends every notified member at the gathering a mail in the member's language that names the cancelled gathering, and its subject reads `<prefix>: <title>, <span>` with the span in the member's language, for example `Cancelled: Probenwochenende, March 12–14, 2027`, in German `Abgesagt: Probenwochenende, 12.–14. März 2027`

#### Scenario: Not notified member gets no cancellation
- **WHEN** an organizer cancels a gathering with one notified and one not notified invitation, and no mail of a project named the gathering to the member of the second one
- **THEN** Adunata queues the cancellation mail for the notified member only

#### Scenario: Notified inactive member gets the cancellation
- **WHEN** an organizer cancels a gathering in a project at which a notified member stands who was deactivated since
- **THEN** Adunata queues the cancellation mail for that member

#### Scenario: Asked member gets the cancellation
- **WHEN** a mail of the project "Weihnachtsoratorium 2027" named the gathering "Probenwochenende" to the asked member Clara, who has no invitation there, and an organizer cancels "Probenwochenende"
- **THEN** the outbox holds one new mail for Clara with her `member_id`, an empty `invitation_id`, an empty `project_id`, the subject "Cancelled: Probenwochenende, <span>", in German "Abgesagt: Probenwochenende, <span>", the content of a cancellation mail and the calendar file that the cancellation mail of a notified member at the gathering carries

#### Scenario: Named member with an invitation that is not notified
- **WHEN** a mail of a project named the gathering to Clara, her invitation there is not notified and not taken out, and an organizer cancels the gathering
- **THEN** the outbox holds one new cancellation mail for Clara with an empty `invitation_id`

#### Scenario: One mail per member
- **WHEN** mails of two projects named the gathering to Clara, a mail of a project named it to Mia, who also has a notified invitation there, and an organizer cancels the gathering
- **THEN** the outbox holds exactly one new cancellation mail for Clara and exactly one for Mia, and Mia's mail carries the id of her invitation as before

#### Scenario: Taken out member gets no cancellation
- **WHEN** a mail of a project named the gathering to Clara, she is taken out at the gathering, whether by hand or by leaving a line-up, and an organizer cancels the gathering
- **THEN** the outbox holds no new mail for Clara

#### Scenario: Inactive asked member gets the cancellation
- **WHEN** a mail of a project named the gathering to Clara, she was deactivated since, and an organizer cancels the gathering
- **THEN** the outbox holds one new cancellation mail for Clara

#### Scenario: Gathering left the project after the mail
- **WHEN** a mail of the project "Weihnachtsoratorium 2027" named the gathering to Clara, the gathering then left that project and an organizer cancels it
- **THEN** the outbox holds one new cancellation mail for Clara

### Requirement: Delete gatherings
An organizer SHALL be able to delete every gathering, whether it is open, cancelled or has ended, through `DELETE /api/gatherings/{id}`. Adunata SHALL then delete the gathering together with its invitations, their responses, its place in projects, the stored declines of asked members, the records of project mails and old links that name it and every mail about its invitations in the outbox except a cancellation mail that still waits, which SHALL stay and go out. Nothing SHALL restore it. The projects of the gathering SHALL stay.

#### Scenario: Delete an open gathering
- **WHEN** an organizer sends `DELETE /api/gatherings/{id}` for an open gathering with invitations, responses and a project
- **THEN** the answer has status 204, `GET /api/gatherings/{id}` answers 404, no row of `invitations`, `responses`, `gathering_projects`, `asked_declines`, `project_mail_gatherings` or `project_link_old_links` names the gathering or its invitations, and the project still exists

#### Scenario: Delete a cancelled or ended gathering
- **WHEN** an organizer deletes a gathering that is cancelled and then one whose last day lies in the past
- **THEN** both answers have status 204 and both gatherings are gone

#### Scenario: Waiting mail of the invitations goes
- **WHEN** an invitation mail or a reminder of the gathering still waits in the outbox and an organizer deletes the gathering, whether it is open or was cancelled after the mail was queued
- **THEN** that mail is no longer in the outbox

#### Scenario: Waiting cancellation mail of a cancelled gathering goes
- **WHEN** an organizer cancels a gathering, deletes it before the cancellation mail is sent, and the cancellation mail to a notified member and the one to an asked member still wait
- **THEN** both cancellation mails stay in the outbox with an empty `invitation_id`, the delivery sends both, and the deletion queues no other mail

#### Scenario: Without a session
- **WHEN** a request without an organizer session sends `DELETE /api/gatherings/{id}`
- **THEN** the answer has status 401 and the gathering stays

#### Scenario: Unknown gathering
- **WHEN** an organizer sends `DELETE /api/gatherings/{id}` for an id no gathering has
- **THEN** the answer has status 404 and the outbox holds no new mail

#### Scenario: Personal link of a deleted gathering
- **WHEN** a member opens the personal link of an invitation to a deleted gathering
- **THEN** Adunata shows the page of an invalid link

### Requirement: Mail on deleting an open gathering
Deleting a gathering that is neither cancelled nor ended SHALL queue the cancellation mail for every member a cancellation of the gathering would reach, with the texts and the calendar file a cancellation of the gathering would send. The calendar file SHALL carry `STATUS:CANCELLED` and a `SEQUENCE` one higher than before. The mail SHALL belong to the member and to no invitation, so it stays in the outbox after the gathering is gone and is delivered.

#### Scenario: Notified members get the cancellation mail
- **WHEN** an organizer deletes an open, never changed gathering "Probenwochenende" with two notified invitations, one invitation not notified yet and one member taken out, and no mail of a project named it
- **THEN** the outbox holds exactly two new mails, one for each notified member, each with an empty `invitation_id`, the member's `member_id`, the subject "Cancelled: Probenwochenende, <span>", in German "Abgesagt: Probenwochenende, <span>", the content of a cancellation mail and a calendar file with the `UID` of the gathering, `STATUS:CANCELLED` and `SEQUENCE:1`

#### Scenario: Asked members get the cancellation mail
- **WHEN** an organizer deletes an open gathering with one notified invitation of Mia, where mails of two projects named the gathering to the asked member Clara and a mail of a project named it to Mia too
- **THEN** the outbox holds exactly two new mails, one for Mia and one for Clara, each with an empty `invitation_id` and a calendar file with `STATUS:CANCELLED`

#### Scenario: Mail survives the deletion and is sent
- **WHEN** the deletion of an open gathering has queued a cancellation mail and the delivery runs afterwards
- **THEN** the mail is delivered to the member

#### Scenario: No mail for a cancelled gathering
- **WHEN** an organizer deletes a gathering that is cancelled
- **THEN** the outbox holds no new mail

#### Scenario: No mail for an ended gathering
- **WHEN** an organizer deletes a gathering whose last day lies in the past and that has notified invitations
- **THEN** the outbox holds no new mail

#### Scenario: No mail through a line-up alone
- **WHEN** an organizer deletes an open gathering of a project where a member of the line-up has an invitation that is not notified and to whom no mail of a project named the gathering
- **THEN** that member gets no mail

### Requirement: Sentence of consequence of a deletion
Above the button the section SHALL show the consequence of the deletion. When the deletion sends mails, it SHALL name their number and say that all responses are lost. When it sends no mail and a response exists, it SHALL only say that all responses are lost. When it sends no mail and no response exists, there SHALL be no such sentence. The number SHALL count the members who get the cancellation mail on a deletion, asked members included, as the field `cancellationMails` of `GET /api/gatherings/{id}/overview` states it. That field SHALL be 0 for a gathering that is cancelled or ended.

#### Scenario: Open gathering with mails
- **WHEN** an organizer opens an open gathering with 12 notified invitations
- **THEN** the section reads "12 members get the cancellation mail. All responses are lost.", in German "12 Mitglieder bekommen die Mail zur Absage. Alle Rückmeldungen gehen verloren."

#### Scenario: Open gathering with one mail
- **WHEN** an organizer opens an open gathering with one notified invitation
- **THEN** the section reads "One member gets the cancellation mail. All responses are lost.", in German "Ein Mitglied bekommt die Mail zur Absage. Alle Rückmeldungen gehen verloren."

#### Scenario: Asked members in the count
- **WHEN** an organizer opens an open gathering with 10 notified invitations, where mails of projects named the gathering to two asked members without an invitation there and to one of the 10 notified members
- **THEN** `GET /api/gatherings/{id}/overview` answers with `cancellationMails` 12 and the section reads "12 members get the cancellation mail. All responses are lost.", in German "12 Mitglieder bekommen die Mail zur Absage. Alle Rückmeldungen gehen verloren."

#### Scenario: Count of a cancelled or ended gathering
- **WHEN** an organizer requests the overview of a cancelled gathering and of an ended one, each with notified invitations and members a mail of a project named it to
- **THEN** both answers carry `cancellationMails` 0

#### Scenario: Cancelled gathering with responses
- **WHEN** an organizer opens a cancelled or ended gathering where a member accepted, declined or answered maybe
- **THEN** the section reads "All responses are lost.", in German "Alle Rückmeldungen gehen verloren."

#### Scenario: Nothing follows
- **WHEN** an organizer opens a gathering whose overview carries `cancellationMails` 0 and that has no response
- **THEN** the section shows no sentence between heading and button
