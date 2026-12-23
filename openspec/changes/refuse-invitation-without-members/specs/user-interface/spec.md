# Spec Delta

## MODIFIED Requirements

### Requirement: Empty list after filter or search
A list that a filter or a search leaves empty SHALL name the cause, the search term and that filters apply, and offer one button that resets both. The message SHALL keep the inset of the rest of the page. The view "Selected" of the step "Choice" of an invitation is an exception while nobody is selected. It SHALL show the text of the capability `invitations` without a button, because the list waits for a first tick and "All" stands right above it.

#### Scenario: Search finds nobody
- **WHEN** an organizer searches the overview for "xyz" and nobody matches
- **THEN** the list reads "Nobody matches the search “xyz”.", in German "Niemand passt auf die Suche „xyz“.", and offers "Reset search and filters", in German "Suche und Filter zurücksetzen"

#### Scenario: Reset
- **WHEN** the organizer chooses "Reset search and filters", in German "Suche und Filter zurücksetzen"
- **THEN** the search is empty, every filter is off and the list shows every row

#### Scenario: Nobody selected for an invitation
- **WHEN** an organizer without a tick switches the step "Choice" of an invitation to the view "Selected"
- **THEN** the place of the rows shows "Nobody is selected yet.", in German "Noch niemand ausgewählt.", without a button
