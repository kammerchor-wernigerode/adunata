## MODIFIED Requirements

### Requirement: Page "Settings"
The page at `/settings` SHALL use the whole frame and have the main heading "Settings", in German "Einstellungen". It SHALL show every setting that the API returns with its value and SHALL hold no field. The entry "Settings" of the header SHALL open it.

#### Scenario: Open the settings
- **WHEN** an organizer chooses "Settings" in the header
- **THEN** the page at `/settings` opens with the name of the ensemble as text and without a field

### Requirement: Form of a table
Each table with a changeable setting SHALL have a form in the narrow column at `/settings/ensemble`, `/settings/contact`, `/settings/legal`, `/settings/localization` or `/settings/retention`. Its main heading SHALL name the panel, such as "Edit Contact", in German "Kontakt bearbeiten". It SHALL hold a field for each changeable setting of the table and the time zone as text. A press on "Save", in German "Speichern", SHALL save only this table.

#### Scenario: Form of the retention periods
- **WHEN** an organizer presses "Edit" in the panel "Retention periods"
- **THEN** the form at `/settings/retention` opens with the heading "Edit Retention periods", in German "Löschfristen bearbeiten", and the fields of both periods

#### Scenario: Form does not load
- **WHEN** the request for the settings of a form fails
- **THEN** the page shows its heading and the alert for a failed load with "Try again" and no field
