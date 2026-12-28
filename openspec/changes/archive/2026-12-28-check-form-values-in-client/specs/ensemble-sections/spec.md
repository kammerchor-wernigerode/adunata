# Spec Delta

## ADDED Requirements

### Requirement: Check of the name of a section in the client
The form of a section SHALL refuse, before it sends anything, an empty name, a name of more than 100 characters and a name with a control character. Each refusal SHALL show the message that the form shows when the server refuses the name for that reason.

#### Scenario: Empty name
- **WHEN** an organizer saves a new section without a name
- **THEN** Adunata sends no request and the field "Name" has `aria-invalid="true"` and the focus and shows "Fill in this field.", in German "Fülle dieses Feld aus."

#### Scenario: Name that is too long
- **WHEN** an organizer saves a section whose name has 101 characters
- **THEN** Adunata sends no request and the field "Name" shows the message for a name that is too long

#### Scenario: Control character in the name
- **WHEN** an organizer saves a section whose name holds a tab between two words
- **THEN** Adunata sends no request and the field "Name" shows "This value is not valid.", in German "Dieser Wert ist ungültig."
