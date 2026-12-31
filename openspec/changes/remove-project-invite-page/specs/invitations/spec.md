# Spec Delta

## ADDED Requirements

### Requirement: Own state of each invitation to a gathering
The steps "Choice" and "Check" of an invitation SHALL show only the ticks, the search, the view and the notices of that invitation. This holds from each step.

#### Scenario: Failed send and a jump to another invitation
- **WHEN** sending the invitation to a gathering fails and the organizer jumps in the history to the step "Check" of the invitation to another gathering
- **THEN** the alert about the failed send does not show there once the other page has loaded

### Requirement: Running send of an invitation to a gathering
While a send of invitations to a gathering runs, the step "Check" of the invitation to that gathering SHALL show "Send {count} invitations", in German "{count} Einladungen senden", disabled, also after the organizer has left the page and come back without a reload. No second request SHALL go out during that time. A running send SHALL not disable the button for another gathering. The button SHALL not wait for lists that load again after a successful send.

#### Scenario: Jump away and back during a send to a gathering
- **WHEN** an organizer presses "Send invitation" in the step "Check" for one gathering, jumps in the history to the invitation to another gathering, waits until it has loaded and jumps back before the server has answered
- **THEN** the step "Check" shows "Send invitation" disabled, a press on it sends nothing and the server has received exactly one `POST /api/gatherings/{id}/invitations`

#### Scenario: Another invitation during a send
- **WHEN** an organizer presses "Send invitation" for one gathering and jumps in the history to the step "Check" of the invitation to another one before the server has answered
- **THEN** "Send invitation" is enabled there once the page has loaded, and a press on it sends the invitation to that other gathering

#### Scenario: Success after a jump away and back
- **WHEN** an organizer jumps away and back during a send and the server then answers with status 201 for one member
- **THEN** the overview of the gathering opens with "One member invited.", in German "Ein Mitglied eingeladen."

### Requirement: Step "Check" of an invitation while the next page loads
When an organizer leaves the step "Check" for another page, the page SHALL keep the heading "Check the invitation", in German "Einladung prüfen", and the names of the chosen members until the next page shows. This holds for every way of leaving, also after a successful send. The heading and the subtitle of the step "Choice" SHALL not appear in between.

#### Scenario: Leaving the step "Check"
- **WHEN** an organizer in the step "Check" for a gathering opens another page that is still loading
- **THEN** the page shows the heading "Check the invitation", the names of the chosen members and "Send invitation" and "Back to the choice" disabled, until the other page shows

#### Scenario: Successful send to a gathering
- **WHEN** the server answers a send from the step "Check" for a gathering with status 201 and the overview of the gathering is still loading
- **THEN** the page shows the heading "Check the invitation" and the names of the chosen members until the overview shows, and at no moment the heading "Invite members"

## MODIFIED Requirements

### Requirement: Browser history of the invitation steps
Each step SHALL have its own entry in the browser history, and the Back key and a reload SHALL keep the step, every tick, the search and the view, also when the browser refuses to write to the session storage. A reload SHALL never bring back the choice that an entry started with once the organizer has changed it. The only exception are changes that the page may not write to the history under the requirement "Limit of history writes for changes of the choice".

#### Scenario: Back key keeps the ticks
- **WHEN** an organizer with two ticks opens the step "Check" and presses the Back key of the browser
- **THEN** the step "Choice" shows with both ticks

#### Scenario: Reload keeps the step
- **WHEN** an organizer reloads the page in the step "Check"
- **THEN** the step "Check" shows with the same members

#### Scenario: Reload keeps the choice
- **WHEN** an organizer ticks two members, enters a search, switches the view to "Selected" and reloads the page in the step "Choice"
- **THEN** the step "Choice" shows with both ticks, the search and the view "Selected"

#### Scenario: Reload keeps a removed tick without session storage
- **WHEN** the browser refuses to write to the session storage and an organizer ticks Mia and Ben for a gathering, reloads the page, removes the tick of Ben and reloads the page again
- **THEN** the step "Choice" shows with Mia ticked and Ben not ticked

#### Scenario: Reload keeps every change without session storage
- **WHEN** the browser refuses to write to the session storage and an organizer ticks two members for a gathering, enters a search, switches the view to "Selected" and reloads the page in the step "Choice"
- **THEN** the step "Choice" shows with both ticks, the search and the view "Selected"

#### Scenario: New invitation starts empty
- **WHEN** an organizer ticks a member, leaves the step "Choice" through "Cancel" and presses the button that opens the choice again
- **THEN** the step "Choice" shows without a tick, and going back in the history to the first step "Choice" shows it with the tick

#### Scenario: Back to a choice in the view "Selected"
- **WHEN** an organizer ticks a member, switches the view to "Selected", leaves through "Cancel", opens the choice again and goes back in the history to the first step "Choice"
- **THEN** the view "Selected" lists the ticked member and the text "Nobody is selected yet." does not show

#### Scenario: Check without a tick
- **WHEN** an organizer opens the address of the step "Check" without any tick
- **THEN** the page shows the step "Choice"

