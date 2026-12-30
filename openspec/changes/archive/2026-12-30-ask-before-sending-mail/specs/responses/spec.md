# Spec Delta

## ADDED Requirements

### Requirement: Question before an invitation to one member
"Send invitation" SHALL open the question "Send invitation to {name}?", in German "Einladung an {name} senden?", in a row of the overview and on the page of one invitation. Its description SHALL read "{name} gets a mail with the invitation to {title}.", in German "{name} bekommt eine Mail mit der Einladung zum Treffen {title}.". `{name}` SHALL be the first and the last name. Only the confirming button SHALL send the invitation.

#### Scenario: Question in a row
- **WHEN** an organizer presses "Send invitation" in the row of Emil Petersen, whose link is revoked, on the overview of the open gathering "Probe"
- **THEN** no request goes out and the question "Send invitation to Emil Petersen?" shows "Emil Petersen gets a mail with the invitation to Probe." and the buttons "Back" and "Send invitation"

#### Scenario: Confirm on the page of an invitation
- **WHEN** an organizer confirms the question of "Send invitation" on the page of the invitation of Clara Grün
- **THEN** `POST /api/invitations/{id}/resend` goes out once, the question closes, the page shows "New link resent to Clara." and "Send invitation" has the focus

#### Scenario: Back
- **WHEN** the organizer presses "Back" in the question
- **THEN** no request goes out and the link of the member stays as it is

### Requirement: Old link in the question before an invitation
While the invitation is notified and its link works, the description of the question before an invitation SHALL go on with "The mail holds a new link. The old link stops working then.", in German "Die Mail enthält einen neuen Link. Der alte Link funktioniert dann nicht mehr.". Without a working link it SHALL say nothing about a link.

#### Scenario: Link works
- **WHEN** an organizer presses "Send invitation" in the row of Emil Petersen, whose mail failed and whose link works, on the overview of "Probe"
- **THEN** the description reads "Emil Petersen gets a mail with the invitation to Probe. The mail holds a new link. The old link stops working then."

#### Scenario: Link revoked
- **WHEN** an organizer presses "Send invitation" for a member whose link is revoked
- **THEN** the description says nothing about a link

#### Scenario: Not notified
- **WHEN** an organizer presses "Send invitation" on the page of an invitation that is not notified
- **THEN** the description says nothing about a link

### Requirement: Question before a cancellation to one member
"Send cancellation" in a row of the overview SHALL open the question "Send cancellation to {name}?", in German "Absage an {name} senden?", with the description "{name} gets a mail with the cancellation of {title}.", in German "{name} bekommt eine Mail mit der Absage des Treffens {title}.". The description SHALL say nothing about a link, because the link stays as it is. Only the confirming button SHALL send the cancellation.

#### Scenario: Question
- **WHEN** an organizer presses "Send cancellation" in the row of Emil Petersen, whose link works, on the overview of the cancelled gathering "Probe"
- **THEN** no request goes out and the question "Send cancellation to Emil Petersen?" shows "Emil Petersen gets a mail with the cancellation of Probe." and the buttons "Back" and "Send cancellation"

#### Scenario: Confirm
- **WHEN** the organizer presses "Send cancellation" in the question
- **THEN** `POST /api/invitations/{id}/cancellation-mail` goes out once and the question closes

### Requirement: Region of the notice after resending
The notice of "Notice after resending from the overview" SHALL stand in a region with `role="status"` that exists before the question opens.

#### Scenario: Announcement
- **WHEN** an organizer confirms "Send invitation" for a row and the server accepts
- **THEN** the region that stood in the row before the press holds the notice, and a screen reader announces it

### Requirement: Reload of the overview after resending
After the server has accepted a resend from a row of the overview, the question SHALL close and the notice SHALL take the focus without waiting until the overview has loaded again. When the loaded overview reports the new mail as failed while the notice has the focus, the button that replaces the notice SHALL take the focus. When the loaded overview moves the row to another group while the notice has the focus, the notice SHALL keep it there.

#### Scenario: Overview still loads
- **WHEN** the server accepts a resend from a row and the overview then takes long to load again
- **THEN** the question is closed and the notice has the focus while the overview still loads

#### Scenario: Button replaces the notice
- **WHEN** the notice has the focus and the overview loads again with the mail of that row failed
- **THEN** the notice is gone and the button to resend has the focus

#### Scenario: Row moves to another group
- **WHEN** the notice has the focus, the list is grouped by status and the overview loads again with a new status of that member
- **THEN** the row stands in the group of the new status and its notice has the focus

## MODIFIED Requirements

### Requirement: Notice in a row of the overview
For a notified invitation whose mail failed or whose link is revoked, the row SHALL show the notice "mail failed", in German "Mail gescheitert", or "link revoked", in German "Link widerrufen", after the sign of a warning, with no alert box, and, as "Resend button in a row of the overview" says, the button "Send invitation", in German "Einladung senden", or "Send cancellation", in German "Absage senden". When the row lacks the space, the button SHALL move below the notice. A row that is not notified SHALL show no such notice.

