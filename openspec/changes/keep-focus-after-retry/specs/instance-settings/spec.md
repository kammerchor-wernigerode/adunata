# Spec Delta

## MODIFIED Requirements

### Requirement: Focus after a repeated load of the settings
On the page "Settings" and on the form of a table, the focus after "Try again", in German "Erneut versuchen", SHALL follow the requirements on the focus after a retry of a part in the capability `user-interface`. The heading that takes the focus SHALL be "Lists of the ensemble" when only the sections had failed, "Details and rules" when only the settings of the page had failed and the main heading otherwise.

#### Scenario: Settings load on the second try
- **WHEN** only the settings failed to load and an organizer presses "Try again" and they load
- **THEN** the heading "Details and rules" has the focus

#### Scenario: Only one of two loads on the second try
- **WHEN** sections and settings failed to load, an organizer presses "Try again" and only the sections load
- **THEN** the "Try again" below the heading "Details and rules" has the focus
