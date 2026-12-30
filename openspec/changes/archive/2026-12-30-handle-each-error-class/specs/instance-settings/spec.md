# Spec Delta

## MODIFIED Requirements

### Requirement: Focus after a repeated load of the settings that fails
After a "Try again", in German "Erneut versuchen", that fails on the page "Settings" or on the form of a table, the "Try again" of the alert that then stands for what the retry did not load SHALL take the focus. The requirements on the focus after a retry of a part in the capability `user-interface` SHALL hold here too.

#### Scenario: Only one of two loads on the second try
- **WHEN** sections and settings failed to load, an organizer presses "Try again" and only the sections load
- **THEN** the "Try again" below the heading "Details and rules" has the focus

#### Scenario: Sections fail during the retry of the settings
- **WHEN** only the settings failed to load, an organizer presses "Try again" below the heading "Details and rules", a repeated load of the sections in the background fails while the settings load and then the settings fail again
- **THEN** the row "Sections" stays with the warning about the last state below "Lists of the ensemble", the alert stands below "Details and rules" and its "Try again" has the focus

#### Scenario: Focus moved during the retry of the settings
- **WHEN** only the settings failed to load, an organizer presses "Try again" below the heading "Details and rules", moves the focus to a link of the navigation while the settings load, and settings and sections both fail
- **THEN** the alert stands below "Details and rules", the row "Sections" stays with the warning about the last state and the link still has the focus

## REMOVED Requirements

### Requirement: Focus when the sections fail beside a retry of the settings
**Reason**: Sections that show stay when they fail to load again, so no alert for the whole page replaces the one below "Details and rules" any more.
**Migration**: "Focus after a repeated load of the settings that fails" and "Warning about the last state" of `user-interface` say what shows and where the focus goes.
