# Spec Delta

## ADDED Requirements

### Requirement: Question before a destructive action
A press on a button that deletes a member, a section, a project or a gathering, removes a member from a line-up, stops asking a member, takes a member off a gathering or cancels a gathering SHALL send no request and SHALL open a modal dialog with the role `alertdialog`. The action SHALL happen only after a press on the confirming button of that dialog. No such action SHALL start a period in which it can be withdrawn.

#### Scenario: Press opens the question
- **WHEN** an organizer presses "Delete member", in German "Mitglied löschen", on the form of Anna Bergmann
- **THEN** no request to delete goes out and a dialog with the role `alertdialog` and the title "Delete Anna Bergmann?", in German "Anna Bergmann löschen?", is open

#### Scenario: Nothing to withdraw
- **WHEN** an organizer opens a page with one of these actions and presses its button
- **THEN** the page shows no withdraw button, no button that stops a time, no bar that runs down and no number of seconds

### Requirement: Title and description of the question
The title of the question SHALL be a question that names the person or the thing of the action. Its description SHALL be the sentence of consequence that the page shows for the action, and it SHALL be the accessible description of the dialog. An action without a sentence of consequence SHALL have a question without a description.

#### Scenario: Description from the page
- **WHEN** an organizer presses "Delete member" on the form of Anna Bergmann
- **THEN** the dialog has the accessible name "Delete Anna Bergmann?" and the accessible description "This also removes all invitations, responses and waiting mail of Anna Bergmann.", in German "Das entfernt auch alle Einladungen, Rückmeldungen und wartenden Mails von Anna Bergmann."

#### Scenario: No sentence of consequence
- **WHEN** an organizer presses "Delete gathering", in German "Treffen löschen", on a gathering whose section "Delete gathering" shows no sentence of consequence
- **THEN** the dialog shows its title and its two buttons and has no description

### Requirement: Text of an open question
The title and the description of an open question SHALL keep the text they opened with, also when the data of the page loads again, changes or is gone, so the organizer confirms what they read. A page that replaces its whole content with "Page that does not load", or opens another page, because its data answers with an error, closes the question with it.

#### Scenario: Data changes behind the question
- **WHEN** an organizer presses "Delete gathering" on a gathering whose sentence of consequence reads "12 members get the cancellation mail. All responses are lost." and the overview then loads again with 11 such members
- **THEN** the description of the open question still reads "12 members get the cancellation mail. All responses are lost."

#### Scenario: Data goes behind the question
- **WHEN** the question of a deletion is open and a new load of the data of the page gets no answer from the server
- **THEN** the question stays open with its title and its description

### Requirement: Buttons of the question
The question SHALL have exactly two buttons: "Back", in German "Zurück", with the variant `outline`, and a confirming button whose label equals the label of the button that opened the question. When the question opens, the focus SHALL be on "Back", so Enter right after the press confirms nothing.

#### Scenario: Labels
- **WHEN** an organizer presses "Remove from the line-up", in German "Aus den Mitwirkenden nehmen", on the page of Clara Grün
- **THEN** the question shows "Back", in German "Zurück", and "Remove from the line-up", in German "Aus den Mitwirkenden nehmen", and no button that closes it with a cross

#### Scenario: Enter after the press
- **WHEN** an organizer activates "Delete member" with the keyboard and presses Enter again once the question is open
- **THEN** the focus was on "Back", the question closes and no request to delete goes out

### Requirement: Closing the question
"Back" and Escape SHALL close the question, send nothing and put the focus on the button that opened it. A press outside the question SHALL not close it. While the question is open, the focus SHALL never move to an element outside it.

#### Scenario: Escape
- **WHEN** the question "Delete Anna Bergmann?" is open and the organizer presses Escape
- **THEN** the question closes, no request to delete goes out and "Delete member" has the focus

#### Scenario: Press outside
- **WHEN** the question "Delete Anna Bergmann?" is open and the organizer presses on the page behind it
- **THEN** the question stays open and no request goes out

#### Scenario: Tab stays inside
- **WHEN** the question is open and the organizer presses Tab three times
- **THEN** the focus is on "Back" or on the confirming button after each press

### Requirement: Question while its request runs
A press on the confirming button SHALL send the request of the action once. While that request runs, both buttons of the question SHALL be disabled and neither Escape nor "Back" SHALL close it. After a success the question SHALL close and the page SHALL do what the action names as its outcome.

#### Scenario: Two quick presses
- **WHEN** an organizer presses the confirming "Delete member" twice before the button is disabled
- **THEN** exactly one request to delete goes out

