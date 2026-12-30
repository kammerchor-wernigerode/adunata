## MODIFIED Requirements

### Requirement: Bar of the form of a section
"Save" and "Cancel" SHALL stand in a bar at the lower edge of the form, set apart by an edge, which sticks to the bottom of the window while the list scrolls, as "Bar of the page "Set line-up"" of the projects describes. The bar SHALL hold the region with `role="alert"` of the form above the buttons.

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
