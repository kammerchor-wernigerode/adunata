# Spec Delta

## ADDED Requirements

### Requirement: Check of the texts of a gathering in the client
The form of a gathering SHALL refuse, before it sends anything, a title of more than 200 characters, a place of more than 200 characters, more than 20 places, a description of more than 5000 characters and a control character in the title, a place or the description. In the description a line break and a tab SHALL stay allowed. Each refusal SHALL show the message that the form shows when the server refuses the field for that reason.

#### Scenario: Title that is too long
- **WHEN** an organizer saves a gathering whose title has 201 characters
- **THEN** Adunata sends no request and the field of the title has `aria-invalid="true"` and the focus and shows the message for a title that is too long

#### Scenario: Place that is too long
- **WHEN** an organizer saves a gathering with a place of 201 characters
- **THEN** Adunata sends no request and the field of the places shows "A place has at most 200 characters.", in German "Ein Ort hat höchstens 200 Zeichen."

#### Scenario: Too many places
- **WHEN** an organizer saves a gathering with 21 places
- **THEN** Adunata sends no request and the field of the places shows "A gathering has at most 20 places.", in German "Ein Treffen hat höchstens 20 Orte."

#### Scenario: Description that is too long
- **WHEN** an organizer saves a gathering with a description of 5001 characters
- **THEN** Adunata sends no request and the field of the description shows the message for a description that is too long

#### Scenario: Control character in the title
- **WHEN** an organizer saves a gathering whose title holds a tab between two words
- **THEN** Adunata sends no request and the field of the title shows the message that the form shows when the server refuses the title with the code `invalid`

#### Scenario: Limits that the server accepts
- **WHEN** an organizer saves a gathering with a title of 200 characters, 20 places of 200 characters each and a description of 5000 characters on two lines
- **THEN** the form sends the request

## MODIFIED Requirements

### Requirement: Texts of the deadline in the form
The deadline of the form SHALL carry the legend "Deadline for responses (optional)", in German "Frist für Antworten (freiwillig)", the question "How long before the first day does the deadline end?", in German "Wie lange vor dem ersten Tag endet die Frist?", and below the number the hint "Leave it empty for no deadline.", in German "Leer heißt keine Frist."

#### Scenario: Narrow screen
- **WHEN** the form is 390 px wide with the text enlarged to 200 %
- **THEN** the fields of the deadline wrap and the page does not scroll sideways
