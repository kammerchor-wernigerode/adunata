# Spec Delta

## MODIFIED Requirements

### Requirement: Stored choice ends with the session
When the session of the organizer ends, by signing out or because it expired, the client SHALL remove the ticks, the search and the view that it stored for every step "Choice", from memory and from the session storage. It SHALL do so in the tab of the sign-out and in every other tab once a request there shows that the session has ended. This limits the requirement "Browser history of the invitation steps". Copies in the browser history are not part of this requirement.

#### Scenario: Reload after the session expired
- **WHEN** an organizer ticks two members for a gathering, the session expires unnoticed and the organizer reloads the page
- **THEN** the sign-in page opens and the session storage holds neither the ticked members nor the search

#### Scenario: Refused save shows that the session expired
- **WHEN** an organizer ticks two members for a gathering, opens the form for a new member, the session expires and the server answers "Save", in German "Speichern", with status 401
- **THEN** the sign-in page opens and the session storage holds neither the ticked members nor the search

#### Scenario: Refused save while the session cannot be checked
- **WHEN** an organizer ticks two members for a gathering, opens the form for a new member, and the server answers "Save", in German "Speichern", with status 401 and every check of the session with status 500
- **THEN** the sign-in page opens and the session storage holds neither the ticked members nor the search

#### Scenario: Organizer left the form before the refused save
- **WHEN** an organizer ticks two members for a gathering, saves a change of a gathering, opens another page before the answer, and the server then answers the save with status 401
- **THEN** the sign-in page opens and the session storage holds neither the ticked members nor the search

#### Scenario: Preselection shows that the session expired
- **WHEN** an organizer ticks two members for a gathering, the session expires and the server answers the request of a preselection with status 401
- **THEN** the sign-in page opens and the session storage does not hold the ticked members

#### Scenario: Failed sign-out
- **WHEN** an organizer ticks two members for a gathering, presses "Sign out", in German "Abmelden", and the server answers with status 500
- **THEN** the step "Choice" still shows both ticks
