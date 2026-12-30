# Spec Delta

## MODIFIED Requirements

### Requirement: Empty list of the step "Choice"
When the step "Choice" has no active member to list, it SHALL show "No active members yet.", in German "Noch keine aktiven Mitglieder.", in place of the rows, whatever the search and the view are. Otherwise, when the view "Selected" holds nobody, it SHALL show "Nobody is selected yet.", in German "Noch niemand ausgewählt.", in place of the rows, whatever the search is. Both SHALL be muted text without a button. When only the search leaves no row, the step SHALL offer "Reset search and filters", in German "Suche und Filter zurücksetzen", which empties the search, chooses the view "All" and moves the focus to the search field. The view "Selected" SHALL list only members who have a check box.

#### Scenario: No active member
- **WHEN** an organizer opens the step "Choice" while no member is active
- **THEN** the place of the rows shows "No active members yet." without a button

#### Scenario: Nobody selected
- **WHEN** an organizer without a tick switches the view to "Selected"
- **THEN** the place of the rows shows "Nobody is selected yet." without a button

#### Scenario: Nobody selected with a search
- **WHEN** an organizer without a tick enters "xyz" in the search and switches the view to "Selected"
- **THEN** the place of the rows shows "Nobody is selected yet." and neither the text about the search nor "Reset search and filters"

#### Scenario: Search without a hit
- **WHEN** an organizer enters "xyz" in the search of the view "All" and no active member matches
- **THEN** the place of the rows shows "No member matches the search “xyz”." with the button "Reset search and filters"

#### Scenario: Last tick removed in the view "Selected"
- **WHEN** an organizer with one ticked member removes that tick in the view "Selected"
- **THEN** the row of the member stays without a tick and the text "Nobody is selected yet." does not show

#### Scenario: Selected member was invited meanwhile
- **WHEN** an organizer ticks one member for a gathering, switches the view to "Selected", sends the invitation and goes back in the history to the step "Choice"
- **THEN** the view "Selected" shows no row, the place of the rows shows "Nobody is selected yet." without a button and the status line counts 0 selected members

#### Scenario: One of two selected members was invited meanwhile
- **WHEN** the history shows a step "Choice" in the view "Selected" with the ticks of two members, of whom one has been invited to the gathering since
- **THEN** the view "Selected" lists only the other member, with a tick, and the status line counts one selected member

#### Scenario: Search without a hit in the view "Selected"
- **WHEN** an organizer with one ticked member chooses the view "Selected", enters "xyz" in the search and then presses "Reset search and filters"
- **THEN** the place of the rows first shows "No member matches the search “xyz” and the filter.", then every active member stands under the view "All", the tick is still set and the search field has the focus
