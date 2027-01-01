# Spec Delta

## MODIFIED Requirements

### Requirement: Status signs
Each status of an invitation SHALL have a round sign next to its word: a check mark on the primary colour for accepted, a question mark for tentative, a cross for declined and an empty circle for pending. The sign SHALL never stand without the word, and a screen reader SHALL read only the word. The answers that a response form offers SHALL follow "Signs of the answers in a response form" instead.

#### Scenario: Row of a list
- **WHEN** a list shows a member who accepted tentatively
- **THEN** the row shows the question mark in a circle and the word for the status

## ADDED Requirements

### Requirement: Signs of the answers in a response form
Each answer that a response form offers SHALL show its round sign with its word: a check mark for "Yes", a question mark for "Maybe" and a cross for "No" and for "I decline", in German "Ja", "Vielleicht", "Nein" and "Ich sage ab". The circle of an answer that is not chosen SHALL be outlined on the surface colour. The circle of the chosen answer SHALL be filled with the primary colour. A screen reader SHALL read only the word.

#### Scenario: Nothing chosen yet
- **WHEN** a member without a response opens the form
- **THEN** the circles of "Yes", "Maybe" and "No" have the same fill and the same edge

#### Scenario: Another answer than "Yes"
- **WHEN** a member chooses "No"
- **THEN** the circle of "No" is filled with the primary colour and the circles of "Yes" and "Maybe" are outlined

#### Scenario: Stored response
- **WHEN** a member who accepted opens the form to change the response
- **THEN** only the circle of "Yes" is filled with the primary colour

#### Scenario: Decline after the deadline
- **WHEN** the deadline has passed and a member presses "I decline"
- **THEN** its circle changes from outlined to filled with the primary colour
- **AND** a second press outlines it again