#### Scenario: Escape during the request
- **WHEN** the request of the confirmed action runs and the organizer presses Escape
- **THEN** the question stays open and both of its buttons are disabled

### Requirement: Failure in the question
After a request that fails unexpectedly the question SHALL stay open, show "Something went wrong. Try again.", in German "Etwas ist schiefgegangen. Versuch es noch einmal.", as an `Alert` of the kind error in a region with `role="alert"` inside the dialog, enable both buttons and put the focus on the confirming button. A new press on the confirming button SHALL send the request again. Closing and opening the question SHALL remove the alert.

#### Scenario: Server fails
- **WHEN** an organizer confirms each of the eight questions and the server answers each request with status 500
- **THEN** each question stays open, shows "Something went wrong. Try again." inside the dialog and its confirming button is enabled and has the focus

#### Scenario: Failure is gone after a new opening
- **WHEN** a question shows "Something went wrong. Try again.", the organizer presses "Back" and opens the question again
- **THEN** the question shows no alert

### Requirement: Look of the confirming button
The confirming button of the question SHALL be filled with the error colour. Its label SHALL reach a contrast of at least 4.5:1 against its fill in the light and in the dark colour scheme, at rest and on hover. While the operating system forces its own colours, both buttons of the question SHALL keep a visible edge and a readable label. The button on the page that opens the question SHALL keep the variant `outline` and carry no alert colour.

#### Scenario: Contrast in both schemes
- **WHEN** the question "Delete Anna Bergmann?" is open in the light and in the dark colour scheme and the pointer rests on the confirming button and then leaves it
- **THEN** the label of the confirming button reaches at least 4.5:1 against the fill of the button in each of the four states

#### Scenario: Forced colours
- **WHEN** the question is open while the operating system forces its own colours
- **THEN** "Back" and the confirming button each show an edge and their label

#### Scenario: Button on the page
- **WHEN** an organizer opens a page that offers one of the eight actions
- **THEN** the button of the action has the variant `outline` and no alert colour

### Requirement: Backdrop of a dialog
A dialog that locks the page behind it SHALL darken that page with half transparent black in the light and in the dark colour scheme, without a blur. The dialog SHALL have an edge of 1 px in the colour of the edge of a control, which sets it apart in the dark colour scheme, where its surface is close to the darkened page.

#### Scenario: Backdrop in both schemes
- **WHEN** an organizer opens the question "Delete Anna Bergmann?" or the dialog "Notify members?" in the light and in the dark colour scheme
- **THEN** black at 50 % covers the whole page behind the dialog and the dialog has an edge of 1 px in the colour of the edge of a field

### Requirement: Narrow question
The question SHALL wrap a title, a name and a label without cutting them. At 320 px and at 390 px with text at 200 % it SHALL scroll only vertically, and both buttons SHALL be reachable with their whole label.

#### Scenario: Name of 100 characters
- **WHEN** an organizer opens the question of the deletion of a gathering, a project, a member and a section, each with a title or name of 100 characters without spaces, at 320 px and at 390 px with text at 200 %
- **THEN** each question shows the whole word in its title, scrolls only vertically and shows both buttons with their whole label

#### Scenario: Long label
- **WHEN** an organizer with a German interface opens the question of "Aus den Mitwirkenden nehmen" at 390 px with text at 200 %
- **THEN** the label of the confirming button wraps and is not cut

### Requirement: List controls on the page colour
Controls that act on a list, such as search, filters and sorting, SHALL stand on the page colour and be filled with it, also while they are disabled. The same controls inside a form SHALL keep the surface colour. The buttons "Previous" and "Next", in German "Zurück" and "Weiter", that turn the pages of a list are no such controls and SHALL keep the surface colour and an edge.

#### Scenario: Controls of the member list
- **WHEN** an organizer opens the member list in light and in dark colours at 390 px with "More filters", in German "Weitere Filter", expanded
- **THEN** the search field, the trigger "More filters" and each of the chips "All", "Active" and "Inactive" and the section chips that is not chosen have the computed background colour of the page, and a chosen chip shows the selected surface

#### Scenario: Controls of the overview of a gathering
- **WHEN** an organizer opens the overview of a gathering in light and in dark colours at 390 px with "More filters", in German "Weitere Filter", expanded
- **THEN** the search field, the status chips, the trigger "More filters", each chip of sections, beds and cars that is not chosen and the selects "Sort by", in German "Sortieren nach", and "Group by", in German "Gruppieren nach", have the computed background colour of the page

