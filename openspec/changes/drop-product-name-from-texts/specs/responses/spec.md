# Spec Delta

## MODIFIED Requirements

### Requirement: Notice about personal data next to the download link
Next to the download link the page SHALL show, without hover or click, the notice "The file holds personal data. It is not deleted automatically, so delete it once you no longer need it.", in German "Die Datei enthält personenbezogene Daten. Sie wird nicht automatisch gelöscht, also lösche sie, sobald du sie nicht mehr brauchst."

#### Scenario: Text of the notice

- **WHEN** an organizer opens the overview of a gathering with an invitation
- **THEN** the page shows "The file holds personal data. It is not deleted automatically, so delete it once you no longer need it." next to the download link without hover or click

### Requirement: Failed "Notify line-up" on the overview
When the server refuses or fails, the dialog of "Notify line-up" SHALL stay open and show the text that "Text of a failed action" of `user-interface` gives in a region with `role="alert"` inside it, and nothing SHALL be sent.

#### Scenario: Server refuses
- **WHEN** an organizer confirms with "Notify" and the server answers with status 422 and the code `cancelled`
- **THEN** the dialog stays open and shows "This gathering was cancelled in the meantime.", in German "Dieses Treffen wurde inzwischen abgesagt."

#### Scenario: Server fails
- **WHEN** an organizer confirms with "Notify" and the server answers with status 500
- **THEN** the dialog stays open and shows "This did not work. If it happens again, tell the operator the error {id}."

### Requirement: Taking back on the overview
After "Take back" the row SHALL disappear and, when the server took the member back, "{name} stands at this gathering again, not notified yet.", in German "{name} steht wieder an diesem Treffen, noch nicht benachrichtigt.", SHALL stand in a region with `role="status"`. A failed "Take back" SHALL keep the row and show the text that "Text of a failed action" of `user-interface` gives in a region with `role="alert"`.

#### Scenario: Take back one of two
- **WHEN** an organizer chooses "Take back" for Clara Grün while Ben is taken out too
- **THEN** Clara's row disappears, Clara stands in the rows of the overview with "not notified yet", the region reads "Clara Grün stands at this gathering again, not notified yet." and the focus is on "Taken out (1)"

#### Scenario: Take back fails
- **WHEN** the server answers "Take back" with status 500
- **THEN** the row stays and the section shows "This did not work. If it happens again, tell the operator the error {id}." in its region with `role="alert"`

### Requirement: Failed save of the line-up at a gathering
A failed save SHALL show the text that "Text of a failed action" of `user-interface` gives in the region of the bar, SHALL keep every tick and SHALL hide the error at the next change of a tick.

#### Scenario: Failed save
- **WHEN** the server answers "Save" with status 500
- **THEN** the region of the bar shows "This did not work. If it happens again, tell the operator the error {id}.", every tick stays, and ticking a row hides the error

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
- **THEN** the dialog is still open and shows "This did not work. If it happens again, tell the operator the error {id}." in its region with `role="alert"`, and "Back" then closes it

### Requirement: Closing the dialog of "Notify line-up" on the overview during the send
While the send runs, Escape, "Back" and a click outside the dialog "Notify the line-up?" SHALL leave it open, and "Back" SHALL be disabled like "Notify". The dialog SHALL close on its own only after a successful send. After a failed send, "Back", Escape and a click outside SHALL close it again.

#### Scenario: Escape during the send
- **WHEN** an organizer presses "Notify" and then Escape before the server answers
- **THEN** the dialog stays open, and once the server answers with status 201 the dialog closes and the summary shows "4 members of the line-up notified."

#### Scenario: "Back" during the send
- **WHEN** an organizer presses "Notify" and the server has not answered yet
- **THEN** "Back" and "Notify" are disabled, and a click on "Back" leaves the dialog open

#### Scenario: Click outside during the send
- **WHEN** an organizer presses "Notify" and then clicks outside the dialog before the server answers
- **THEN** the dialog stays open

#### Scenario: Failed send after a close attempt
- **WHEN** an organizer presses "Notify", then Escape before the server answers, and the server answers with status 500
- **THEN** the dialog is still open and shows "This did not work. If it happens again, tell the operator the error {id}." in its region with `role="alert"`, and "Back" then closes it and returns the focus to "Notify line-up (4)"

