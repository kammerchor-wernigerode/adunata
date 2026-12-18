## ADDED Requirements

### Requirement: Closing the dialog "Remind members?" during the send
While the send runs, Escape, "Back" and a click outside the dialog "Remind members?" SHALL leave it open, and "Back" SHALL be disabled like "Send reminders". The dialog SHALL close on its own only after a successful send. After a failed send, "Back", Escape and a click outside SHALL close it again. While the send and the reload of the overview run, the button "Remind 2 members" SHALL stay `aria-disabled` and open no dialog.

#### Scenario: Escape during the send
- **WHEN** an organizer presses "Send reminders" and then Escape before the server answers
- **THEN** the dialog stays open, and once the server answers with status 201 the dialog closes and the summary shows "2 reminders sent."

#### Scenario: "Back" during the send
- **WHEN** an organizer presses "Send reminders" and the server has not answered yet
- **THEN** "Back" and "Send reminders" are disabled, a click on "Back" leaves the dialog open and the button "Remind 2 members" has `aria-disabled="true"`

#### Scenario: Click outside during the send
- **WHEN** an organizer presses "Send reminders" and then clicks outside the dialog before the server answers
- **THEN** the dialog stays open

#### Scenario: Failed send after a close attempt
- **WHEN** an organizer presses "Send reminders", then Escape before the server answers, and the server answers with status 500
- **THEN** the dialog is still open and shows "Something went wrong. Try again." in its region with `role="alert"`, and "Back" then closes it

### Requirement: Closing the dialog "Notify members?" during the send
While the send runs, Escape, "Back" and a click outside the dialog "Notify members?" SHALL leave it open, and "Back" SHALL be disabled like "Notify". The dialog SHALL close on its own only after a successful send. After a failed send, "Back", Escape and a click outside SHALL close it again.

#### Scenario: Escape during the send
- **WHEN** an organizer presses "Notify" and then Escape before the server answers
- **THEN** the dialog stays open, and once the server answers with status 201 the dialog closes and the summary shows "4 members notified."

#### Scenario: "Back" during the send
- **WHEN** an organizer presses "Notify" and the server has not answered yet
- **THEN** "Back" and "Notify" are disabled, and a click on "Back" leaves the dialog open

#### Scenario: Click outside during the send
- **WHEN** an organizer presses "Notify" and then clicks outside the dialog before the server answers
- **THEN** the dialog stays open

#### Scenario: Failed send after a close attempt
- **WHEN** an organizer presses "Notify", then Escape before the server answers, and the server answers with status 500
- **THEN** the dialog is still open and shows "Something went wrong. Try again." in its region with `role="alert"`, and "Back" then closes it and returns the focus to "Notify 4 members"

## MODIFIED Requirements

### Requirement: Focus in the dialog of "Notify members"
On opening the dialog of "Notify members" the focus SHALL lie on "Back", so that Enter sends nothing. The dialog SHALL trap Tab, close with Escape while no send runs and return the focus to its trigger. Nothing SHALL be sent before "Notify".

#### Scenario: Focus on opening
- **WHEN** an organizer opens the dialog
- **THEN** the focus lies on "Back"

#### Scenario: Enter on opening sends nothing
- **WHEN** an organizer opens the dialog and presses Enter
- **THEN** the dialog closes and no mail is queued

#### Scenario: Escape
- **WHEN** an organizer opens the dialog and presses Escape
- **THEN** the dialog closes, the focus is on "Notify 4 members" and no mail is queued
