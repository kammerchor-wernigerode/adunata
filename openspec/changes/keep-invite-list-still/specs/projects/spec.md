# Spec Delta

## MODIFIED Requirements

### Requirement: Asked members in the selection for a project
In the selection of members for a project an active asked member SHALL have a check box and carry "asked", in German "angefragt", and once ticked "invited again", in German "wird erneut eingeladen". The change between the two texts SHALL move no row. Only a tick by hand, on the row or through the checkbox in the head of the list, and "Invite again" SHALL tick an asked member. A preselection SHALL never tick one, as "Preselection on the selection for a project" states.

#### Scenario: Tick an asked member by hand
- **WHEN** an organizer ticks the asked member Ben in the selection of a project
- **THEN** Ben's row reads "invited again" and the status line counts him as selected

#### Scenario: Tick an asked member through the head of the list
- **WHEN** Clara is in the line-up, Ben is asked, Mia is neither and an organizer presses the empty checkbox "Select all shown", in German "Alle angezeigten auswählen"
- **THEN** Ben and Mia are ticked, Ben's row reads "invited again", Clara's row stays without a check box and the checkbox in the head is ticked

#### Scenario: Longer text moves no row
- **WHEN** an organizer presses the checkbox "Select all shown" at 390 px while asked members with short and long names show
- **THEN** each of their rows reads "invited again" and the head and every row keep their position on the page

#### Scenario: Shortcut leaves asked members unticked
- **WHEN** an organizer applies "All active members (5)" while 2 of the 5 are asked
- **THEN** neither asked member is ticked and the status line contains "2 asked members stay unticked."