#### Scenario: Revoked link
- **WHEN** the link of a member is revoked and the gathering is open
- **THEN** the row shows the sign of a warning and "link revoked", in German "Link widerrufen", and the button "Send invitation", in German "Einladung senden"

#### Scenario: Not notified
- **WHEN** an invitation is not notified and the gathering is open
- **THEN** the row shows neither the sign of a warning nor "link revoked" nor "Send invitation"

### Requirement: Accessible name of the resend button
The accessible name of the button that resends a mail SHALL name the member, such as "Send invitation to Emil Petersen", in German "Einladung senden an Emil Petersen", or "Send cancellation to Emil Petersen", in German "Absage senden an Emil Petersen".

#### Scenario: Failed mail
- **WHEN** the invitation mail of Emil Petersen failed and the gathering is open
- **THEN** his row shows the sign of a warning and "mail failed", in German "Mail gescheitert", and a button with the accessible name "Send invitation to Emil Petersen", in German "Einladung senden an Emil Petersen"

### Requirement: Outcome of resending from the overview
After the server accepts a resend from a row of the overview, the notice "mail failed", in German "Mail gescheitert", and the button SHALL disappear until the overview has loaded again, also when the row leaves the list through a filter and returns. From then on the loaded row SHALL decide whether it shows the button. If the server refuses or fails, the button SHALL stay and the question SHALL stay open and name the failure. The row SHALL show no error alert.

#### Scenario: Resend accepted
- **WHEN** an organizer resends an invitation or a cancellation and the server accepts
- **THEN** the button disappears from that row and the page loads the overview again

#### Scenario: Overview does not load after a resend
- **WHEN** the server accepts a resend and the overview then fails to load because of the network
- **THEN** the row shows no button to resend until the overview has loaded again, also after a search that hid the row, and shows it then if the mail failed

#### Scenario: Action gone after a failure
- **WHEN** a resend of a cancellation to a member with a revoked link failed and the overview then loads with the mail waiting
- **THEN** the row shows "link revoked", in German "Link widerrufen", without the button and without an error alert behind the question

#### Scenario: Resend refused
- **WHEN** an organizer resends an invitation or a cancellation and the server refuses
- **THEN** the button stays, and the question stays open and shows an error alert

#### Scenario: Closed gathering
- **WHEN** the gathering has ended and a member's mail failed
- **THEN** the row shows the sign of a warning with the notice and no button to resend

### Requirement: Row that is not notified
A row of an invitation that is not notified SHALL show its status, "Pending", in German "Offen", while nobody answered, and below it, muted, "not notified yet", in German "noch nicht benachrichtigt", without a sign and without colour. It SHALL show neither "link revoked" nor "Send invitation".

#### Scenario: Row of a member from the line-up
- **WHEN** an organizer opens the overview of a gathering at which a member stands who is not notified yet
- **THEN** the row of the member shows "Pending" and "not notified yet" and no sign of a warning, "link revoked" or "Send invitation"

#### Scenario: Answered by an organizer before the mail
- **WHEN** an organizer saved an acceptance for an active member who is not notified yet and opens the overview
- **THEN** the row shows "Accepted" and below it "not notified yet", and the button to notify counts the member

### Requirement: Page of an invitation that is not notified
For an invitation that is not notified the section "Personal link" on the page of one invitation SHALL show "not notified yet", in German "noch nicht benachrichtigt", in place of the state of the link and SHALL show no "Revoke link". "Send invitation", in German "Einladung senden", there SHALL ask as "Question before an invitation to one member" says, send the invitation mail and make the member notified. The response form SHALL work as for any invitation.

#### Scenario: State of the link
- **WHEN** an organizer opens the page of an invitation that is not notified
- **THEN** the section "Personal link" reads "not notified yet", offers "Send invitation" and no "Revoke link"

#### Scenario: Resend from the page
- **WHEN** the organizer chooses "Send invitation" there and confirms
- **THEN** the invitation mail is queued and the section shows the state of an active link

#### Scenario: Answer for the member
- **WHEN** the organizer saves an acceptance in the response form of that page
- **THEN** the acceptance is stored and the section still reads "not notified yet"

### Requirement: Resend button in a row of the overview
While the gathering is neither cancelled nor ended, the button "Send invitation", in German "Einladung senden", SHALL stand after both notices and send the invitation again once the organizer has confirmed. While the gathering is cancelled and has not ended, the button "Send cancellation", in German "Absage senden", SHALL stand only after "mail failed", in German "Mail gescheitert", and send the cancellation again once the organizer has confirmed. Once the gathering has ended, no row SHALL show either button.

#### Scenario: Failed cancellation
- **WHEN** the cancellation mail to Emil Petersen failed and the cancelled gathering has not ended
- **THEN** his row shows "mail failed", in German "Mail gescheitert", and a button "Send cancellation", in German "Absage senden", with the accessible name "Send cancellation to Emil Petersen", in German "Absage senden an Emil Petersen", which sends after the confirmation `POST /api/invitations/{id}/cancellation-mail` and no `POST /api/invitations/{id}/resend`

