# Spec Delta

## MODIFIED Requirements

### Requirement: Settings entry opens the sections
The header entry "Settings", in German "Einstellungen", SHALL open the page "Settings" at `/settings`, and its row "Sections", in German "Register", SHALL open the list of sections at `/settings/sections`. The form of a new section SHALL live at `/settings/sections/new` and the form of an existing one at `/settings/sections/<id>`.

#### Scenario: Open the settings
- **WHEN** an organizer chooses "Settings", in German "Einstellungen", in the header and then "Sections", in German "Register"
- **THEN** the page at `/settings` opens first and the list of sections opens at `/settings/sections`

### Requirement: Alert after saving a section
After an organizer saves a section, the list SHALL open with a success alert that names the section, such as "Alt was saved.", in German "Alt ist gespeichert.", and SHALL move the focus to it. The name SHALL travel in the state of the navigation, never in the address of the page. Opening the list any other way SHALL show no such alert.

#### Scenario: Save a new section
- **WHEN** an organizer saves the new section "Alt"
- **THEN** the list at `/settings/sections` shows "Alt was saved.", in German "Alt ist gespeichert.", with the focus on it and Alt as its last row

#### Scenario: Open from the header
- **WHEN** an organizer opens the page "Settings" through the header and there the row "Sections", in German "Register"
- **THEN** the page shows no alert about a saved or deleted section

## ADDED Requirements

### Requirement: Row of the sections on the settings page
The card "Lists of the ensemble", in German "Listen des Ensembles", SHALL have a row with the link "Sections", in German "Register", and the number of sections in the soft text colour. It SHALL read "4 sections", in German "4 Register", for one section "One section", in German "Ein Register", and without any "No sections yet", in German "Noch keine Register".

#### Scenario: One section
- **WHEN** one section exists and an organizer opens the page "Settings"
- **THEN** the row reads "Sections" and "One section"

#### Scenario: No section
- **WHEN** no section exists and an organizer opens the page "Settings"
- **THEN** the row reads "Sections" and "No sections yet" and still links to `/settings/sections`
