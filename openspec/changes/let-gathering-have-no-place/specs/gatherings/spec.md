# Spec Delta

## ADDED Requirements

### Requirement: Place that follows
Where a page of a member or a mail names the places of a gathering in its place line, a gathering without a place SHALL show "Place to follow", in German "Ort folgt", in their stead, followed by month and year as with a place. This SHALL hold for the response page, the cards behind a link to a project and every mail about a gathering, also for a cancelled gathering.

#### Scenario: Response page without a place
- **WHEN** a member opens the personal link of a gathering without a place in March 2027
- **THEN** the italic line above the title reads "Place to follow, March 2027", in German "Ort folgt, März 2027"

#### Scenario: Place added later
- **WHEN** an organizer adds the place "Köln" to this gathering through its form and the member opens the link again
- **THEN** the line reads "Köln, March 2027", in German "Köln, März 2027"

### Requirement: Cancellation mail without a place
The sentence of the cancellation mail SHALL name title and span and no place when the gathering has none. The place line of the mail SHALL read as "Place that follows" says.

#### Scenario: Cancelled before the place was known
- **WHEN** an organizer cancels "Probenwochenende" without a place and without times from 12 to 14 March 2027
- **THEN** both parts read "Probenwochenende, March 12–14, 2027, does not take place. There is nothing more for you to do.", in German "Probenwochenende, 12.–14. März 2027, findet nicht statt. Du musst nichts weiter tun."
- **AND** both parts show the place line "Place to follow, March 2027", in German "Ort folgt, März 2027"

### Requirement: Stored gatherings without a place
The database SHALL accept a gathering with an empty list of places. An upgrade SHALL leave the places of every stored gathering unchanged.

#### Scenario: Upgrade
- **WHEN** an instance with a gathering at "Köln" and "Düsseldorf" is upgraded
- **THEN** the gathering still has these two places in this order, and an organizer can remove both and save

## MODIFIED Requirements

### Requirement: Gathering data
A gathering SHALL have a title, an ordered list of places that may be empty, a first day and a last day. The description SHALL be optional. A gathering SHALL lie in no project, in one or in several. The last day SHALL NOT be before the first day. A first day equal to the last day SHALL be valid.

#### Scenario: Create a gathering
- **WHEN** an organizer creates a gathering with title, the places "Köln" and "Düsseldorf", first day and last day
- **THEN** Adunata stores the gathering with the places in this order and lists it among upcoming gatherings

#### Scenario: Gathering in two projects
- **WHEN** an organizer creates a gathering with the projects Weihnachtsoratorium and Passion ticked
- **THEN** Adunata stores the gathering in both projects and reads both with the gathering

#### Scenario: Last day before first day
- **WHEN** an organizer enters a last day that lies before the first day
- **THEN** Adunata rejects the gathering and marks the last day as invalid

#### Scenario: One-day gathering
- **WHEN** an organizer creates a gathering whose first day is today and whose last day equals the first day
- **THEN** Adunata stores the gathering

#### Scenario: Create a gathering without a place
- **WHEN** an organizer creates a gathering with title, first day and last day and leaves the places empty
- **THEN** Adunata stores the gathering without a place and lists it among upcoming gatherings

### Requirement: Rows of the gathering list
Each row SHALL show a date block, the title as a link, the location if the gathering has a place and the state of the responses: for a gathering with invitations that is not cancelled, a tally bar and the counts accepted, tentative, declined and pending as text, and for an upcoming one the note about the deadline.

#### Scenario: Row with responses
- **WHEN** an upcoming gathering has 18 accepted, 3 tentative, 6 declined and 4 pending invitations and its last day to answer is 25 February 2027
- **THEN** its row shows a date block, the title as a link, the location, a tally bar, "18 yes, 3 maybe, 6 no, 4 pending", in German "18 Ja, 3 vielleicht, 6 Nein, 4 offen", and "Answers until 02/25/2027", in German "Antworten bis 25.02.2027"

#### Scenario: Deadline passed
- **WHEN** the last day to answer of an upcoming gathering with invitations has passed
- **THEN** its row reads "The deadline has passed.", in German "Die Frist ist abgelaufen.", below the counts

#### Scenario: No deadline or past gathering
- **WHEN** an upcoming gathering with invitations has no deadline, or a gathering with invitations is past
- **THEN** its row shows the counts and no note about the deadline

#### Scenario: No invitations
- **WHEN** a gathering that is not cancelled has no invitations
- **THEN** its row reads "Nobody invited yet.", in German "Noch niemand eingeladen.", and shows no tally bar

#### Scenario: Row without a place
- **WHEN** the list by date holds a gathering without a place that lies in a project
- **THEN** its row shows no line for the location, neither empty nor with a text in its stead, and the line that names the project stands directly below the title, or below the times of a gathering with times

### Requirement: Validation of the places
Adunata SHALL accept an empty list. It SHALL refuse a list with the error at the field `places` and the code `required` when a place is empty after trimming, `tooLong` when a place has more than 200 characters after trimming, `comma` when a place holds a comma, `duplicate` when two places are equal without regard to case and `tooMany` when the list holds more than 20 places. The rule on commas SHALL live in the validation of the server, not in the database.

