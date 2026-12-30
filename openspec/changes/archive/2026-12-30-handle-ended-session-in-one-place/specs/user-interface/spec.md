# Spec Delta

## ADDED Requirements

### Requirement: Answer from before a new sign-in
An answer with status 401 to a request that went out before the organizer signed in again in the same tab SHALL neither open the sign-in page nor clear state nor show a warning. An answer with status 401 to a request of the new session SHALL still open the sign-in page.

#### Scenario: Save that answers after a new sign-in
- **WHEN** an organizer signs out while a save still runs, signs in again in the same tab without a reload, and the server then answers the save with status 401
- **THEN** the list of gatherings stays open

## MODIFIED Requirements

### Requirement: Text of a failed action
When the request of an action fails, the control SHALL show the text of the first of these requirements that fits: "Reason of a refusal", "Something that no longer exists", "Refusal because of the address", "Error inside Adunata", "Request without a usable answer", "Refusal without a reason". After an answer with status 401 to an organizer, "Failure after the session ended" SHALL apply instead. The control SHALL keep the rest of its behaviour, such as its ticks.

#### Scenario: Refused save of the line-up at a gathering
- **WHEN** an organizer unticks a member on the line-up page of a gathering, presses "Save", in German "Speichern", and the server refuses it with the code `cancelled`
- **THEN** the bar shows "This gathering was cancelled in the meantime.", every tick stays and ticking a row hides the alert

### Requirement: Failure after the session ended
When the server answers a request of an organizer with status 401, the sign-in page SHALL open at once, after a load as after a write and also when the organizer has left the page that sent the request. It SHALL not wait for a check of the session and MAY open before a spinner has shown for its shortest time. The control SHALL show no text about it, also not after a new sign-in. "Open page before the press" limits this for a request that went out before the press. "Answer from before a new sign-in" limits it for a request of an earlier session.

#### Scenario: Button after the session ended
- **WHEN** an organizer presses "Take back", in German "Wieder aufnehmen", after the session ended
- **THEN** the sign-in page opens without waiting for a check of the session, and the section shows no alert before

#### Scenario: Form after the session ended
- **WHEN** an organizer saves a project, a member, a section, a gathering, the settings or the response of a member and the server answers with status 401
- **THEN** the sign-in page opens each time and the form shows no alert before

#### Scenario: Load after the session ended
- **WHEN** an organizer opens the list of members and the server answers `GET /api/members` with status 401
- **THEN** the sign-in page opens

#### Scenario: Settings read again after a refused save
- **WHEN** an organizer ticks two members for a gathering and enters a search, opens a settings form, the server refuses "Save" with status 422 and the code `locked` or `unconfirmed` and answers the following `GET /api/settings` with status 401
- **THEN** the sign-in page opens each time, and the session storage holds neither the ticked members nor the search

#### Scenario: Several requests after the session ended
- **WHEN** three requests of one page are answered with status 401 one after another
- **THEN** the sign-in page opens once, with one new entry in the history of the browser

#### Scenario: Other navigation while the sign-in page loads
- **WHEN** a save is answered with status 401 and the organizer opens the list of gatherings before the sign-in page shows
- **THEN** the sign-in page opens in the end, also when the server still answers `GET /api/gatherings` with status 200

#### Scenario: Invalid personal link
- **WHEN** a signed-in organizer opens a personal link that is not valid
- **THEN** the page for an invalid link shows and the sign-in page does not open
