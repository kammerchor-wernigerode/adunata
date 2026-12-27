# Spec Delta

## ADDED Requirements

### Requirement: Focus when the sections fail beside a retry of the settings
When a retry below the heading "Details and rules" fails, the sections fail to load during it or after it and the alert for the whole page replaces the one below that heading, its "Try again", in German "Erneut versuchen", SHALL take the focus. This SHALL hold only while the person has stayed on the page since the retry and the focus is on the replaced "Try again" or on the body of the page. It is an exception to "Focus after a retry that fails again" of the capability `user-interface`.

#### Scenario: Sections fail after the retry
- **WHEN** only the settings failed to load, an organizer presses "Try again", the settings fail again, that "Try again" has the focus and then a repeated load of the sections in the background fails
- **THEN** the alert stands below the main heading, the heading "Details and rules" is gone and the "Try again" of the alert has the focus

#### Scenario: Focus moved after the retry
- **WHEN** only the settings failed to load, an organizer presses "Try again", the settings fail again, the organizer moves the focus to a link of the navigation and then a repeated load of the sections in the background fails
- **THEN** the alert stands below the main heading and the link still has the focus

## MODIFIED Requirements

### Requirement: Focus after a repeated load of the settings
On the page "Settings" and on the form of a table, the focus after "Try again", in German "Erneut versuchen", SHALL follow the requirements on the focus after a retry of a part in the capability `user-interface`. After a retry that loads everything it asked for, the heading that takes the focus SHALL be "Lists of the ensemble" when only the sections had failed, "Details and rules" when only the settings of the page had failed and the main heading otherwise. After a retry that fails, the "Try again" of the alert that then stands for what the retry did not load SHALL take the focus.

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
