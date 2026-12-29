# Spec Delta

## ADDED Requirements

### Requirement: Fold of the staffing block across tabs and without storage
When an organizer folds or unfolds the staffing block in one tab and the browser stores it, the block in every other open tab of the same browser SHALL follow without a reload while its container is narrow. When the browser refuses to store it, Adunata SHALL keep the choice until the page reloads or another tab stores one, also on the overview of another gathering.

#### Scenario: Unfolded in another tab
- **WHEN** two tabs show the folded staffing block at 390 px and an organizer unfolds it in one of them
- **THEN** the block is unfolded in the other tab too

#### Scenario: Refused choice on another gathering
- **WHEN** the browser refuses to write to the storage of the device, an organizer unfolds the block of a gathering at 390 px while the ensemble has 13 sections and then opens the overview of another gathering
- **THEN** the block of the other gathering opens unfolded