### Requirement: Steps while the history moves to another page
While the history moves from an invitation to another page that is still loading, the page still shown SHALL offer no enabled control of either step. A page left from the step "Choice" SHALL hide the step, and a page left from the step "Check" SHALL keep it on display as the requirement "Step "Check" of an invitation while the next page loads" describes. This holds from each step.

#### Scenario: Jump to the step "Check" of another invitation
- **WHEN** an organizer jumps in the history from the step "Choice" or "Check" of the invitation to one gathering to the step "Check" of the invitation to another one, whose page is still loading
- **THEN** no enabled button "Send invitation" shows until the other page has loaded, no member ticked for the other invitation shows until then, and "Send invitation" then invites the members ticked there to the other gathering

#### Scenario: Jump to the step "Choice" of another invitation
- **WHEN** an organizer jumps in the history from the step "Choice" or "Check" of the invitation to one gathering to the step "Choice" of the invitation to another one, whose page is still loading
- **THEN** no check box and no button "Continue" shows until the other page has loaded, and the step "Choice" then shows the ticks of the other invitation

#### Scenario: Leaving the entry of a sent invitation to a gathering
- **WHEN** an organizer goes back in the history to the step "Check" of an invitation to a gathering whose members are all invited, so that the step "Choice" shows, and opens another page that is still loading
- **THEN** neither the heading "Check the invitation" nor the names of the invited members show until the other page shows

### Requirement: Failed send of an invitation after a jump
When a send of invitations fails, the step "Check" of the invitation to that gathering SHALL show the text that "Text of a failed action" of `user-interface` gives as an error alert, or "The invitations were not sent. Try again." without a usable answer, and "Send {count} invitations" enabled while its ticks are those of the failed send or those that the organizer changed them to while it ran, also when another page was open at the moment the server answered.

#### Scenario: Failure after coming back
- **WHEN** an organizer jumps from the step "Check" to another invitation and back during a send and the server then answers with status 500
- **THEN** the step "Check" shows "Adunata could not do this. If it happens again, tell the operator the error {id}." and "Send invitation" enabled

#### Scenario: Failure while another page is open
- **WHEN** an organizer jumps from the step "Check" to another invitation during a send, the server answers with status 500 and the organizer then jumps back
- **THEN** the other invitation shows no alert, and the step "Check" of the first one shows "Adunata could not do this. If it happens again, tell the operator the error {id}." and "Send invitation" enabled

#### Scenario: Changed ticks during a send that fails
- **WHEN** an organizer goes back with the browser during a send to a gathering, ticks one more member and presses "Continue", and the server then answers with status 500
- **THEN** the step "Check" shows "Adunata could not do this. If it happens again, tell the operator the error {id}." and the button to send enabled

#### Scenario: Selection begun anew during a send that fails
- **WHEN** an organizer goes back with the browser during a send to a gathering, removes every tick, leaves the page, opens the invitation again, ticks another member and presses "Continue", and the server then answers with status 500
- **THEN** the step "Check" shows "Send invitation" enabled and no error alert

### Requirement: End of the alert about a failed send
The alert about a failed send of invitations SHALL be gone once the organizer has changed the ticks after the failure or started another send for that gathering. A reload MAY drop it.

#### Scenario: Changed ticks after a failure
- **WHEN** sending the invitation to a gathering fails and the organizer presses "Back to the choice", removes a tick, sets it again and presses "Continue"
- **THEN** the step "Check" shows no error alert

### Requirement: Head of the list in the step "Choice"
While the step "Choice" shows at least one row, a head SHALL stand directly above the rows with the checkbox "Select all shown", in German "Alle angezeigten auswählen", whether or not a member is ticked. The text SHALL be visible and be the label of the checkbox. A tick, on a row or through the checkbox in the head, SHALL move neither the head nor a row, also when the sentence about an applied preselection goes with it. The step SHALL offer no button "Clear all ticks".

#### Scenario: First tick moves nothing
- **WHEN** an organizer ticks the first member on the invite page of a gathering at 1280 px and at 390 px
- **THEN** the head and every row keep their position on the page and no button "Clear all ticks" shows

#### Scenario: Tick after a preselection
- **WHEN** an organizer applies a preselection at 390 px, so that the status line takes more than one line, and then ticks or clears a member
- **THEN** the sentence about the applied preselection is gone and the head and every row keep their position on the page

#### Scenario: No row
- **WHEN** the step "Choice" shows a text in place of the rows, because no member is active, nobody is selected in the view "Selected" or the search matches nobody
- **THEN** the page shows no checkbox "Select all shown"

## REMOVED Requirements

### Requirement: Own state of each invitation
**Reason**: The page that invites members to a project is gone.
**Migration**: The requirement "Own state of each invitation to a gathering" replaces it.

### Requirement: Running send of an invitation
**Reason**: The page that invites members to a project is gone.
**Migration**: The requirement "Running send of an invitation to a gathering" replaces it.

### Requirement: Step "Check" while the next page loads
**Reason**: The page that invites members to a project is gone.
**Migration**: The requirement "Step "Check" of an invitation while the next page loads" replaces it.
