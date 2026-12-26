# Spec Delta

## ADDED Requirements

### Requirement: Running send of an invitation
While a send of invitations to a gathering or a project runs, the step "Check" of the invitation to that gathering or project SHALL show "Send {count} invitations", in German "{count} Einladungen senden", disabled, also after the organizer has left the page and come back without a reload. No second request SHALL go out during that time. A running send SHALL not disable the button for another gathering or project. The button SHALL not wait for lists that load again after a successful send.

#### Scenario: Jump away and back during a send to a project
- **WHEN** an organizer presses "Send invitation" in the step "Check" for one project, jumps in the history to the invitation to another project, waits until it has loaded and jumps back before the server has answered
- **THEN** the step "Check" shows "Send invitation" disabled, a press on it sends nothing and the server has received exactly one `POST /api/projects/{id}/invitations`

#### Scenario: Jump away and back during a send to a gathering
- **WHEN** an organizer does the same with the invitations to two gatherings
- **THEN** the step "Check" shows "Send invitation" disabled, a press on it sends nothing and the server has received exactly one `POST /api/gatherings/{id}/invitations`

#### Scenario: Another invitation during a send
- **WHEN** an organizer presses "Send invitation" for one gathering or project and jumps in the history to the step "Check" of the invitation to another one before the server has answered
- **THEN** "Send invitation" is enabled there once the page has loaded, and a press on it sends the invitation to that other gathering or project

#### Scenario: Success after a jump away and back
- **WHEN** an organizer jumps away and back during a send and the server then answers with status 201 for one member
- **THEN** the page of the project or the overview of the gathering opens with "One member invited.", in German "Ein Mitglied eingeladen."

### Requirement: Members just invited to a gathering
The invitation to a gathering SHALL treat the members of a successful send as invited, also while the list of invitations still loads again.

#### Scenario: Return after a send while the invitations load again
- **WHEN** a send to a gathering has succeeded and the organizer goes back in the history to the step "Check" while the list of invitations still loads again
- **THEN** the page shows the step "Choice" with the invited member without a check box, and no "Send invitation"

### Requirement: Failed send of an invitation after a jump
When a send of invitations fails, the step "Check" of the invitation to that gathering or project SHALL show the error alert "The invitations were not sent. Try again." and "Send {count} invitations" enabled while its ticks are those of the failed send or those that the organizer changed them to while it ran, also when another page was open at the moment the server answered.

#### Scenario: Failure after coming back
- **WHEN** an organizer jumps from the step "Check" to another invitation and back during a send and the server then answers with status 500
- **THEN** the step "Check" shows "The invitations were not sent. Try again." and "Send invitation" enabled

#### Scenario: Failure while another page is open
- **WHEN** an organizer jumps from the step "Check" to another invitation during a send, the server answers with status 500 and the organizer then jumps back
- **THEN** the other invitation shows no alert, and the step "Check" of the first one shows "The invitations were not sent. Try again." and "Send invitation" enabled

#### Scenario: Changed ticks during a send that fails
- **WHEN** an organizer goes back with the browser during a send to a gathering or a project, ticks one more member and presses "Continue", and the server then answers with status 500
- **THEN** the step "Check" shows "The invitations were not sent. Try again." and the button to send enabled

#### Scenario: Selection begun anew during a send that fails
- **WHEN** an organizer goes back with the browser during a send to a gathering or a project, removes every tick, leaves the page, opens the invitation again, ticks another member and presses "Continue", and the server then answers with status 500
- **THEN** the step "Check" shows "Send invitation" enabled and no error alert

### Requirement: End of the alert about a failed send
The alert about a failed send of invitations SHALL be gone once the organizer has changed the ticks after the failure or started another send for that gathering or project. A reload MAY drop it.

#### Scenario: Changed ticks after a failure
- **WHEN** sending the invitation to a gathering or a project fails and the organizer presses "Back to the choice", removes a tick, sets it again and presses "Continue"
- **THEN** the step "Check" shows no error alert

