## ADDED Requirements

### Requirement: Delete gatherings
An organizer SHALL be able to delete every gathering, whether it is open, cancelled or has ended, through `DELETE /api/gatherings/{id}`. Adunata SHALL then delete the gathering together with its invitations, their responses, its place in projects, the stored declines of asked members, the records of project mails and old links that name it and every mail about its invitations in the outbox. Nothing SHALL restore it. The projects of the gathering SHALL stay.

#### Scenario: Delete an open gathering
- **WHEN** an organizer sends `DELETE /api/gatherings/{id}` for an open gathering with invitations, responses and a project
- **THEN** the answer has status 204, `GET /api/gatherings/{id}` answers 404, no row of `invitations`, `responses`, `gathering_projects`, `asked_declines`, `project_mail_gatherings` or `project_link_old_links` names the gathering or its invitations, and the project still exists

#### Scenario: Delete a cancelled or ended gathering
- **WHEN** an organizer deletes a gathering that is cancelled and then one whose last day lies in the past
- **THEN** both answers have status 204 and both gatherings are gone

#### Scenario: Waiting mail of the invitations goes
- **WHEN** an invitation mail of the gathering still waits in the outbox and an organizer deletes the gathering
- **THEN** that mail is no longer in the outbox

#### Scenario: Waiting cancellation mail of a cancelled gathering goes
- **WHEN** an organizer cancels a gathering, deletes it before the cancellation mail is sent, and the mail of the cancellation still waits
- **THEN** the cancellation mail is gone from the outbox and the deletion queues no other mail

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
Deleting a gathering that is neither cancelled nor ended SHALL queue the cancellation mail for every member whose invitation is notified and not taken out, with the texts and the calendar file a cancellation of the gathering would send. The calendar file SHALL carry `STATUS:CANCELLED` and a `SEQUENCE` one higher than before. The mail SHALL belong to the member and to no invitation, so it stays in the outbox after the gathering is gone and is delivered.

#### Scenario: Notified members get the cancellation mail
- **WHEN** an organizer deletes an open, never changed gathering "Probenwochenende" with two notified invitations, one invitation not notified yet and one member taken out
- **THEN** the outbox holds exactly two new mails, one for each notified member, each with an empty `invitation_id`, the member's `member_id`, the subject "Cancelled: Probenwochenende, <span>", in German "Abgesagt: Probenwochenende, <span>", the content of a cancellation mail and a calendar file with the `UID` of the gathering, `STATUS:CANCELLED` and `SEQUENCE:1`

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
- **WHEN** an organizer deletes an open gathering of a project where a member of the line-up has an invitation that is not notified
- **THEN** that member gets no mail

### Requirement: Deletion waits for the lock of the gathering
The deletion SHALL lock the gathering before it reads or deletes anything and queue its mails and delete in one transaction, so it cannot interleave with a cancellation, an invitation, a change or a save of a line-up. A writer that waited for the lock of a gathering deleted meanwhile SHALL answer as for an unknown gathering.

#### Scenario: Deletion waits for a writer
- **WHEN** a transaction holds the lock of a gathering and an organizer deletes the gathering
- **THEN** the deletion answers only after that transaction ends

#### Scenario: Change after a deletion
- **WHEN** a change of a gathering waits for the lock that a deletion of the same gathering holds
- **THEN** the change answers 404 once the deletion commits

### Requirement: Section to delete a gathering
The overview of a gathering SHALL show a section "Delete gathering", in German "Treffen löschen", below the section of invitations, in every state of the gathering, once the overview of the responses has loaded. Its button "Delete gathering" SHALL follow "Withdraw instead of confirm" of the user interface with the withdraw period of ten seconds and the button that stops the time. It SHALL sit outside the page header.

#### Scenario: Section in every state
- **WHEN** an organizer opens an open gathering, a cancelled one and an ended one
- **THEN** each overview shows the heading "Delete gathering" with the button "Delete gathering", in German "Treffen löschen", with the variant `outline`, and the header of a cancelled or ended gathering still shows no "Edit gathering"

#### Scenario: Delete
- **WHEN** an organizer presses "Delete gathering" on the overview of "Probenwochenende" and waits ten seconds
- **THEN** no dialog appears, the request `DELETE /api/gatherings/{id}` goes out once and the gathering list opens

#### Scenario: Withdraw
- **WHEN** an organizer presses "Delete gathering" and then "Withdraw deletion", in German "Löschen widerrufen", within ten seconds
- **THEN** no request to delete goes out and the status region reads "Probenwochenende stays.", in German "Probenwochenende bleibt."

#### Scenario: Withdraw by leaving
- **WHEN** an organizer presses "Delete gathering" and opens another gathering within ten seconds
- **THEN** no request to delete goes out and the gathering stays

#### Scenario: Deletion fails
- **WHEN** the server answers the deletion with status 500
- **THEN** the section shows the text of `error-unexpected` in a region with `role="alert"` of its own and the overview stays open

#### Scenario: Gathering deleted meanwhile
- **WHEN** the server answers the deletion with status 404
- **THEN** the gathering list opens as after a deletion

