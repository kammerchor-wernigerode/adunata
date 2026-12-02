## ADDED Requirements

### Requirement: Date block
A list of gatherings SHALL start each row with a date block that shows the abbreviated month above and the day or days large below it, in the language of the interface. A span within one month SHALL show "Mär" over "12.–14.". A span across two months SHALL show "Nov–Dez" over "29.–1.". A block that shows a span SHALL have an accessible name that says the span in words.

#### Scenario: One day
- **WHEN** a gathering lasts only 19 June
- **THEN** its block shows "Jun" over "19."

#### Scenario: Seven days
- **WHEN** a gathering runs from 5 to 11 July
- **THEN** its block shows "Jul" over "5.–11." and a screen reader reads "5. bis 11. Juli"

#### Scenario: Two months
- **WHEN** a gathering runs from 29 November to 1 December
- **THEN** its block shows "Nov–Dez" over "29.–1." and a screen reader reads "29. November bis 1. Dezember"

### Requirement: Paging of a list
A list that pages SHALL show below it a navigation named "Seiten" with "Zurück", the text "Seite N von M" and "Weiter", and SHALL hide it when there is only one page. "Zurück" SHALL be disabled on the first page and "Weiter" on the last. After a turn of the page the window SHALL scroll to the top and the focus SHALL move to the count of the list, which names the range, the total and an active filter.

#### Scenario: Last page
- **WHEN** an organizer is on page 4 of 4
- **THEN** "Weiter" is disabled and the navigation reads "Seite 4 von 4"

#### Scenario: Keyboard
- **WHEN** someone activates "Zurück" with the keyboard
- **THEN** the focus is on the count of the list and the window is at the top