### Requirement: Step "Check" while the next page loads
When an organizer leaves the step "Check" for another page, the page SHALL keep the heading "Check the invitation", in German "Einladung prüfen", and the names of the chosen members until the next page shows. This holds for every way of leaving, also after a successful send. The heading and the subtitle of the step "Choice" SHALL not appear in between.

#### Scenario: Leaving the step "Check"
- **WHEN** an organizer in the step "Check" for a gathering or a project opens another page that is still loading
- **THEN** the page shows the heading "Check the invitation", the names of the chosen members and "Send invitation" and "Back to the choice" disabled, until the other page shows

#### Scenario: Successful send to a gathering
- **WHEN** the server answers a send from the step "Check" for a gathering with status 201 and the overview of the gathering is still loading
- **THEN** the page shows the heading "Check the invitation" and the names of the chosen members until the overview shows, and at no moment the heading "Invite members"

#### Scenario: Successful send to a project
- **WHEN** the server answers a send from the step "Check" for a project, reached through "Continue", with status 201 and the page of the project is still loading
- **THEN** the page shows the heading "Check the invitation" and the names of the chosen members until the page of the project shows, and at no moment the heading "Invite members", although the page goes back in the history in between

### Requirement: Buttons of the step "Check" while the next page loads
While the step "Check" stays on display for a page that is still loading, "Send {count} invitations" and "Back to the choice" SHALL be disabled. When the organizer returns to the step "Check" before the next page has opened, both buttons SHALL be enabled again unless a send runs.

#### Scenario: Return before the next page has opened
- **WHEN** an organizer leaves the step "Check" for a page that is still loading and goes back in the history to the step "Check" before that page has opened
- **THEN** the step "Check" shows the same members and "Send invitation" enabled

## MODIFIED Requirements

### Requirement: Steps while the history moves to another page
The steps "Choice" and "Check" of an invitation SHALL show only the ticks, the search, the view and the notices of that invitation. While the history moves from an invitation to another page that is still loading, the page still shown SHALL offer no control of either step. A page left from the step "Choice" SHALL hide the step, and a page left from the step "Check" SHALL keep it on display as the requirement "Step "Check" while the next page loads" describes. This holds between invitations to gatherings and to projects in both directions and from each step.

#### Scenario: Jump to the step "Check" of another invitation
- **WHEN** an organizer jumps in the history from the step "Choice" or "Check" of the invitation to one gathering or project to the step "Check" of the invitation to another one, whose page is still loading
- **THEN** no enabled button "Send invitation" shows until the other page has loaded, no member ticked for the other invitation shows until then, and "Send invitation" then invites the members ticked there to the other gathering or project

#### Scenario: Jump to the step "Choice" of another invitation
- **WHEN** an organizer jumps in the history from the step "Choice" or "Check" of the invitation to one gathering or project to the step "Choice" of the invitation to another one, whose page is still loading
- **THEN** no check box and no button "Continue" shows until the other page has loaded, and the step "Choice" then shows the ticks of the other invitation

#### Scenario: Leaving the entry of a sent invitation to a gathering
- **WHEN** an organizer goes back in the history to the step "Check" of an invitation to a gathering whose members are all invited, so that the step "Choice" shows, and opens another page that is still loading
- **THEN** neither the heading "Check the invitation" nor the names of the invited members show until the other page shows

#### Scenario: Failed send and a jump to another invitation
- **WHEN** sending the invitation to a gathering fails and the organizer jumps in the history to the step "Check" of the invitation to another gathering
- **THEN** the alert about the failed send does not show there once the other page has loaded

#### Scenario: Jump to a sent invitation of another project
- **WHEN** an organizer jumps in the history from the invitation to one project to an entry of a sent invitation to another project
- **THEN** the step "Choice" of the other project shows without ticks and the address names the other project