### Requirement: Sentence of consequence of a deletion
Above the button the section SHALL show the consequence of the deletion. When the deletion sends mails, it SHALL name their number and say that all responses are lost. When it sends no mail and a response exists, it SHALL only say that all responses are lost. When it sends no mail and no response exists, there SHALL be no such sentence. The number SHALL count the invitations of the overview that are notified, and only for a gathering neither cancelled nor ended.

#### Scenario: Open gathering with mails
- **WHEN** an organizer opens an open gathering with 12 notified invitations
- **THEN** the section reads "12 members get the cancellation mail. All responses are lost.", in German "12 Mitglieder bekommen die Mail zur Absage. Alle Rückmeldungen gehen verloren."

#### Scenario: Open gathering with one mail
- **WHEN** an organizer opens an open gathering with one notified invitation
- **THEN** the section reads "One member gets the cancellation mail. All responses are lost.", in German "Ein Mitglied bekommt die Mail zur Absage. Alle Rückmeldungen gehen verloren."

#### Scenario: Cancelled gathering with responses
- **WHEN** an organizer opens a cancelled or ended gathering where a member accepted, declined or answered maybe
- **THEN** the section reads "All responses are lost.", in German "Alle Rückmeldungen gehen verloren."

#### Scenario: Nothing follows
- **WHEN** an organizer opens a gathering without a notified invitation in the count and without a response
- **THEN** the section shows no sentence between heading and button

### Requirement: Warning while a gathering is deleted
While the period runs a warning alert with `role="status"` SHALL say that the gathering will be deleted shortly, that pressing the button again withdraws it and that the list of gatherings opens afterwards, followed by the sentence of consequence when there is one. While the time stands, its first sentence SHALL say that the gathering is not deleted while the time stands still.

#### Scenario: Warning with mails
- **WHEN** an organizer presses "Delete gathering" on an open gathering "Probenwochenende" with 12 notified invitations
- **THEN** the warning reads "Probenwochenende will be deleted shortly. Press the button again to withdraw it. The list of gatherings opens afterwards. 12 members get the cancellation mail. All responses are lost.", in German "Probenwochenende wird gleich gelöscht. Drücke den Knopf noch einmal, um das zu widerrufen. Danach geht es zur Liste der Treffen. 12 Mitglieder bekommen die Mail zur Absage. Alle Rückmeldungen gehen verloren."

#### Scenario: Warning while the time stands
- **WHEN** the organizer then presses "Pause the time", in German "Zeit anhalten"
- **THEN** the warning reads "Probenwochenende is not deleted while the time stands still. Press the button again to withdraw it. The list of gatherings opens afterwards. 12 members get the cancellation mail. All responses are lost.", in German "Probenwochenende wird nicht gelöscht, solange die Zeit steht. Drücke den Knopf noch einmal, um das zu widerrufen. Danach geht es zur Liste der Treffen. 12 Mitglieder bekommen die Mail zur Absage. Alle Rückmeldungen gehen verloren."

#### Scenario: Plain warning
- **WHEN** an organizer presses "Delete gathering" on a gathering without a notified invitation in the count and without a response
- **THEN** the warning reads only "Probenwochenende will be deleted shortly. Press the button again to withdraw it. The list of gatherings opens afterwards."

### Requirement: Alert after deleting a gathering
After a gathering was deleted, the gathering list SHALL show the success alert below its head that names the title, such as "Probenwochenende was deleted.", in German "Probenwochenende ist gelöscht.", and SHALL move the focus to it. The title SHALL travel in the state of the navigation, never in the address of the page. Opening the gathering list any other way SHALL show no such alert.

#### Scenario: After a deletion
- **WHEN** the deletion of the gathering Probenwochenende has ended
- **THEN** the gathering list at `/gatherings` shows "Probenwochenende was deleted." with the focus on it and does not list Probenwochenende

#### Scenario: Opened from a project
- **WHEN** an organizer opened the gathering from the page of a project and deletes it
- **THEN** the gathering list opens with the alert, not the page of the project

## MODIFIED Requirements

### Requirement: Cancel gatherings
An organizer SHALL be able to cancel a gathering that has not ended. A cancelled gathering SHALL stay visible to organizers as cancelled until an organizer deletes it. Adunata SHALL inform every notified member at the gathering by mail, also an inactive one, and no member who is not notified yet. The subject of that mail SHALL name the title and the span of the gathering, separated by a comma, with the same prefix as the browser tab of a cancelled response page.

#### Scenario: Cancellation mail
- **WHEN** an organizer cancels a gathering
- **THEN** Adunata sends every notified member at the gathering a mail in the member's language that names the cancelled gathering, and its subject reads `<prefix>: <title>, <span>` with the span in the member's language, for example `Cancelled: Probenwochenende, March 12–14, 2027`, in German `Abgesagt: Probenwochenende, 12.–14. März 2027`

#### Scenario: Not notified member gets no cancellation
- **WHEN** an organizer cancels a gathering with one notified and one not notified invitation
- **THEN** Adunata queues the cancellation mail for the notified member only

#### Scenario: Notified inactive member gets the cancellation
- **WHEN** an organizer cancels a gathering in a project at which a notified member stands who was deactivated since
- **THEN** Adunata queues the cancellation mail for that member
