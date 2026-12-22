## ADDED Requirements

### Requirement: Log entry for each action on members and sections
For each action of an organizer that lists, adds, changes, deletes or moves a member or a section, Adunata SHALL write one log entry that names the action and the status of its answer. The entry SHALL contain no personal data. A step that another part of Adunata runs inside the action SHALL write no entry of its own.

#### Scenario: Action that succeeds
- **WHEN** an organizer moves a section
- **THEN** the log holds one entry with the name of the action and the status 200

#### Scenario: Action that changes other data
- **WHEN** an organizer deactivates a member who holds the organizer role
- **THEN** the log holds one entry for the change of the member and none for the role that goes with it

### Requirement: Identifier for a technical error on members and sections
When an action of an organizer on a member or a section fails for a technical reason, Adunata SHALL store nothing of the action, SHALL answer with status 500 and a body that holds only a unique identifier, and SHALL write one log entry with that identifier and the name of the action. The entry SHALL hold neither the message of the database nor personal data.

#### Scenario: Database fails in the middle of an action
- **WHEN** an organizer adds a section with a member and the database refuses the change of that member
- **THEN** no section is stored, the answer has status 500 and holds only an identifier, and the log holds one entry with the same identifier and without the name of the member