#### Scenario: Order of the list of gatherings
- **WHEN** an organizer opens the list of gatherings in light and in dark colours
- **THEN** the chip "By project" or "By date", in German "Nach Projekt" or "Nach Datum", that is not chosen has the computed background colour of the page and the chosen one shows the selected surface

#### Scenario: Same controls inside a form
- **WHEN** an organizer opens the page "Edit line-up", in German "Mitwirkende bearbeiten", of a project at `/projects/:id/line-up`
- **THEN** its search field and its chips that are not chosen have the computed background colour of a card, not of the page

#### Scenario: Paging buttons on the surface colour
- **WHEN** an organizer opens the second page of a member list longer than one page in light and in dark colours
- **THEN** the buttons "Previous" and "Next", in German "Zurück" and "Weiter", have the computed background colour of a card and an edge of 1 px

#### Scenario: Edge and forced colours stay
- **WHEN** the operating system forces its own colours and an organizer opens the member list
- **THEN** the search field, the chips and the trigger "More filters" still show their edge of 1 px, and a chosen chip its edge of 3 px in the colour of the system for a selection

## MODIFIED Requirements

### Requirement: Primary colour
The primary colour SHALL be the only colour of controls, except where "Places of an alert colour" gives a control an alert colour. It SHALL mark the main action, a chosen option, the current entry of the navigation, presence and the sign of an accepted invitation. The selected surface SHALL derive from the primary colour.

#### Scenario: Main action
- **WHEN** a page offers a main action
- **THEN** exactly one button of the view is filled with the primary colour
- **AND** each control of a list in the sense of the requirement "List controls on the page colour", such as search, filters such as the trigger "More filters", in German "Weitere Filter", and sorting, has the colour that this requirement gives it and an edge
- **AND** every other button that is no control of a list in the sense of that requirement has the surface colour and an edge, including the buttons "Previous" and "Next", in German "Zurück" and "Weiter", that turn the pages of a list

#### Scenario: Brand colour of an instance
- **WHEN** the value of the primary role changes
- **THEN** the main action, chosen options, the current entry of the navigation, presence bars and the sign of an accepted invitation follow it, and no other value needs a change

### Requirement: Places of an alert colour
An alert colour SHALL appear only on the surface and the edge of an alert, on the edge of a field with an error, on a sign and on a control whose meaning needs it. A sign stands in an alert, before the message of a field or before a short statement inside a row. The confirming button of a question before a destructive action SHALL carry the error colour, as "Look of the confirming button" describes. A chip, a tag, a chosen option, the focus indicator and text SHALL never carry an alert colour.

#### Scenario: Alert with an action
- **WHEN** a warning alert holds a button
- **THEN** the sign, the surface and the edge carry the warning colour, the statement has the text colour and the button looks like every other secondary button

#### Scenario: Statement inside a row
- **WHEN** a row of a list states that a mail failed and offers to send it again
- **THEN** only the sign before the statement carries the warning colour, and the statement and the button do not

#### Scenario: Error outside a field
- **WHEN** a page reports that an action failed
- **THEN** the message has the text colour

#### Scenario: Field with an error
- **WHEN** a form marks a field as invalid
- **THEN** the field has an edge in the error colour, and the message below it has a sign in the error colour and the text colour

#### Scenario: Deleting
- **WHEN** a page offers an action that deletes something and an organizer presses its button
- **THEN** the button on the page carries no alert colour and the confirming button of the question is filled with the error colour

### Requirement: Focus after a failed request
A control that disables its pressed button while a request runs SHALL put the focus back on that button once the request has failed unexpectedly and the button is enabled again. The focus SHALL never stay on the body of the page.

Each scenario below presses the button so that the focus lies on the body while the request runs, lets the server answer the request with status 500 and waits for the focus.

#### Scenario: Send of the invitations
- **WHEN** an organizer presses "Send {count} invitations", in German "{count} Einladungen senden", in the step "Check" of the invite page of a gathering, and once more on the invite page of a project, and `POST` of the invitations fails
- **THEN** each step shows "The invitations were not sent. Try again.", in German "Die Einladungen sind nicht verschickt. Versuch es noch einmal.", and "Send {count} invitations" is enabled and has the focus

#### Scenario: Save of a line-up
- **WHEN** an organizer ticks a member on the line-up page of a project, and once more on the line-up page of a gathering, presses "Save", in German "Speichern", and the save fails
- **THEN** each page shows "Something went wrong. Try again.", in German "Etwas ist schiefgegangen. Versuch es noch einmal.", and "Save" is enabled and has the focus