### Requirement: Focus after a failed save of a response
After a save of the response form that fails and shows its text in its alert region, the focus SHALL lie on the save button the person pressed, "Save response", in German "Antwort speichern", or "Save decline", in German "Absage speichern", once it is enabled again, unless the person has moved the focus out of the form during the save. The focus SHALL never lie on the body. A refusal with 422 for a field SHALL still move the focus to the first refused field.

#### Scenario: Failed save
- **WHEN** a member chooses "No", in German "Nein", on the page of a personal link, presses "Save response" and the server answers `PUT /api/invitation/response` with status 500
- **THEN** the alert region shows "This did not work. If it happens again, tell the operator the error {id}." and "Save response" is enabled and has the focus

#### Scenario: Failed save of a decline
- **WHEN** the deadline has passed, a member presses "I decline", in German "Ich sage ab", then "Save decline", and the server answers `PUT /api/invitation/response` with status 500
- **THEN** the alert region shows "This did not work. If it happens again, tell the operator the error {id}." and "Save decline" is enabled and has the focus

#### Scenario: Failed save on a member's behalf
- **WHEN** an organizer chooses "No" in the form of the page of one invitation, presses "Save response" and the server answers `PUT /api/invitations/{id}/response` with status 500
- **THEN** the alert region shows "This did not work. If it happens again, tell the operator the error {id}." and "Save response" is enabled and has the focus

#### Scenario: Refused field keeps the focus
- **WHEN** a member chooses "Yes", in German "Ja", fills in the form, presses "Save response" and the server refuses the save with 422 for the field of the free seats
- **THEN** the field "How many seats are free, not counting you?", in German "Wie viele Plätze sind frei, ohne dich?", has the focus

#### Scenario: Focus moved on during the save
- **WHEN** a member presses "Save response" on the card of one gathering on the page of a project, moves the focus into the comment of another card while the save runs, and the server answers with status 500
- **THEN** the first card shows "This did not work. If it happens again, tell the operator the error {id}." and the focus stays in the comment of the other card

### Requirement: Outcome of a confirmed taking off a gathering
After the confirmation of the question, Adunata SHALL take the member off the gathering and open its overview with "{name} was taken off this gathering.", in German "{name} ist von diesem Treffen genommen.", as an `Alert` of the kind success with `data-arrival-focus`. A failed removal SHALL show the text that "Text of a failed action" of `user-interface` gives in the open question, as "Failure in the question" of `user-interface` describes, and the member SHALL stay at the gathering.

#### Scenario: Confirm
- **WHEN** an organizer presses "Take off this gathering" for Clara Grün and confirms the question
- **THEN** the overview of the gathering opens with the focus on "Clara Grün was taken off this gathering." and lists Clara under "Taken out"

#### Scenario: Removal fails
- **WHEN** the server answers the removal with status 500
- **THEN** the question stays open, shows "This did not work. If it happens again, tell the operator the error {id}." inside the dialog and Clara stays at the gathering

### Requirement: Alert after a failed download of the overview
When the download of the CSV file fails, the overview SHALL show the text that "Text of a failed action" of `user-interface` gives, as an `Alert` of the kind error directly below the link and its notice. The next press that downloads the file SHALL remove the alert.

#### Scenario: Refused download
- **WHEN** an organizer presses "Download CSV" and the server answers with 500
- **THEN** the region with `role="alert"` below the link shows "This did not work. If it happens again, tell the operator the error {id}." as an `Alert` of the kind error

#### Scenario: Success after a failure
- **WHEN** the overview shows the alert, the organizer presses "Download CSV" again and the server answers with the file
- **THEN** the browser saves the file and the alert is gone

#### Scenario: Failure with the keyboard
- **WHEN** an organizer moves the focus to "Download CSV", presses Enter and the download fails
- **THEN** the alert shows and the focus is still on "Download CSV"

#### Scenario: Download for a deleted gathering
- **WHEN** an organizer presses "Download CSV" and the server answers with 404
- **THEN** the region with `role="alert"` below the link shows "This gathering no longer exists.", in German "Dieses Treffen gibt es nicht mehr.", as an `Alert` of the kind error

