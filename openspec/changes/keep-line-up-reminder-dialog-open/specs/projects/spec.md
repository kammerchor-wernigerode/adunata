## MODIFIED Requirements

### Requirement: Dialog "Remind the line-up?"
"Remind line-up" SHALL open a `Dialog` with a focus trap. While no send runs it SHALL close on Escape, on "Back" and on a click outside it, and such a close SHALL return the focus to the button. On opening, the focus SHALL rest on "Back", so Enter sends nothing. The title SHALL read "Remind the line-up?", in German "Mitwirkende erinnern?". The buttons SHALL be `overview-remind-back` and `overview-remind-send`. When sending fails the dialog SHALL stay open and show `error-unexpected` in its region with `role="alert"`.

#### Scenario: One recipient
- **WHEN** an organizer presses "Remind line-up (1)" with the recipient Ben Adler
- **THEN** the dialog shows "Remind the line-up?", "One member of the line-up receives a new link to the project. Their old link stops working then.", "Ben Adler", and "Back" holds the focus

#### Scenario: Closing without a send
- **WHEN** an organizer opens the dialog and closes it with Escape, another time with "Back" and another time with a click outside it, without pressing "Send reminders"
- **THEN** each time the dialog closes, the focus returns to "Remind line-up" and no request reaches the server

#### Scenario: Failed send
- **WHEN** the server answers the reminder with status 500
- **THEN** the dialog stays open and shows "Something went wrong. Try again." in its region with `role="alert"`

### Requirement: Closing the dialog "Remind the line-up?" during the send
While the send runs, Escape, "Back" and a click outside the dialog SHALL leave it open, and "Back" SHALL be disabled like "Send reminders". The dialog SHALL close on its own only after a successful send, as "Notice after reminding the line-up" describes. After a failed send "Back", Escape and a click outside SHALL close it again. While the send is running the button "Remind line-up" SHALL stay `aria-disabled` and open no dialog.

#### Scenario: Closing during the send
- **WHEN** an organizer presses "Send reminders" and then Escape before the server answers
- **THEN** the dialog stays open, and once the server answers with status 201 the dialog closes and the notice appears and holds the focus

#### Scenario: "Back" during the send
- **WHEN** an organizer presses "Send reminders" and the server has not answered yet
- **THEN** "Back" and "Send reminders" are disabled, and a click on "Back" leaves the dialog open

#### Scenario: Click outside during the send
- **WHEN** an organizer presses "Send reminders" and then clicks outside the dialog before the server answers
- **THEN** the dialog stays open

#### Scenario: Failed send after a close attempt
- **WHEN** an organizer presses "Send reminders", then Escape before the server answers, and the server answers with status 500
- **THEN** the dialog is still open and shows "Something went wrong. Try again." in its region with `role="alert"`, and "Back" then closes it and returns the focus to "Remind line-up"

#### Scenario: Button during the send
- **WHEN** the send runs
- **THEN** the button "Remind line-up" has `aria-disabled="true"`
