# Spec Delta

## MODIFIED Requirements

### Requirement: Reading the member again after "Add to the line-up"
After the action "Add to the line-up" the page SHALL read the member again on every path, also when the check whether the member stands in the line-up fails or throws, so the page shows the view the member has then. Only after a status 404 it SHALL not read again, because the page would then close before anyone reads the reason. Until that read ends, "Add to the line-up" and "Stop asking" SHALL stay disabled. "Remove from the line-up" SHALL stay disabled as long when the page already shows the view of a member of the line-up. Once the read ends, also when it fails or throws, the buttons SHALL be usable again. The text of a failure SHALL show once that read has ended and SHALL stay in the section "Line-up" also when the page then shows the view of a member of the line-up. It SHALL go when a question of that section opens.

#### Scenario: Check after the save fails
- **WHEN** an organizer presses "Add to the line-up" on the page of Mia Zander, the server saves the line-up, answers the first read of the member afterwards with status 500 and the next read with Mia in the line-up
- **THEN** the page shows "Adunata could not do this. If it happens again, tell the operator the error {id}." in the region with `role="alert"` of the section "Line-up", together with "in the line-up" below the heading and the view of a member of the line-up, without a reload

#### Scenario: Check after the save throws
- **WHEN** the first read of the member after the save fails with a network error and the next read returns Mia in the line-up
- **THEN** the page shows "Adunata did not answer. Try again in a moment." together with the view of a member of the line-up, without a reload

#### Scenario: Answer to the save is lost
- **WHEN** an organizer presses "Add to the line-up" on the page of Mia Zander, the server saves the line-up, its answer does not arrive and the next read returns Mia in the line-up
- **THEN** the page shows "Adunata did not answer. Try again in a moment." together with the view of a member of the line-up, without a reload

#### Scenario: Buttons disabled while the member is read again
- **WHEN** an organizer presses "Add to the line-up" on the page of Mia Zander and the read of the member after the action has not ended yet
- **THEN** "Add to the line-up" and "Stop asking" are disabled

#### Scenario: View changes before the read ends
- **WHEN** the server saves the addition, its answer does not arrive, and the page already shows Mia Zander in the line-up while the other data of the page still loads
- **THEN** "Remove from the line-up" is disabled until the text of the failure shows

#### Scenario: Buttons usable after a failed read
- **WHEN** an organizer presses "Add to the line-up" on the page of Mia Zander and the read of the member after the action rejects
- **THEN** "Add to the line-up" and "Stop asking" are enabled again without a reload
