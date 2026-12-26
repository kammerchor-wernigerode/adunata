# Spec Delta

## ADDED Requirements

### Requirement: Focus when the sections fail after a retry of the settings
When a retry below the heading "Details and rules" has failed and the sections fail to load only after it is over, the "Try again", in German "Erneut versuchen", of the alert for the whole page SHALL take the focus, unless the focus is on another control. This is an exception to the rule of the capability `user-interface` that an alert that first appears after a retry is over takes no focus because of it.

#### Scenario: Sections fail after the retry
- **WHEN** only the settings failed to load, an organizer presses "Try again", the settings fail again, that "Try again" has the focus and then a repeated load of the sections in the background fails
- **THEN** the alert stands below the main heading, the heading "Details and rules" is gone and the "Try again" of the alert has the focus

## MODIFIED Requirements

### Requirement: Focus after a repeated load of the settings
On the page "Settings" and on the form of a table, the focus after "Try again", in German "Erneut versuchen", SHALL follow the requirements on the focus after a retry of a part in the capability `user-interface`. The heading that takes the focus SHALL be "Lists of the ensemble" when only the sections had failed, "Details and rules" when only the settings of the page had failed and the main heading otherwise.

#### Scenario: Settings load on the second try
- **WHEN** only the settings failed to load and an organizer presses "Try again" and they load
- **THEN** the heading "Details and rules" has the focus

#### Scenario: Only one of two loads on the second try
- **WHEN** sections and settings failed to load, an organizer presses "Try again" and only the sections load
- **THEN** the "Try again" below the heading "Details and rules" has the focus

#### Scenario: Sections fail during the retry of the settings
- **WHEN** only the settings failed to load, an organizer presses "Try again" below the heading "Details and rules", a repeated load of the sections in the background fails while the settings load and then the settings fail again
- **THEN** the alert stands below the main heading, the heading "Details and rules" is gone and the "Try again" of the alert has the focus

#### Scenario: Focus moved during the retry of the settings
- **WHEN** only the settings failed to load, an organizer presses "Try again" below the heading "Details and rules", moves the focus to a link of the navigation while the settings load, and settings and sections both fail
- **THEN** the alert stands below the main heading and the link still has the focus
