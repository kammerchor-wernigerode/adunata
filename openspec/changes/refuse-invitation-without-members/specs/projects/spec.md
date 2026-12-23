# Spec Delta

## ADDED Requirements

### Requirement: Invitation to a project names its members
`POST /api/projects/{id}/invitations` SHALL name at least one member in `memberIds`. Adunata SHALL refuse a request without `memberIds` or with an empty list with status 422 and the code `required` on the field `memberIds`, whichever project it addresses, and SHALL ask nobody and queue no mail. A request without a valid organizer session SHALL still get status 401.

#### Scenario: Request without members
- **WHEN** an organizer sends `POST /api/projects/{id}/invitations` with the body `{}` while Ben is asked and Mia is active and neither asked nor in the line-up
- **THEN** Adunata answers with status 422 and `{"errors":[{"field":"memberIds","code":"required"}]}`, Mia is not asked, the link of Ben keeps working and the outbox of mails holds no new mail

#### Scenario: Request with an empty list
- **WHEN** an organizer sends `POST /api/projects/{id}/invitations` with the body `{"memberIds":[]}` while Mia is active and neither asked nor in the line-up
- **THEN** Adunata answers with status 422 and `{"errors":[{"field":"memberIds","code":"required"}]}`, Mia is not asked and the outbox of mails holds no new mail

## MODIFIED Requirements

### Requirement: Steps of a sent invitation to a project in the history
An entry of the steps "Choice" and "Check" of a sent invitation to a project that the history shows again after the send SHALL show the step "Choice" without ticks. Changes made there afterwards SHALL take effect as in a new invitation, however many invitations were sent from that entry before.

#### Scenario: Back to the steps after a send that ended on another page
- **WHEN** an organizer presses "Send 2 invitations" from the step "Check" reached through "Continue", opens another page before the server answers with status 201 and then goes back from the page of the project past that other page
- **THEN** both the entry of the step "Check" and the entry of the step "Choice" show the step "Choice" with neither Mia nor Ben ticked

#### Scenario: Reload after a send that ended on another page
- **WHEN** an organizer presses "Send 2 invitations" from the step "Check" reached through "Continue", opens another page before the server answers with status 201, reloads the page of the project and then goes back past that other page
- **THEN** the entry of the step "Check" shows the step "Choice" with neither Mia nor Ben ticked

#### Scenario: Choice changed after "Continue"
- **WHEN** an organizer ticks Mia, presses "Continue", presses "Back to the choice", ticks Ben, goes forward in the history to the step "Check" and presses "Send invitation", and the going back after the answer with status 201 does nothing
- **THEN** the page of the project shows "One member invited.", and going back once shows the step "Choice" with neither Mia nor Ben ticked

#### Scenario: Going back lands after the wait
- **WHEN** an organizer sends the invitation to 2 chosen members from the step "Check" reached through "Continue", the server answers with status 201 and the going back in the history lands only after the page has stopped waiting for it
- **THEN** the page of the project shows "2 members invited.", and the step "Choice" the going back lands on shows neither Mia nor Ben ticked

#### Scenario: Going back after a second send
- **WHEN** an organizer sends an invitation, goes back to the step "Choice", ticks Lea, sends a second invitation, goes back to the step "Choice" again and ticks Ben
- **THEN** the step "Choice" first shows no tick and then shows Ben ticked, and the status line counts one selected member

## REMOVED Requirements

### Requirement: Invitation of every active member without a choice
**Reason**: Inviting is a deliberate action on chosen members. One faulty call without members must not mail the whole ensemble.
**Migration**: Name every member to invite in `memberIds`. The invite page already does so, also for the preselection "All active members".
