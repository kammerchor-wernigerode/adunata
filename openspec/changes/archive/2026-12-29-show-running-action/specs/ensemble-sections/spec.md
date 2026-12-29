# Spec Delta

## ADDED Requirements

### Requirement: Lock while a section moves
While a move runs, every arrow of the list SHALL be locked and a press on any of them SHALL send nothing. The pressed arrow SHALL keep its colour and the focus. Every other arrow SHALL be disabled and stand at an opacity of 40 percent.

#### Scenario: Second arrow during a move
- **WHEN** an organizer presses "Move Alto down", in German "Alto nach unten", and then "Move Tenor up", in German "Tenor nach oben", before the server answers
- **THEN** exactly one request to move goes out, "Move Alto down" has `aria-disabled="true"` and the focus, and every other arrow is disabled at an opacity of 40 percent

#### Scenario: Move fails
- **WHEN** the server answers the move with status 500
- **THEN** the arrows are enabled as before the press and "Move Alto down" has the focus

### Requirement: Sign of a moving section
From 1 second on a spinner SHALL take the place of the pressed arrow. Under reduced motion the arrow SHALL stay and "Saving …", in German "Speichert …", SHALL stand in place of the number of members in the same row. The size of the row SHALL not change.

#### Scenario: Spinner
- **WHEN** a move of Alto has run for more than 1 second
- **THEN** a spinner stands in place of the pressed arrow, and its button keeps the name "Move Alto down"

#### Scenario: Reduced motion
- **WHEN** the operating system asks for reduced motion and a move of Alto has run for more than 1 second
- **THEN** the row of Alto reads "Saving …" in place of its number of members, the pressed arrow is still visible, and the number returns once the move has ended