#### Scenario: Download after the session ended
- **WHEN** an organizer presses "Download CSV" and the server answers with 401
- **THEN** the sign-in page opens and the region with `role="alert"` below the link stays empty

### Requirement: Overview download after leaving the overview
A download of the CSV file SHALL go on after the organizer has left its overview, and the browser SHALL save its file. After a return while it runs, a press SHALL start no second download. After a failure, the overview of its gathering SHALL show the alert, also after a return, until the next press that downloads the file or until the client loads anew. After an answer with status 401 no alert SHALL show, also not after a new sign-in.

#### Scenario: Late success of the gathering left behind
- **WHEN** the download of one gathering still runs, the organizer goes straight to the overview of another gathering and the server then answers with the file
- **THEN** the browser saves the file of the first gathering under its name and the overview of the other gathering shows no alert

#### Scenario: Return while the download runs
- **WHEN** the download of one gathering still runs, the organizer goes to the overview of another gathering, returns through the browser history and presses "Download CSV" again
- **THEN** no second request goes out and the browser saves one file once the server answers

#### Scenario: Return after a late failure
- **WHEN** the download of one gathering has failed with status 500 while the organizer was on the overview of another gathering and the organizer returns to the first one
- **THEN** the overview of the first gathering shows "This did not work. If it happens again, tell the operator the error {id}."

#### Scenario: Session ended after leaving the overview
- **WHEN** the download still runs, the organizer opens the list of members, the server answers the download with status 401 and the organizer signs in again in the same tab
- **THEN** the sign-in page opened, the list of members opens after signing in, and the overview of the gathering shows no alert

### Requirement: Time limit of the overview download
A download of the CSV file that the overview fetches itself and that has not finished 30 seconds after the press SHALL end and count as failed. The limit SHALL NOT apply to a press with Ctrl, Cmd or Shift, which the browser handles. The limit SHALL cover the wait for the answer and the transfer of the whole file. The overview SHALL then show the alert of a failed download and keep its search, filters and rows. The next press on "Download CSV" SHALL start a new download.

#### Scenario: No answer within the limit
- **WHEN** an organizer searches the overview for "Anna", presses "Download CSV" and the server sends no answer within 30 seconds
- **THEN** the browser saves no file, the overview shows "The server did not answer. Try again in a moment." as after any other download without an answer, and it still shows "Anna" in the search and the rows that match it

#### Scenario: File stalls on its way
- **WHEN** an organizer presses "Download CSV", the server starts to send the file and the rest does not arrive within 30 seconds of the press
- **THEN** the browser saves no file and the overview shows the same alert

#### Scenario: Next press after the limit
- **WHEN** a download has ended at the limit, the organizer presses "Download CSV" again and the server answers with the file
- **THEN** a second request goes out, the browser saves the file and the alert is gone

### Requirement: Failed download of the calendar file
When the calendar file fails to load, the page SHALL show the text that "Text of a failed action" of `user-interface` gives. For a status 404 it SHALL show "The calendar file could not be loaded. Reload the page and try again.", in German "Die Kalenderdatei ließ sich nicht laden. Lade die Seite neu und versuche es noch einmal."

#### Scenario: Error inside Adunata
- **WHEN** a member presses "Add to calendar", in German "In Kalender eintragen", and the server answers with status 500 and an identifier
- **THEN** the page shows "This did not work. If it happens again, tell the operator the error {id}."

### Requirement: Last state on the response page
When the data of the response page fail to load again, the warning about the last state of `user-interface` SHALL stand above the first section. The same text SHALL stand below "Save response", in German "Antwort speichern", and below "Save decline", in German "Absage speichern", as an `Alert` of the kind warning without a button and without a live role, because the upper one is out of sight while somebody fills in the form.

#### Scenario: Reload fails during an answer
- **WHEN** a member has chosen Yes and entered a comment, the page loads again and the server does not answer
- **THEN** the choice and the comment stay, "The server did not answer. You see the last state." stands above the first section with "Try again" and below "Save response" without a button, and the focus stays in the comment

#### Scenario: Later load works
- **WHEN** a later load of the page works
- **THEN** both texts are gone and the choice and the comment stay

#### Scenario: Reload fails after a save
- **WHEN** a member saves a response and the page then fails to load again
- **THEN** the page shows the saved response, and the warning stands above the first section
