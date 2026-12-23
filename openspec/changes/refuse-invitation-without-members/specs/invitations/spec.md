# Spec Delta

## ADDED Requirements

### Requirement: Invitation to a gathering names its members
`POST /api/gatherings/{id}/invitations` SHALL name at least one member in `memberIds`. Adunata SHALL refuse a request without `memberIds` or with an empty list with status 422 and the code `required` on the field `memberIds`, whichever gathering it addresses, and SHALL create no invitation and queue no mail. A request without a valid organizer session SHALL still get status 401.

#### Scenario: Request without members
- **WHEN** an organizer sends `POST /api/gatherings/{id}/invitations` with the body `{}` for an open gathering while two active members are not invited
- **THEN** Adunata answers with status 422 and `{"errors":[{"field":"memberIds","code":"required"}]}`, creates no invitation and queues no mail

#### Scenario: Request with an empty list
- **WHEN** an organizer sends `POST /api/gatherings/{id}/invitations` with the body `{"memberIds":[]}` for an open gathering while two active members are not invited
- **THEN** Adunata answers with status 422 and `{"errors":[{"field":"memberIds","code":"required"}]}`, creates no invitation and queues no mail

### Requirement: Changes of the choice and the browser history
In the step "Choice" a tick, an edit of the search, a switch of the view and an applied preselection SHALL take effect without a write to the browser history. Only the first change at an address that names the step "Check" without a tick SHALL write once, to turn the address into that of the step "Choice".

#### Scenario: Many ticks in a row
- **WHEN** an organizer ticks 150 members in a row in the step "Choice"
- **THEN** all 150 members are ticked, the status line counts 150 selected members and the client has neither added nor replaced an entry of the history since the first tick

#### Scenario: Search, view and preselection
- **WHEN** an organizer edits the search, switches the view to "Selected" and back and applies a preselection in the step "Choice"
- **THEN** each change shows and the client has neither added nor replaced an entry of the history

#### Scenario: First tick at the address of the step "Check"
- **WHEN** an organizer opens the address of the step "Check" without any tick and ticks two members one after the other
- **THEN** the page stays on the step "Choice" with both ticks, the address no longer names the step "Check" and the client replaced one entry of the history

### Requirement: Empty list of the step "Choice"
When the step "Choice" has no active member to list, it SHALL show "No active members yet.", in German "Noch keine aktiven Mitglieder.", in place of the rows, whatever the search and the view are. Otherwise, when the view "Selected" holds nobody, it SHALL show "Nobody is selected yet.", in German "Noch niemand ausgewählt.", in place of the rows, whatever the search is. Both SHALL be plain text without a button.

#### Scenario: No active member
- **WHEN** an organizer opens the step "Choice" while no member is active
- **THEN** the place of the rows shows "No active members yet." without a button

#### Scenario: Nobody selected
- **WHEN** an organizer without a tick switches the view to "Selected"
- **THEN** the place of the rows shows "Nobody is selected yet." without a button

#### Scenario: Nobody selected with a search
- **WHEN** an organizer without a tick enters "xyz" in the search and switches the view to "Selected"
- **THEN** the place of the rows shows "Nobody is selected yet." and neither the text about the search nor "Reset search"

#### Scenario: Search without a hit
- **WHEN** an organizer enters "xyz" in the search of the view "All" and no active member matches
- **THEN** the place of the rows shows "No member matches the search “xyz”." with the button "Reset search"

#### Scenario: Last tick removed in the view "Selected"
- **WHEN** an organizer with one ticked member removes that tick in the view "Selected"
- **THEN** the row of the member stays without a tick and the text "Nobody is selected yet." does not show

## MODIFIED Requirements

### Requirement: Browser history of the invitation steps
Each step SHALL have its own entry in the browser history, and the Back key and a reload SHALL keep the step, every tick, the search and the view.

#### Scenario: Back key keeps the ticks
- **WHEN** an organizer with two ticks opens the step "Check" and presses the Back key of the browser
- **THEN** the step "Choice" shows with both ticks

#### Scenario: Reload keeps the step
- **WHEN** an organizer reloads the page in the step "Check"
- **THEN** the step "Check" shows with the same members

#### Scenario: Reload keeps the choice
- **WHEN** an organizer ticks two members, enters a search, switches the view to "Selected" and reloads the page in the step "Choice"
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
