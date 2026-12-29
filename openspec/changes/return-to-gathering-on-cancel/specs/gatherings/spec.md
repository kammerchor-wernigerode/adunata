# Spec Delta

## ADDED Requirements

### Requirement: Cancel in the form of a stored gathering
"Cancel", in German "Abbrechen", in the form that changes a stored gathering SHALL open the page of that gathering and store nothing. The target SHALL NOT depend on the page the organizer came from.

#### Scenario: Cancel returns to the gathering
- **WHEN** an organizer chooses "Edit gathering" on the page of the gathering with the id 1, changes the title and presses "Cancel"
- **THEN** the address `/gatherings/1` opens and the gathering keeps its stored title

#### Scenario: Cancel after opening the address of the form
- **WHEN** an organizer opens the address `/gatherings/1/edit` directly and presses "Cancel"
- **THEN** the address `/gatherings/1` opens
