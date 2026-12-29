# Spec Delta

## ADDED Requirements

### Requirement: Stored choice ends with the session
When the session of the organizer ends, by signing out or because it expired, the client SHALL remove the ticks, the search and the view that it stored for every step "Choice", from memory and from the session storage. This limits the requirement "Browser history of the invitation steps". An entry of the step "Choice" shown again after a new sign-in SHALL show the choice that the entry started with. Copies in the browser history are not part of this requirement. While the browser refuses to write to the session storage, the entry holds the latest choice in the browser history, so it MAY show that choice again after a new sign-in.

#### Scenario: Another organizer after signing out
- **WHEN** an organizer ticks two members for a gathering, enters a search and signs out, and another organizer signs in in the same tab without a reload and goes back in the history to the step "Choice"
- **THEN** the step "Choice" shows without a tick and without a search, and the session storage holds neither the ticked members nor the search

#### Scenario: Session expires in the step "Choice"
- **WHEN** an organizer ticks two members for a gathering and enters a search, a request then shows that the session has expired, and the organizer signs in again in the same tab without a reload and goes back in the history to the step "Choice"
- **THEN** the step "Choice" shows without a tick and without a search, and the session storage holds neither the ticked members nor the search

#### Scenario: Reload after the session expired
- **WHEN** an organizer ticks two members for a gathering, the session expires unnoticed and the organizer reloads the page
- **THEN** the sign-in page opens and the session storage holds neither the ticked members nor the search

#### Scenario: Refused save shows that the session expired
- **WHEN** an organizer ticks two members for a gathering, opens the form for a new member, the session expires and the server answers "Save", in German "Speichern", with status 401
- **THEN** the sign-in page opens and the session storage holds neither the ticked members nor the search

#### Scenario: Failed sign-out
- **WHEN** an organizer ticks two members for a gathering, presses "Sign out", in German "Abmelden", and the server answers with status 500
- **THEN** the step "Choice" still shows both ticks
