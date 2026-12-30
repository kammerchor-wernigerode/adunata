# Spec Delta

## ADDED Requirements

### Requirement: Projects that fail to load for the preselection
When the list of projects fails to load, the choice of members to invite SHALL stay usable and SHALL show the name "Line-up of a project", in German "Mitwirkende eines Projekts", with "Adunata did not answer. Try again in a moment." and "Try again" above "Apply a preselection". "Try again" SHALL load only the list. Once it has loaded, the notice SHALL go and "Apply a preselection" SHALL have the focus.

#### Scenario: List of projects fails once
- **WHEN** an organizer opens the page to invite members to a gathering, the list of projects fails, the organizer presses "Try again" and the list loads
- **THEN** "Apply a preselection" has the focus and offers the group "Line-up of a project"
