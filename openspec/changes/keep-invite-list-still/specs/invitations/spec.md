# Spec Delta

## ADDED Requirements

### Requirement: Head of the list in the step "Choice"
While the step "Choice" shows at least one row, a head SHALL stand directly above the rows with the checkbox "Select all shown", in German "Alle angezeigten auswählen", whether or not a member is ticked. The text SHALL be visible and be the label of the checkbox. A tick, on a row or through the checkbox in the head, SHALL move neither the head nor a row, also when the sentence about an applied preselection goes with it. The step SHALL offer no button "Clear all ticks".

#### Scenario: First tick moves nothing
- **WHEN** an organizer ticks the first member on the invite page of a gathering, and once more on that of a project, at 1280 px and at 390 px
- **THEN** the head and every row keep their position on the page and no button "Clear all ticks" shows

#### Scenario: Tick after a preselection
- **WHEN** an organizer applies a preselection at 390 px, so that the status line takes more than one line, and then ticks or clears a member
- **THEN** the sentence about the applied preselection is gone and the head and every row keep their position on the page

#### Scenario: No row
- **WHEN** the step "Choice" shows a text in place of the rows, because no member is active, nobody is selected in the view "Selected" or the search matches nobody
- **THEN** the page shows no checkbox "Select all shown"

### Requirement: State of the checkbox in the head
The checkbox in the head SHALL count the rows that the search and the view show and that have a check box. It SHALL be empty while none of them is ticked, mixed while some are and ticked while all are. A screen reader SHALL get the same state. While no shown row has a check box, it SHALL be disabled and empty.

#### Scenario: From empty to ticked
- **WHEN** an organizer ticks the 3 members of the list one after the other
- **THEN** the checkbox in the head is empty before the first tick, mixed after the first and the second and ticked after the third

#### Scenario: State follows the search
- **WHEN** an organizer ticks Ada, enters a search that shows only Ada and then a search that shows only Hannah, who has no tick
- **THEN** the checkbox in the head is ticked at the first search and empty at the second

#### Scenario: Row without a check box
- **WHEN** one of 3 active members is invited to the gathering already and an organizer ticks the other two
- **THEN** the checkbox in the head is ticked

#### Scenario: Only rows without a check box
- **WHEN** every active member is invited to the gathering already
- **THEN** the checkbox in the head shows disabled and without a tick

### Requirement: Press on the checkbox in the head
A press on the empty or mixed checkbox in the head SHALL tick every row it counts. A press on the ticked one SHALL clear the tick of every row it counts. The focus SHALL stay on the checkbox. For the status line, the notices and the stored choice a press SHALL count as one change by hand, as a single tick does.

#### Scenario: Tick all and clear all
- **WHEN** an organizer with one of 3 members ticked presses the checkbox in the head twice
- **THEN** after the first press all 3 are ticked and the status line reads "3 of 3 active members selected", after the second none is ticked and it reads "0 of 3 active members selected", and the focus is on the checkbox after both

#### Scenario: Clear in the view "Selected"
- **WHEN** an organizer with two ticked members chooses the view "Selected" and presses the checkbox in the head
- **THEN** both rows stay without a tick, the checkbox in the head is empty and another press ticks both again

#### Scenario: Notices
- **WHEN** an organizer presses "Continue" without a tick and then the checkbox in the head, and once more applies a preselection and then presses the checkbox
- **THEN** the alert "Choose at least one member." is gone after the first press and the sentence about the applied preselection after the second

### Requirement: Ticks that the checkbox in the head does not count
At a press on the checkbox in the head, the tick of every member who has a check box and whose row the search or the view hides SHALL stay as it is. A press that clears SHALL also drop the tick of every member who has lost the check box since the tick, whether or not the row shows, so that the tick does not come back with the check box.

#### Scenario: Hidden tick stays
- **WHEN** an organizer ticks Ada, enters a search that shows only Hannah, presses the checkbox in the head twice and empties the search
- **THEN** Hannah was ticked after the first press, and at the end Ada is ticked and Hannah is not

#### Scenario: Tick of a member invited meanwhile
- **WHEN** an organizer ticks Hannah, another organizer invites her, the list loads again, the organizer clears the list with the checkbox in the head and Hannah can be ticked again while the choice is open
- **THEN** Hannah is not ticked
