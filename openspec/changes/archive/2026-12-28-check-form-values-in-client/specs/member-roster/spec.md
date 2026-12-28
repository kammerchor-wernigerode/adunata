# Spec Delta

## ADDED Requirements

### Requirement: Check of the names of a member in the client
The form of a member SHALL refuse, before it sends anything, an empty first or last name and a first or last name of more than 100 characters or with a control character. Each refusal SHALL show the message that the form shows when the server refuses the field for that reason.

#### Scenario: Empty last name
- **WHEN** an organizer saves a new member with a first name and a mail address and no last name
- **THEN** Adunata sends no request and the field "Last name", in German "Nachname", has `aria-invalid="true"` and the focus and shows "Fill in this field.", in German "Fülle dieses Feld aus."

#### Scenario: First name that is too long
- **WHEN** an organizer saves a member whose first name has 101 characters
- **THEN** Adunata sends no request and the field "First name", in German "Vorname", shows "This is too long.", in German "Das ist zu lang."

#### Scenario: Control character in a name
- **WHEN** an organizer saves a member whose first name holds the character U+0007
- **THEN** Adunata sends no request and the field "First name" shows "This value is not valid.", in German "Dieser Wert ist ungültig."

### Requirement: Check of the mail address of a member in the client
The form of a member SHALL refuse, before it sends anything, an empty mail address, a mail address of more than 254 characters and a mail address that has no at sign with text on both sides. Each refusal SHALL show the message that the form shows when the server refuses the address for that reason. Every other rule of a mail address SHALL stay as the other requirements of this capability state it.

#### Scenario: Address without an at sign
- **WHEN** an organizer saves a member with the mail address `clara.example.org`
- **THEN** Adunata sends no request and the field shows "This mail address is incomplete. Enter an address such as name@example.org.", in German "Diese Mailadresse ist unvollständig. Gib eine Adresse wie name@example.org ein."

#### Scenario: Address that only the server can judge
- **WHEN** an organizer saves a member with a mail address that has an at sign with text on both sides and that the server refuses with the code `invalid`
- **THEN** the form has sent the request and the field shows "This mail address is incomplete. Enter an address such as name@example.org."
