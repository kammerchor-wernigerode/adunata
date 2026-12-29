# Spec Delta

## ADDED Requirements

### Requirement: Sign of the overview download
While the download behind "Download CSV" runs, the link SHALL show the sign that "Sign of a running request" of `user-interface` describes, counted from the press, and the rest of the page SHALL stay usable. The sign SHALL belong to the same gathering and the same organizer as the download and SHALL show again after a return to the overview.

#### Scenario: Page stays usable
- **WHEN** the download has run for more than 1 second and the organizer enters a search
- **THEN** the search filters the rows, the spinner stands in place of the icon of "Download CSV" and its label stays

#### Scenario: Return while the download runs
- **WHEN** the download has run for more than 1 second, the organizer opens another page and comes back before the server answers
- **THEN** "Download CSV" shows the spinner at once, a press starts no second request, and the spinner goes once the browser has saved the file

### Requirement: Running download of the calendar file
While the download behind "Add to calendar", in German "In Kalender eintragen", runs, a second press SHALL start nothing, the button SHALL show the sign that "Sign of a running request" of `user-interface` describes, and the rest of the page SHALL stay usable. Lock, sign and failure SHALL stay with the button when the page moves it to another place. They SHALL not carry over to another personal link that is opened in the same tab, and SHALL show again after a return to the first link.

#### Scenario: Two presses
- **WHEN** a member presses "Add to calendar" twice before the server answers
- **THEN** exactly one request for the calendar file goes out, the browser saves one file and the button keeps the focus

#### Scenario: Button moves during the download
- **WHEN** a member presses "Add to calendar" on the page of a project, presses "Change response", in German "Antwort ändern", before the server answers and presses "Add to calendar" again
- **THEN** exactly one request for the calendar file goes out and the button is locked until it has ended

#### Scenario: Another personal link during the download
- **WHEN** a member presses "Add to calendar" on the page of an invitation, opens another personal link in the same tab before the server answers and presses "Add to calendar" there
- **THEN** the button is not locked before that press, and a request for the calendar file of the second link goes out

#### Scenario: Return to the first personal link
- **WHEN** a member presses "Add to calendar", opens another personal link in the same tab, returns to the first link before the server answers and presses "Add to calendar" again
- **THEN** the button is locked before that press, and exactly one request for the calendar file of the first link goes out

### Requirement: Notice after resending from the overview
After "Resend", in German "Neu senden", in a row of the overview has succeeded, a notice SHALL stand in that row and take the focus. It SHALL read "New link resent to {name}.", in German "Neuen Link an {name} gesendet.", with the first name of the member. After a resent cancellation, which carries no link, it SHALL read "Cancellation resent to {name}.", in German "Absage erneut an {name} gesendet." It SHALL go when the row leaves the list or offers "Resend" again.

#### Scenario: Invitation resent
- **WHEN** an organizer presses "Resend" in the row of Emil Petersen at an open gathering and the server accepts
- **THEN** the row shows "New link resent to Emil.", the notice has the focus and "Resend" is gone

#### Scenario: Cancellation resent
- **WHEN** an organizer presses "Resend" in the row of Emil Petersen at a cancelled gathering and the server accepts
- **THEN** the row shows "Cancellation resent to Emil." and the notice has the focus

#### Scenario: New mail fails too
- **WHEN** the notice stands and the overview loads again with the mail of that row failed
- **THEN** the row shows "mail failed", in German "Mail gescheitert", with "Resend" and no notice of success

### Requirement: Announcement of the notice after resending
The notice of "Notice after resending from the overview" SHALL stand in a region with `role="status"` that exists before the press. When the person has moved the focus to another control meanwhile, the focus SHALL stay there.

#### Scenario: Focus elsewhere
- **WHEN** an organizer presses "Resend" in a row, moves the focus to the search and the server accepts
- **THEN** the focus stays in the search and a screen reader announces the notice
