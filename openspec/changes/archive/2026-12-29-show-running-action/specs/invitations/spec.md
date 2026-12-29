# Spec Delta

## ADDED Requirements

### Requirement: Running preselection
While the members of a chosen preselection load, the button of "Apply a preselection", in German "Vorauswahl übernehmen", SHALL be locked, keep the focus, open no list and show the sign that "Sign of a running request" of `user-interface` describes. The rest of the step "Choice" SHALL stay usable. When the history moves to another entry, the button there SHALL not be locked, and it SHALL not be locked after a return either, because the answer then changes nothing.

#### Scenario: Slow line-up
- **WHEN** an organizer chooses the line-up of a project as preselection and the server holds the answer for more than 1 second
- **THEN** a spinner stands in place of the icon of the button, a press on the button opens no list, and ticking a member by hand still works

#### Scenario: Return while the preselection loads
- **WHEN** a chosen preselection still loads and the organizer jumps in the history to another entry with the step "Choice" and back
- **THEN** the button is not locked, and the answer changes no tick

#### Scenario: All active members
- **WHEN** an organizer chooses "All active members ({count})", in German "Alle aktiven Mitglieder ({count})"
- **THEN** the ticks appear at once and the button is not locked

### Requirement: Sign of a running send after a return
When an organizer returns to the step "Check" of an invitation whose send still runs, "Send {count} invitations", in German "{count} Einladungen senden", SHALL be locked and show the sign that "Sign of a running request" of `user-interface` describes, counted from the press.

#### Scenario: Return after more than a second
- **WHEN** an organizer presses "Send {count} invitations", jumps in the history to another invitation and returns more than 1 second after the press, before the server answers
- **THEN** the button shows the spinner at once and a press on it sends nothing
