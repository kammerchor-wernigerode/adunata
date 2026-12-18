## ADDED Requirements

### Requirement: Focus after a failed save of a response
After a save of the response form that ends with "Something went wrong. Try again.", in German "Etwas ist schiefgegangen. Versuch es noch einmal.", in its alert region, the focus SHALL lie on the save button the person pressed, "Save response", in German "Antwort speichern", or "Save decline", in German "Absage speichern", once it is enabled again. The focus SHALL never lie on the body of the page. A refusal with 422 for a field of the form SHALL still move the focus to the first refused field.

#### Scenario: Failed save
- **WHEN** a member chooses "No", in German "Nein", on the page of a personal link, presses "Save response" and the server answers `PUT /api/invitation/response` with status 500
- **THEN** the alert region shows "Something went wrong. Try again." and "Save response" is enabled and has the focus

#### Scenario: Failed save of a decline
- **WHEN** the deadline has passed, a member presses "I decline", in German "Ich sage ab", then "Save decline", and the server answers `PUT /api/invitation/response` with status 500
- **THEN** the alert region shows "Something went wrong. Try again." and "Save decline" is enabled and has the focus

#### Scenario: Failed save on a member's behalf
- **WHEN** an organizer chooses "No" in the form of the page of one invitation, presses "Save response" and the server answers `PUT /api/invitations/{id}/response` with status 500
- **THEN** the alert region shows "Something went wrong. Try again." and "Save response" is enabled and has the focus

#### Scenario: Refused field keeps the focus
- **WHEN** a member chooses "Yes", in German "Ja", fills in the form, presses "Save response" and the server refuses the save with 422 for the field of the free seats
- **THEN** the field "How many seats are free, not counting you?", in German "Wie viele Plätze sind frei, ohne dich?", has the focus

#### Scenario: Focus moved on during the save
- **WHEN** a member presses "Save response" on the card of one gathering on the page of a project, moves the focus into the comment of another card while the save runs, and the server answers with status 500
- **THEN** the first card shows "Something went wrong. Try again." and the focus stays in the comment of the other card
