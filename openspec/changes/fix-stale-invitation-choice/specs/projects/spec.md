# Spec Delta

## MODIFIED Requirements

### Requirement: Steps of a sent invitation to a project in the history
An entry of the steps "Choice" and "Check" of a sent invitation to a project that the history shows again after the send SHALL show the step "Choice" without ticks. The only exception is an entry that the send could not replace, for example because it ended on another page, once the page was reloaded while the browser refuses to write to the session storage. Such an entry MAY show its ticks again. In the step "Choice" the row of each ticked member just invited SHALL then say "invited again", in German "wird erneut eingeladen". An entry of the step "Check" MAY then show the step "Check" again, which SHALL count these members as asked already. Changes made there afterwards SHALL take effect as in a new invitation, however many invitations were sent from that entry before.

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

#### Scenario: Reload without session storage after a send that ended on another page
- **WHEN** the browser refuses to write to the session storage, an organizer sends the invitation to Mia and Ben, opens another page before the server answers with status 201, reloads the page of the project and then goes back to the entry of the step "Choice"
- **THEN** the rows of Mia and Ben say "invited again" if they are ticked

#### Scenario: Step "Check" after a reload without session storage
- **WHEN** the browser refuses to write to the session storage, an organizer sends the invitation to Mia and Ben, opens another page before the server answers with status 201, reloads the page of the project and then goes back to the entry of the step "Check"
- **THEN** the page says "2 of them are asked already and receive a new link." if it shows the step "Check"

### Requirement: Back after sending the invitation to a project
After a send, going back in the history from the page of the project SHALL show the step "Choice" without the ticks of the members just invited, so "Continue" and "Send" cannot mail them again. The only exception is the one that the requirement "Steps of a sent invitation to a project in the history" names for a reload while the browser refuses to write to the session storage.

#### Scenario: Back after a send
- **WHEN** an organizer ticks Mia and Ben, presses "Continue", sends the invitation and then goes back in the browser from the page of the project
- **THEN** the step "Choice" opens with neither Mia nor Ben ticked and the outbox holds one mail of the project to each of them, not two

#### Scenario: Back after "Invite again"
- **WHEN** an organizer presses "Invite again" in the section "Asked", sends the invitation to the two active asked members and then goes back in the browser from the page of the project
- **THEN** the step "Choice" opens with no member ticked
