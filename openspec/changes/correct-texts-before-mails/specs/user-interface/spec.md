# Spec Delta

## MODIFIED Requirements

### Requirement: Question before a destructive action
A press on a button that deletes a member, a section, a project or a gathering, removes a member from a line-up, stops asking a member, takes a member off a gathering or cancels a gathering SHALL not send the request of that action and SHALL open a modal dialog with the role `alertdialog`. The action SHALL happen only after a press on the confirming button of that dialog. No such action SHALL start a period in which it can be withdrawn.

#### Scenario: Press opens the question
- **WHEN** an organizer presses "Delete member", in German "Mitglied löschen", on the form of Anna Bergmann
- **THEN** no request to delete goes out and a dialog with the role `alertdialog` and the title "Delete Anna Bergmann?", in German "Anna Bergmann löschen?", is open

#### Scenario: Nothing to withdraw
- **WHEN** an organizer opens a page with one of these actions and presses its button
- **THEN** the page shows no withdraw button, no button that stops a time, no bar that runs down and no number of seconds

### Requirement: Text of an open question
The title and the description of an open question SHALL keep the text they opened with, also when the data of the page loads again, changes or is gone, so the organizer confirms what they read. Only the question before cancelling a gathering SHALL change its description once after it opened, as "Number of mails in the question before cancelling a gathering" of `gatherings` describes. A page that replaces its whole content with "Page that does not load", or opens another page, because its data answers with an error, closes the question with it.

#### Scenario: Data changes behind the question
- **WHEN** an organizer presses "Delete gathering" on a gathering whose sentence of consequence reads "12 members get the cancellation mail. All responses are lost." and the overview then loads again with 11 such members
- **THEN** the description of the open question still reads "12 members get the cancellation mail. All responses are lost."

#### Scenario: Data goes behind the question
- **WHEN** the question of a deletion is open and a new load of the data of the page gets no answer from the server
- **THEN** the question stays open with its title and its description
