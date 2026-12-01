# Spec Delta

## ADDED Requirements

### Requirement: Tone of texts
A text that speaks to the reader SHALL do so directly and informally, in German with "du". A sentence SHALL state one thing. A statement about a count SHALL name what it counts, such as "needs a bed" instead of "needs one". A message SHALL say what happens or what the reader can do next. A label of a control or of a status is no message. No text SHALL use a term of the software where a word of the ensemble exists. A text SHALL use no exclamation mark and no emoji.

#### Scenario: Label and statement about a member
- **WHEN** the German interface shows the status "Vorläufig zugesagt" or states about a member "braucht ein Bett"
- **THEN** neither text needs "du", because neither speaks to the reader

#### Scenario: Count with its thing
- **WHEN** the German interface states that a member needs 1 bed and offers none
- **THEN** the text reads "braucht ein Bett"

#### Scenario: No exclamation mark
- **WHEN** the catalogs of both languages are checked
- **THEN** no text holds an exclamation mark

### Requirement: Names of actions
A button SHALL say what happens when someone uses it. An action SHALL keep its name through its flow, so the confirmation repeats the verb of the button. A message about a failure SHALL say what happened and what the reader can do, and SHALL not apologize.

#### Scenario: Revoking a link
- **WHEN** an organizer with a German interface presses "Link widerrufen" and the action succeeds
- **THEN** the confirmation holds the word "widerrufen"

#### Scenario: Saving a response
- **WHEN** a member with a German interface presses "Antwort speichern" and the save succeeds
- **THEN** the confirmation starts with "Antwort gespeichert"

### Requirement: Words for a status
A label that names a status of an invitation SHALL come from one of three series, each with its place. An answer that a member chooses, and a count of answers per gathering, SHALL read "Ja", "Vielleicht" and "Nein" in German. The status of one member and the heading of a group of members SHALL read "Zugesagt", "Vorläufig zugesagt", "Abgesagt" and "Offen". The tally and the filters of the overview SHALL read "Zusagen", "Vorläufig", "Absagen" and "Offen". No further series SHALL exist.

#### Scenario: Tally of the overview
- **WHEN** an organizer with a German interface opens the overview of a gathering with 5 accepted invitations
- **THEN** the tally reads "5 Zusagen" and the filter for them reads "Zusagen"

#### Scenario: Status of a member
- **WHEN** the overview shows a member who accepted tentatively
- **THEN** the row reads "Vorläufig zugesagt"

#### Scenario: Answer of a member
- **WHEN** a member with a German interface opens the response form
- **THEN** the three answers read "Ja", "Vielleicht" and "Nein"
