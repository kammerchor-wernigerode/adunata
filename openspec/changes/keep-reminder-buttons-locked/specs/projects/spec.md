# Spec Delta

## ADDED Requirements

### Requirement: "Remind line-up" after a return during the send
While the reminders of a project are being sent, "Remind line-up" on the page of that project SHALL stay locked when the organizer leaves the page and comes back without a reload. It SHALL then show the sign that "Sign of a running request" of `user-interface` describes, counted from the press in the dialog. Once the send has ended, the button SHALL be enabled again. The running reminder SHALL lock neither "Notify line-up" on the page opened again nor a button of another project.

#### Scenario: Page left during the reminder
- **WHEN** an organizer presses "Send reminders" in the dialog, goes back and then forward in the browser before the server answers and presses "Remind line-up"
- **THEN** the button has `aria-disabled="true"`, no dialog opens and the server has received exactly one `POST /api/projects/{id}/reminders`

#### Scenario: Reminder ends after the return
- **WHEN** the organizer has come back during the send, the server then answers with status 201 or 500 and the project still has a recipient of the reminder
- **THEN** "Remind line-up" is enabled and a press on it opens the dialog without an error

#### Scenario: Notification after the return
- **WHEN** the organizer has come back during the send and the line-up has a member to notify
- **THEN** "Notify line-up" is enabled and a press on it opens its dialog

#### Scenario: Another project during the reminder
- **WHEN** an organizer sends the reminders of one project and opens the page of another project with a recipient of the reminder before the server answers
- **THEN** "Remind line-up" is enabled there
