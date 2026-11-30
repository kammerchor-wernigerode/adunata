# Spec Delta

## ADDED Requirements

### Requirement: Tone of texts
Texts SHALL address the reader directly and informally, in German with "du". A sentence SHALL state one thing. A statement about a count SHALL name what it counts, such as "needs a bed" instead of "needs one". A text SHALL say what happens or what the reader can do next and SHALL use no term of the software where a word of the ensemble exists. A text SHALL use no exclamation mark and no emoji.

#### Scenario: Count with its thing
- **WHEN** the German interface states that a member needs 1 bed and offers none
- **THEN** the text reads "braucht ein Bett"

#### Scenario: No exclamation mark
- **WHEN** the catalogs of both languages are checked
- **THEN** no text holds an exclamation mark

### Requirement: Names of actions
A button SHALL say what happens when someone uses it. An action SHALL keep its name through its flow, so the confirmation repeats the verb of the button. A message about a failure SHALL say what happened and what the reader can do, and SHALL not apologize.

#### Scenario: Saving a response
- **WHEN** a member with a German interface presses "Antwort speichern" and the save succeeds
- **THEN** the confirmation starts with "Antwort gespeichert"

### Requirement: Words for a status
The catalogs SHALL hold two series of words for the status of an invitation. The answers that a member chooses SHALL read "Ja", "Vielleicht" and "Nein" in German and "Yes", "Maybe" and "No" in English. Every other place that names a status, including headings of groups, tallies and filters, SHALL use "Zugesagt", "Vorläufig zugesagt", "Abgesagt" and "Offen" in German and "Accepted", "Tentative", "Declined" and "Pending" in English. No third series SHALL exist.

#### Scenario: Tally of the overview
- **WHEN** an organizer with a German interface opens the overview of a gathering with 5 accepted invitations
- **THEN** the tally reads "5 Zugesagt" and the filter for them reads "Zugesagt"

#### Scenario: Answer of a member
- **WHEN** a member with a German interface opens the response form
- **THEN** the three answers read "Ja", "Vielleicht" and "Nein"