#### Scenario: Revoked link at a cancelled gathering
- **WHEN** the link of a member is revoked, no mail to the member failed and the gathering is cancelled
- **THEN** the row shows "link revoked", in German "Link widerrufen", and no button to resend

#### Scenario: Cancelled gathering that has ended
- **WHEN** the cancellation mail to a member failed and the cancelled gathering has ended
- **THEN** the row shows "mail failed", in German "Mail gescheitert", and no button to resend

#### Scenario: Failed invitation mail before the cancellation
- **WHEN** the invitation mail to a member failed and an organizer cancels the gathering on its page
- **THEN** the row shows neither "mail failed", in German "Mail gescheitert", nor a button to resend, also when the overview then fails to load, until a loaded overview says that the cancellation mail failed

#### Scenario: Open gathering
- **WHEN** the invitation mail to a member failed, the gathering is open and an organizer confirms "Send invitation"
- **THEN** the page sends `POST /api/invitations/{id}/resend` and no `POST /api/invitations/{id}/cancellation-mail`

### Requirement: Notice after resending from the overview
After "Send invitation", in German "Einladung senden", or "Send cancellation", in German "Absage senden", in a row of the overview has succeeded, the question SHALL close and a notice SHALL stand in that row and take the focus. It SHALL read "New link resent to {name}.", in German "Neuen Link an {name} gesendet.", with the first name of the member. After a resent cancellation, which carries no link, it SHALL read "Cancellation resent to {name}.", in German "Absage erneut an {name} gesendet." It SHALL go when the row leaves the list or offers the button again.

#### Scenario: Invitation resent
- **WHEN** an organizer confirms "Send invitation" for the row of Emil Petersen at an open gathering and the server accepts
- **THEN** the row shows "New link resent to Emil.", the notice has the focus and "Send invitation" is gone

#### Scenario: Cancellation resent
- **WHEN** an organizer confirms "Send cancellation" for the row of Emil Petersen at a cancelled gathering and the server accepts
- **THEN** the row shows "Cancellation resent to Emil." and the notice has the focus

#### Scenario: New mail fails too
- **WHEN** the notice stands and the overview loads again with the mail of that row failed
- **THEN** the row shows "mail failed", in German "Mail gescheitert", with the button to resend and no notice of success

### Requirement: Confirmation before reminders are sent
A click on the remind button SHALL open a dialog that names the number of members, says that each of them receives a reminder by mail with a new link and that the old link stops working, and offers to confirm or to go back. For 2 members it SHALL read "2 members receive a reminder by mail with a new link. Their old link stops working.", in German "2 Mitglieder bekommen per Mail eine Erinnerung mit einem neuen Link. Ihr alter Link funktioniert dann nicht mehr.". Adunata SHALL send nothing before the organizer confirms.

#### Scenario: Dialog after the click
- **WHEN** an organizer clicks the remind button
- **THEN** a dialog opens that names the number of members, says that each of them receives a reminder by mail with a new link and that the old link stops working, and offers to confirm or to go back

#### Scenario: Nothing sent before confirmation
- **WHEN** the dialog is open and the organizer has not confirmed
- **THEN** Adunata sends nothing

### Requirement: Dialog of "Notify line-up" on the overview
The button SHALL open a shadcn `Dialog` with the title "Notify the line-up?", in German "Mitwirkende benachrichtigen?", the text "4 members of the line-up receive the invitation to {title} by mail.", in German "4 Mitwirkende bekommen die Einladung zum Treffen {title} per Mail.", and below it the names as text, joined as places are joined. With more than twelve names they SHALL stand behind "Show names", in German "Namen zeigen". It SHALL offer "Notify", in German "Benachrichtigen", and "Back", in German "Zurück".

#### Scenario: Dialog with four names
- **WHEN** an organizer chooses "Notify line-up (4)" on the overview of "Probe"
- **THEN** a dialog opens with "Notify the line-up?", "4 members of the line-up receive the invitation to Probe by mail.", the four names joined with "and", "Notify" and "Back", and no mail is queued

#### Scenario: Many names
- **WHEN** an organizer opens the dialog for 13 members
- **THEN** the names stand behind "Show names", and choosing it shows all 13

## REMOVED Requirements

### Requirement: Announcement of the notice after resending
**Reason**: The question holds the focus while the mail is being sent, so nobody can move the focus to another control of the page meanwhile.
**Migration**: "Region of the notice after resending" keeps the region, and "Notice after resending from the overview" says where the focus goes.

### Requirement: Cancelling a gathering in a project
**Reason**: The question names the number of members who get the mail, with one text for every gathering.
**Migration**: "Question before cancelling a gathering" of `gatherings` holds the text.

### Requirement: Cancelling a gathering with asked members or unknown invitations
**Reason**: The question names the number of members who get the mail, asked members included.
**Migration**: "Question before cancelling a gathering" and "Question before cancelling while the number of mails is unknown" of `gatherings` hold the texts.
