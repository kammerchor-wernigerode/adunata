## MODIFIED Requirements

### Requirement: List of sections
The list SHALL use the whole frame and have the main heading "Sections", in German "Register", and the page action "Add section", in German "Register hinzufügen", placed like the page action of the member list. Below the heading a line in the soft text colour SHALL say "This order applies wherever Adunata shows sections.", in German "Die Reihenfolge gilt überall, wo Adunata Register zeigt."

#### Scenario: English list
- **WHEN** an organizer with English as the language of the interface opens the list of sections while at least one section exists
- **THEN** the header shows "Settings" and the page shows the heading "Sections" and the page action "Add section"

### Requirement: Form of a section
The form SHALL stand in the narrow column and have the heading "Add section", in German "Register hinzufügen", for a new section or "Edit Alto" for the section Alto, in German "Alt bearbeiten" for the section Alt, the field "Name", the list "Members", in German "Mitglieder", below it and the buttons "Save", in German "Speichern", and "Cancel", in German "Abbrechen". "Cancel", in German "Abbrechen", SHALL return to the list.

#### Scenario: Cancel
- **WHEN** an organizer presses "Cancel", in German "Abbrechen", on the form of a new section
- **THEN** the list of sections opens and no section was added

### Requirement: Bar of the form of a section
"Save" and "Cancel" SHALL stand in a bar at the lower edge of the form, set apart by an edge, which sticks to the bottom of the window while the list scrolls, as "Bar of the page "Edit line-up"" of the projects describes. The bar SHALL hold the region with `role="alert"` of the form above the buttons.

#### Scenario: Bar sticks while the list scrolls
- **WHEN** an organizer opens the form of a section at 1280 by 720 px while 100 members exist and scrolls to the middle of the list
- **THEN** "Save" and "Cancel" stand fully visible at the bottom of the window, with an edge above them

#### Scenario: Focused checkbox above the bar
- **WHEN** an organizer moves the focus with Tab to the checkbox of the last row of the list
- **THEN** the checkbox stands fully above the bar

#### Scenario: Fields clear of the bar in a short window
- **WHEN** an organizer opens the form of a section with 22 members at 1280 by 500 px, where the sticky bar covers part of the form on load, and moves the focus to the field "Name", the search, each option of "Show" and the checkbox of the first and of the last row
- **THEN** each of them stands fully above the top of the bar once it has the focus, and the page scrolls only vertically

#### Scenario: Low window
- **WHEN** an organizer opens the same form at 1280 by 480 px with text at 200 %, where the window is 15rem high
- **THEN** the bar does not stick and stands right below the last row of the list
