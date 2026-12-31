# Spec Delta

## ADDED Requirements

### Requirement: Button to remind members after a return during the send
While the reminders of a gathering are being sent, the button "Remind {count} members", in German "{count} Mitglieder erinnern", on the page of that gathering SHALL stay locked when the organizer leaves the page and comes back without a reload. It SHALL then show the sign that "Sign of a running request" of `user-interface` describes, counted from the press in the dialog. Once the send has ended, the button SHALL be enabled again. The running send SHALL lock no button of another gathering.

#### Scenario: Page left during the send
- **WHEN** an organizer presses "Send reminders" in the dialog, goes back and then forward in the browser before the server answers and presses "Remind 2 members"
- **THEN** the button has `aria-disabled="true"`, no dialog opens and the server has received exactly one `POST /api/gatherings/{id}/reminders`

#### Scenario: Send ends after the return
- **WHEN** the organizer has come back during the send, the server then answers with status 201 or 500 and 2 members can still be reminded
- **THEN** "Remind 2 members" is enabled and a press on it opens the dialog without an error

#### Scenario: Another gathering during the send
- **WHEN** an organizer sends the reminders of one gathering and opens the page of another gathering with 2 members to remind before the server answers
- **THEN** "Remind 2 members" is enabled there