#### Scenario: Empty list
- **WHEN** an organizer stores a gathering with `places` `[]`
- **THEN** Adunata stores it and the API returns `places` as `[]`

#### Scenario: Empty entry
- **WHEN** an organizer stores a gathering with `places` `["Köln", "  "]`
- **THEN** Adunata refuses it with status 422 and the code `required` at the field `places`

#### Scenario: Limits in the OpenAPI document
- **WHEN** someone reads `places` of `GatheringInput` in the OpenAPI document
- **THEN** it names at most 20 entries and no lower limit of entries, and each entry keeps its limits

#### Scenario: Place with a comma
- **WHEN** an organizer stores a gathering with the place "Köln, Dom"
- **THEN** Adunata refuses it with the code `comma` at the field `places`

#### Scenario: Place too long
- **WHEN** an organizer stores a place of 201 characters
- **THEN** Adunata refuses it with the code `tooLong` at the field `places`

#### Scenario: Same place twice
- **WHEN** an organizer stores the places "Köln" and "köln"
- **THEN** Adunata refuses it with the code `duplicate` at the field `places`

#### Scenario: Too many places
- **WHEN** an organizer stores 21 places
- **THEN** Adunata refuses it with the code `tooMany` at the field `places`, and 20 places are stored

### Requirement: Field of the places
The form of a gathering SHALL show the places in one field labelled "Places (optional)", in German "Orte (freiwillig)", with one entry per place followed by a text input, and the hint "Separate several places with a comma or Enter.", in German "Mehrere Orte trennst du mit Komma oder Enter.", below it. The field SHALL offer no selection and no suggestions.

#### Scenario: Two places
- **WHEN** an organizer opens the form of a gathering at "Köln" and "Düsseldorf" in German
- **THEN** the field "Places (optional)", in German "Orte (freiwillig)", shows the entries "Köln" and "Düsseldorf" in this order, an empty input and the hint below

### Requirement: Errors of the field of the places
The field of the places SHALL show a refusal of the server as the other fields of the form do, with an edge in the error colour and the message below. A refused save with an error at `places` SHALL move the focus to the input of the places. An empty field SHALL be no error. The code `required`, which the server gives for an empty entry, SHALL read "Fill in this field.", in German "Fülle dieses Feld aus."

#### Scenario: Save without a place
- **WHEN** an organizer saves a gathering with an empty field of the places
- **THEN** the form sends `places` as `[]`, Adunata stores the gathering and the field shows no error

#### Scenario: Refusal of the server
- **WHEN** the server refuses a save with the code `duplicate` at `places`
- **THEN** the field shows "Each place may appear only once.", in German "Jeder Ort darf nur einmal vorkommen.", with the error edge and the focus is on the input of the places

### Requirement: Values of a gathering checked on saving
On saving, the form SHALL refuse a missing title, first or last day with "Fill in this field.", a changed first day before today with "The first day cannot lie in the past." and a last day before the first day with "The last day cannot lie before the first day." It SHALL then send nothing and move the focus to the first refused field.

#### Scenario: Empty days
- **WHEN** an organizer fills in the title of a new gathering, leaves both days empty and presses "Save", on a phone or on a computer
- **THEN** both days show "Fill in this field." and nothing is sent

#### Scenario: First day in the past
- **WHEN** an organizer chooses yesterday as the first day in a native day field whose picker offers that day and presses "Save"
- **THEN** the first day shows "The first day cannot lie in the past." and nothing is sent

#### Scenario: Running gathering
- **WHEN** an organizer changes the title of a running gathering whose stored first day lies before today and presses "Save"
- **THEN** the form saves the gathering

#### Scenario: Places removed again
- **WHEN** an organizer removes every place of a stored gathering and presses "Save"
- **THEN** the form saves the gathering without a place

### Requirement: Where places are joined
Pages and mails SHALL give the same text for the same list of at least one place and the same language. The gathering list, the overview of a gathering, the response page and the place line and cancellation sentence of the mails are such places. Text of a place SHALL stay escaped in the HTML of mails. What stands in their stead for a gathering without a place follows "Place that follows", "Cancellation mail without a place" and "Rows of the gathering list", and "Head of the overview" of `responses`.

#### Scenario: Response page
- **WHEN** a member whose language is German opens the personal link of a gathering at "Köln" and "Düsseldorf" in March 2027
- **THEN** the italic line reads "Köln and Düsseldorf, March 2027", in German "Köln und Düsseldorf, März 2027"

#### Scenario: Cancellation mail
- **WHEN** an organizer cancels "Probenwochenende" at "Köln" and "Düsseldorf" from 12 to 14 March 2027 and a member's language is German
- **THEN** both parts read "Probenwochenende in Köln and Düsseldorf, March 12–14, 2027, does not take place. There is nothing more for you to do.", in German "Probenwochenende in Köln und Düsseldorf, 12.–14. März 2027, findet nicht statt. Du musst nichts weiter tun."
