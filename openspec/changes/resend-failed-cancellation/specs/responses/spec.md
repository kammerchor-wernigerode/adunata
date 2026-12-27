# Spec Delta

## ADDED Requirements

### Requirement: Resend button in a row of the overview
While the gathering is neither cancelled nor ended, the button "Resend", in German "Neu senden", SHALL stand after both notices and send the invitation again. While the gathering is cancelled and has not ended, the button SHALL stand only after "mail failed", in German "Mail gescheitert", and send the cancellation again. Once the gathering has ended, no row SHALL show the button.

#### Scenario: Failed cancellation
- **WHEN** the cancellation mail to Emil Petersen failed and the cancelled gathering has not ended
- **THEN** his row shows "mail failed", in German "Mail gescheitert", and a button "Resend", in German "Neu senden", with the accessible name "Resend mail to Emil Petersen", in German "Mail neu senden an Emil Petersen", which sends `POST /api/invitations/{id}/cancellation-mail` and no `POST /api/invitations/{id}/resend`

#### Scenario: Revoked link at a cancelled gathering
- **WHEN** the link of a member is revoked, no mail to the member failed and the gathering is cancelled
- **THEN** the row shows "link revoked", in German "Link widerrufen", and no button "Resend"

#### Scenario: Cancelled gathering that has ended
- **WHEN** the cancellation mail to a member failed and the cancelled gathering has ended
- **THEN** the row shows "mail failed", in German "Mail gescheitert", and no button "Resend"

#### Scenario: Failed invitation mail before the cancellation
- **WHEN** the invitation mail to a member failed and an organizer cancels the gathering on its page
- **THEN** the row shows neither "mail failed", in German "Mail gescheitert", nor the button "Resend", in German "Neu senden", also when the overview then fails to load, until a loaded overview says that the cancellation mail failed

#### Scenario: Open gathering
- **WHEN** the invitation mail to a member failed, the gathering is open and an organizer presses "Resend"
- **THEN** the page sends `POST /api/invitations/{id}/resend` and no `POST /api/invitations/{id}/cancellation-mail`

## MODIFIED Requirements

### Requirement: Failed invitation mail in the overview
The overview SHALL show an invitation whose mail failed for good and offer to resend it until the gathering has ended, also when the gathering is cancelled. The summary SHALL name the number of failed mails, such as "1 mail failed", in German "1 Mail gescheitert", with the sign of a warning.

#### Scenario: Invitation with a failed mail
- **WHEN** the mail of an invitation to a gathering that has not ended failed for good
- **THEN** the overview shows the invitation, offers to resend it and the summary reads "1 mail failed", in German "1 Mail gescheitert"

### Requirement: Notice in a row of the overview
For a notified invitation whose mail failed or whose link is revoked, the row SHALL show the notice "mail failed", in German "Mail gescheitert", or "link revoked", in German "Link widerrufen", after the sign of a warning, with no alert box, and, as "Resend button in a row of the overview" says, the button "Resend", in German "Neu senden". When the row lacks the space, the button SHALL move below the notice. A row that is not notified SHALL show no such notice.

#### Scenario: Revoked link
- **WHEN** the link of a member is revoked and the gathering is open
- **THEN** the row shows the sign of a warning and "link revoked", in German "Link widerrufen", and the button "Resend", in German "Neu senden"

#### Scenario: Not notified
- **WHEN** an invitation is not notified and the gathering is open
- **THEN** the row shows neither the sign of a warning nor "link revoked" nor "Resend"

### Requirement: Outcome of resending from the overview
After the server accepts a resend from a row of the overview, the notice "mail failed", in German "Mail gescheitert", and the button SHALL disappear until the overview has loaded again, also when the row leaves the list through a filter and returns. From then on the loaded row SHALL decide whether it shows the button. If the server refuses or fails, the button SHALL stay and an error alert SHALL name the failure. The alert SHALL disappear once the row no longer offers the button.

#### Scenario: Resend accepted
- **WHEN** an organizer resends an invitation or a cancellation and the server accepts
- **THEN** the button "Resend", in German "Neu senden", disappears from that row and the page loads the overview again

#### Scenario: Overview does not load after a resend
- **WHEN** the server accepts a resend and the overview then fails to load because of the network
- **THEN** the row shows no button "Resend", in German "Neu senden", until the overview has loaded again, also after a search that hid the row, and shows it then if the mail failed

#### Scenario: Action gone after a failure
- **WHEN** a resend of a cancellation to a member with a revoked link failed and the overview then loads with the mail waiting
- **THEN** the row shows "link revoked", in German "Link widerrufen", without the button and without an error alert

#### Scenario: Resend refused
- **WHEN** an organizer resends an invitation or a cancellation and the server refuses
- **THEN** the button stays and the row shows an error alert

#### Scenario: Closed gathering
- **WHEN** the gathering has ended and a member's mail failed
- **THEN** the row shows the sign of a warning with the notice and no button "Resend", in German "Neu senden"
