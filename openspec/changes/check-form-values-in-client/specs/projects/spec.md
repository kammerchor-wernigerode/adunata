# Spec Delta

## ADDED Requirements

### Requirement: Check of the form of a project in the client
The form of a project SHALL refuse, before it sends anything, an empty name, a name of more than 100 characters, a description of more than 2000 characters and a control character in either field. In the description a line break and a tab SHALL stay allowed. Each refusal SHALL show the message that "Errors in the form of a project" and "Error for a description that is too long" name for it.

#### Scenario: Empty name
- **WHEN** an organizer saves a new project with a name of three spaces
- **THEN** Adunata sends no request and the field "Name" shows "Fill in this field.", in German "Fülle dieses Feld aus."

#### Scenario: Description that is too long
- **WHEN** an organizer saves a project with a description of 2010 characters
- **THEN** Adunata sends no request and the field of the description shows "The description has 2010 characters. At most 2,000 are allowed.", in German "Die Beschreibung hat 2010 Zeichen. Erlaubt sind höchstens 2000."

#### Scenario: Count follows the description
- **WHEN** the field of the description shows the message for 2010 characters and the organizer deletes 5 characters
- **THEN** the field shows "The description has 2005 characters. At most 2,000 are allowed.", in German "Die Beschreibung hat 2005 Zeichen. Erlaubt sind höchstens 2000."

#### Scenario: Control character in the name
- **WHEN** an organizer saves a project whose name holds a tab between two words
- **THEN** Adunata sends no request and the field "Name" shows "This value is not valid.", in German "Dieser Wert ist ungültig."

#### Scenario: Description of several lines
- **WHEN** an organizer saves a project with a description of two lines
- **THEN** the form sends the request

## MODIFIED Requirements

### Requirement: Form of a project
From top it SHALL show the heading "Create project", in German "Projekt anlegen", or "Edit Weihnachtsoratorium" for the project Weihnachtsoratorium, in German "Weihnachtsoratorium bearbeiten", then a region with `role="alert"` that exists before any failure, then the field "Name", in German "Name", and the field "Description (optional)", in German "Beschreibung (freiwillig)", as a text area of six rows, neither with a hint, then "Save", in German "Speichern", and "Cancel", in German "Abbrechen".

#### Scenario: New project
- **WHEN** an organizer opens `/projects/new`
- **THEN** the page shows the heading "Create project", the fields "Name" and "Description (optional)", "Save" and "Cancel" and no section "Delete project"

### Requirement: Saving and cancelling in the form of a project
While a save runs every field and button SHALL be disabled. "Cancel" SHALL open the gathering list from a new project and the page of the project from an existing one.

#### Scenario: Cancel a new project
- **WHEN** an organizer presses "Cancel" in the form of a new project
- **THEN** the gathering list opens and no project was stored

#### Scenario: Cancel an existing project
- **WHEN** an organizer presses "Cancel" in the form of the project Weihnachtsoratorium
- **THEN** the page of the project Weihnachtsoratorium opens

#### Scenario: Locked while saving
- **WHEN** an organizer presses "Save" and the server has not answered yet
- **THEN** the fields "Name" and "Description (optional)" and the buttons "Save" and "Cancel" are disabled

### Requirement: Error for a description that is too long
A description that is too long SHALL show "The description has 2010 characters. At most 2,000 are allowed.", in German "Die Beschreibung hat 2010 Zeichen. Erlaubt sind höchstens 2000.", for 2010 characters.

#### Scenario: Description too long
- **WHEN** an organizer saves a project with a description of 2010 characters
- **THEN** the field "Description (optional)" has the focus and shows "The description has 2010 characters. At most 2,000 are allowed."