#### Scenario: Sign-in
- **WHEN** someone enters a mail address on the sign-in page and presses "Send sign-in link", in German "Anmeldelink senden", and the request fails, and someone presses "Sign in", in German "Anmelden", on the page of a sign-in link and the confirmation fails
- **THEN** each page shows "Something went wrong. Try again." and the pressed button is enabled and has the focus

#### Scenario: Step "Check the change"
- **WHEN** an organizer presses "Save and add to the project", in German "Speichern und ins Projekt hängen", in the step "Check the change" and the save fails before the server took it
- **THEN** the step shows "Something went wrong. Try again." and "Save and add to the project" is enabled and has the focus

#### Scenario: Controls of a gathering
- **WHEN** an organizer presses "Resend", in German "Neu senden", next to a failed mail in the overview, "Take back {name}" in the list "Taken out", and "Resend" and "Revoke link", in German "Link widerrufen", on the page of an invitation, and each request fails
- **THEN** each control shows "Something went wrong. Try again." and the pressed button is enabled and has the focus

#### Scenario: Controls of a member of a project
- **WHEN** an organizer presses "Add to the line-up", in German "Von Hand eintragen", on the page of an asked member, and "Invite again", in German "Erneut einladen", "Resend" and "Revoke link" in the section "Link to the project", and each request fails
- **THEN** each section shows "Something went wrong. Try again." and the pressed button is enabled and has the focus

#### Scenario: Send in a dialog
- **WHEN** an organizer presses "Notify", in German "Benachrichtigen", in the dialog of the overview of a gathering, "Send reminders", in German "Erinnerungen senden", in the dialog "Remind members?", in German "Mitglieder erinnern?", and "Send reminders" in the dialog "Remind the line-up?", and each send fails
- **THEN** each dialog stays open, shows "Something went wrong. Try again." and its send button is enabled and has the focus

#### Scenario: Retry after a failed load
- **WHEN** a list fails to load, an organizer presses "Try again", in German "Erneut versuchen", in its alert and the load fails again, and a page fails to load, someone presses "Try again" on that page and the load fails again
- **THEN** the alert and the page still stand and the pressed "Try again" is enabled and has the focus

### Requirement: Focus in menus and dialogs after a failed request
For an item of a menu, which closes with the press, the rule "Focus after a failed request" SHALL put the focus on the trigger of the menu. In an open dialog the focus SHALL never leave the dialog. The question before a destructive action follows "Failure in the question".

#### Scenario: Sign-out from the menu
- **WHEN** an organizer opens the menu "Account of {name}", in German "Konto von {name}", presses "Sign out", in German "Abmelden", and the sign-out fails
- **THEN** "Something went wrong. Try again." stands next to the trigger and the trigger has the focus

## REMOVED Requirements

### Requirement: Controls of a list on the page colour
**Reason**: Its scenario of a control that is disabled during a deletion goes away with the withdraw period.
**Migration**: See "List controls on the page colour", which keeps the rule and the other scenarios.

### Requirement: Withdraw instead of confirm
**Reason**: The withdraw period goes away. A dialog asks before the action.
**Migration**: See "Question before a destructive action" and the requirements after it.

### Requirement: Look of the withdraw button
**Reason**: The withdraw period goes away. A dialog asks before the action.
**Migration**: See "Question before a destructive action" and the requirements after it.

### Requirement: Pause button of the withdraw period
**Reason**: The withdraw period goes away. A dialog asks before the action.
**Migration**: See "Question before a destructive action" and the requirements after it.

### Requirement: Stopping the time in the withdraw period
**Reason**: The withdraw period goes away. A dialog asks before the action.
**Migration**: See "Question before a destructive action" and the requirements after it.

### Requirement: Withdraw and focus during the period
**Reason**: The withdraw period goes away. A dialog asks before the action.
**Migration**: See "Question before a destructive action" and the requirements after it.

### Requirement: Alert while the time stands
**Reason**: The withdraw period goes away. A dialog asks before the action.
**Migration**: See "Question before a destructive action" and the requirements after it.

### Requirement: Announcements of the withdraw period
**Reason**: The withdraw period goes away. A dialog asks before the action.
**Migration**: See "Question before a destructive action" and the requirements after it.

### Requirement: Layout of the buttons in the withdraw period
**Reason**: The withdraw period goes away. A dialog asks before the action.
**Migration**: See "Question before a destructive action" and the requirements after it.

### Requirement: Long words in the texts of a withdraw period
**Reason**: The withdraw period goes away. A dialog asks before the action.
**Migration**: See "Narrow question".

## RENAMED Requirements

- FROM: `### Requirement: Focus in menus, dialogs and withdraw periods after a failed request`
- TO: `### Requirement: Focus in menus and dialogs after a failed request`
