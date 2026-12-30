# Spec Delta

## MODIFIED Requirements

### Requirement: Members that do not load in the form of a section
When the members cannot be loaded, the alert of "Page that does not load" of the user interface SHALL stand in place of the list "Members", on the form of a new section too. "Save" SHALL then store the name without a change of members. A list that shows SHALL stay with its ticks when it fails to load again, with the warning about the last state of `user-interface`, and "Save" SHALL store its ticks.

#### Scenario: Members fail to load
- **WHEN** an organizer opens the form of a new section and `GET /api/members` fails
- **THEN** in place of the list the page shows the alert with "Try again", in German "Erneut versuchen", and "Save" adds the section without members

#### Scenario: Members fail to load again after ticks
- **WHEN** an organizer ticks Ben on the form of Alto, a new load of `GET /api/members` fails and the organizer presses "Save"
- **THEN** the list stayed with Ben ticked below the warning, and the save puts Ben into Alto

### Requirement: Members text that does not load
When the members cannot be loaded, the alert of "Page that does not load" of the user interface SHALL stand in place of the text and the button "Delete section" SHALL be disabled until the text shows. While the question is open and while the deletion runs, the text SHALL keep the number it showed when the question opened, even when the members fail to load meanwhile.

#### Scenario: Members do not load
- **WHEN** an organizer opens the form of Alto and `GET /api/members` fails
- **THEN** the section "Delete section" shows the alert with "Try again", in German "Erneut versuchen", and the button "Delete section" is disabled

#### Scenario: Members fail while the question is open
- **WHEN** an organizer presses "Delete section" on the form of Alto while it has 22 members, `GET /api/members` fails while the question is open and the organizer confirms
- **THEN** the description keeps "Alto has 22 members.", the deletion goes through and the list opens with "Alto was deleted. 22 members now have no section."

#### Scenario: Back while the members fail
- **WHEN** an organizer presses "Delete section" on the form of Alto while it has 22 members, `GET /api/members` fails while the question is open and the organizer presses "Back"
- **THEN** no request to delete goes out, the section "Delete section" keeps "Alto has 22 members.", the button "Delete section" is enabled and has the focus, and the warning about the last state of `user-interface` stands above the page
