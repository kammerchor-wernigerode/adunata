# Spec Delta

## ADDED Requirements

### Requirement: Check of a form before the request
Every form SHALL check each value in the client before it sends a request. When the client refuses a value, the form SHALL send no request, keep every value, show a message at the field, give the field `aria-invalid="true"` and move the focus to the first refused field. The client SHALL refuse a value for the same reason as the server and show the message that the form shows when the server refuses the field with that reason.

#### Scenario: Refused value
- **WHEN** an organizer saves a new project whose name has 101 characters
- **THEN** Adunata sends no request, the field "Name" has `aria-invalid="true"` and the focus, shows "This is too long.", in German "Das ist zu lang.", and still holds the 101 characters

#### Scenario: Several refused values
- **WHEN** an organizer saves a new member without a first name and without a last name
- **THEN** both fields show their message and the focus is on the field "First name", in German "Vorname"

#### Scenario: Value the server accepts
- **WHEN** an organizer saves a new project whose name has 100 characters
- **THEN** the form sends the request

### Requirement: Rule that only the server knows
A rule that needs stored data, such as a name that is taken, SHALL stay with the server. Its message SHALL appear at the same field and in the same place as a message of the client, and the form SHALL keep every value.

#### Scenario: Taken name
- **WHEN** an organizer saves a new project "weihnachtsoratorium" while a project "Weihnachtsoratorium" exists
- **THEN** the form sends the request, and the field "Name" then shows the message of the server below the field, where the message for a name that is too long stands

### Requirement: Moment of a field error
A form SHALL show the first error of a field when a person submits the form. Before the first submit it SHALL show no error while a person types and none when a person leaves a field, unless a requirement of a capability names an earlier moment for that field. A required field that is still empty SHALL show no error before the submit.

#### Scenario: Leaving an empty required field
- **WHEN** an organizer opens the form of a new project, moves the focus into the field "Name" and out of it again
- **THEN** the field shows no message and has no `aria-invalid`

#### Scenario: Typing a value that is too long
- **WHEN** an organizer types 101 characters into the field "Name" of a new project and has not pressed "Save", in German "Speichern"
- **THEN** the field shows no message

### Requirement: Field error after a correction
After a refused submit the message of a field SHALL stay while the client still refuses its value and SHALL go away, together with `aria-invalid`, as soon as the value is one the client accepts. The message of a rule that only the server knows SHALL go away as soon as the value of its field changes.

#### Scenario: Corrected value
- **WHEN** the field "Name" of a project shows "This is too long." for 101 characters and the organizer deletes one character
- **THEN** the message is gone and the field has no `aria-invalid`, before the organizer saves again

#### Scenario: Value that is still refused
- **WHEN** the field "Name" of a project shows "This is too long." for 105 characters and the organizer deletes one character
- **THEN** the field still shows "This is too long."

#### Scenario: Rule over two fields
- **WHEN** the number of the deadline for responses shows the message for a last day to answer in the past and the organizer moves the first day so far that the last day to answer is no longer in the past
- **THEN** the message at the number is gone and the field has no `aria-invalid`, before the organizer saves again

#### Scenario: New refusal after a submit
- **WHEN** a save of a project was refused and the organizer then types a 101st character into the field "Name"
- **THEN** the field shows "This is too long.", in German "Das ist zu lang."

#### Scenario: Changed value after a refusal of the server
- **WHEN** the field "Name" of a project shows the message for a taken name and the organizer adds a character
- **THEN** the message is gone

### Requirement: Field error outside of the general rule
In the settings and in the request for a sign-in link the message of a field SHALL go away with the next change of the field, also while its value is still refused. A field that appears after a refused submit SHALL show no error before the next submit. Each refused submit SHALL move the focus to the first refused field, also when the submit before was refused for the same field.

#### Scenario: Sign-in link
- **WHEN** the field of the mail address on the sign-in page shows the message for the incomplete address `ada` and the person types one more letter
- **THEN** the message is gone

#### Scenario: Question that appears after a refused save
- **WHEN** a save of a response was refused because the question about beds was open and the member then chooses "I need a bed", in German "Ich brauche ein Bett"
- **THEN** the field for the number of beds appears without a message and without `aria-invalid`

#### Scenario: Second refused submit
- **WHEN** a member presses "Save response", in German "Antwort speichern", twice while the question about beds is open
- **THEN** the focus moves to the question about beds each time

### Requirement: Required state of a field
Every field that a form refuses when it is empty SHALL carry `aria-required="true"` and SHALL NOT carry the attribute `required`. A button that opens a calendar SHALL carry neither, because the role of a button allows no `aria-required`. The day and the time of an arrival or a departure may stay empty only together, so each of the two SHALL carry `aria-required="true"` while the other holds a value. An empty required field SHALL NOT be exposed as invalid before the first submit.

#### Scenario: Required field
- **WHEN** an organizer opens the form of a new member
- **THEN** the fields "First name", "Last name" and the field of the mail address have `aria-required="true"`, no attribute `required` and no `aria-invalid`

#### Scenario: Optional field
- **WHEN** an organizer opens the form of a new project
- **THEN** the field of the description has no `aria-required`

### Requirement: Mark of an optional field
In a form that refuses at least one empty field, the label of every field that the form accepts empty SHALL end in "(optional)", in German "(freiwillig)". The label of a required field SHALL carry no mark. A checkbox, a group of choices with a preselected value, a list with an entry for no choice and a day or time that starts with a value SHALL carry no mark. A form whose fields may all stay empty, such as the settings, SHALL carry no mark.

#### Scenario: Optional field of a project
- **WHEN** an organizer opens the form of a new project
- **THEN** the label of the description reads "Description (optional)", in German "Beschreibung (freiwillig)", and the label of the name reads "Name"

#### Scenario: Optional fields of a gathering
- **WHEN** an organizer opens the form of a new gathering
- **THEN** the label of the description and the label of the deadline for responses end in "(optional)", in German "(freiwillig)", and the labels of the title, the places and the days do not

#### Scenario: List with an entry for no choice
- **WHEN** an organizer opens the form of a member
- **THEN** the label of the list of sections carries no "(optional)"

#### Scenario: Form without a required field
- **WHEN** an organizer opens the settings
- **THEN** no label carries "(optional)"

#### Scenario: Checkbox
- **WHEN** an organizer opens the form of a member
- **THEN** the label of the checkbox for an active member carries no "(optional)"

### Requirement: Length of a text
Client and server SHALL count the length of a text in characters, which are the code points of Unicode, after white space at both ends is dropped. A form SHALL send a text without the white space at its ends.

#### Scenario: Characters outside the Basic Multilingual Plane at the limit
- **WHEN** an organizer saves a project whose name is 100 times the character U+1D11E
- **THEN** the form sends the request and the server stores the name

#### Scenario: Characters outside the Basic Multilingual Plane above the limit
- **WHEN** an organizer saves a project whose name is 101 times the character U+1D11E
- **THEN** Adunata sends no request and the field "Name" shows "This is too long.", in German "Das ist zu lang."

#### Scenario: White space at the ends
- **WHEN** an organizer saves a project whose name has 100 characters between two spaces
- **THEN** the form sends the name without the spaces and the server stores it
