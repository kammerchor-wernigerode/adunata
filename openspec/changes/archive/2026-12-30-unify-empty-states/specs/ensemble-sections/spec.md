# Spec Delta

## MODIFIED Requirements

### Requirement: List without sections
Without a section the list SHALL show, below the main heading, a section with the heading "No sections yet", in German "Noch keine Register", the sentence "Add entries for voice groups or instruments.", in German "Lege Einträge für Stimmgruppen oder Instrumente an.", and the action "Add section", in German "Register hinzufügen". The page action in the header of the page SHALL be hidden then.

#### Scenario: First visit
- **WHEN** an organizer opens the list and no section exists
- **THEN** the page shows "No sections yet", in German "Noch keine Register", with the one sentence "Add entries for voice groups or instruments.", in German "Lege Einträge für Stimmgruppen oder Instrumente an.", and one link "Add section", in German "Register hinzufügen", and no page action

### Requirement: Empty list "Members" after search and "Show"
When search and "Show" leave no row, the list SHALL name the search term and whether "Show" filters, as "Empty list after filter or search" of the user interface asks. It SHALL offer the button "Reset search and filters", in German "Suche und Filter zurücksetzen". The button SHALL empty the search, choose "All" and move the focus to the search field.

#### Scenario: Nothing matches
- **WHEN** an organizer chooses "No section" and searches for "Anna", whom no member without a section matches
- **THEN** the list says "No member matches the search “Anna” and the filter.", in German "Kein Mitglied passt auf die Suche „Anna“ und den Filter.", and offers "Reset search and filters"

#### Scenario: Search alone matches nobody
- **WHEN** an organizer searches for "xyz" while "All" is chosen
- **THEN** the list says "No member matches the search “xyz”.", in German "Kein Mitglied passt auf die Suche „xyz“."

#### Scenario: Filter alone matches nobody
- **WHEN** an organizer chooses "Selected" on the form of a new section before any tick
- **THEN** the list says "No member matches the filter.", in German "Kein Mitglied passt auf den Filter."

#### Scenario: Reset
- **WHEN** the organizer chooses "Reset search and filters"
- **THEN** the search is empty, "All" is chosen, every member has a row and the focus is on the search field
