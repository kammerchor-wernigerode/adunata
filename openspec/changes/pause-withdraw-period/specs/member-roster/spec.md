## MODIFIED Requirements

### Requirement: Withdraw period of a deletion
The form of the member SHALL send the deletion only after ten seconds in which the organizer can withdraw it. During those seconds the button "Delete member", in German "Mitglied löschen", SHALL read "Withdraw deletion", in German "Löschen widerrufen", with a number of seconds left that is hidden from screen readers and a bar in the primary colour that runs down. Next to it the button that stops the time SHALL stand, as "Withdraw instead of confirm" of the user interface describes.

#### Scenario: Withdraw
- **WHEN** the organizer presses "Withdraw deletion", in German "Löschen widerrufen", within the ten seconds
- **THEN** no request to delete goes out, the button reads "Delete member", in German "Mitglied löschen", again and the status says "Anna Bergmann stays.", in German "Anna Bergmann bleibt."

#### Scenario: Period ends
- **WHEN** ten seconds pass without a second press
- **THEN** the form sends the deletion and on success opens the member list with the alert "Anna Bergmann was deleted.", in German "Anna Bergmann ist gelöscht."

#### Scenario: Leave the page
- **WHEN** the organizer leaves the form within the ten seconds
- **THEN** no request to delete goes out and the member stays

#### Scenario: Refused deletion
- **WHEN** the server refuses the deletion after the ten seconds
- **THEN** the button reads "Delete member", in German "Mitglied löschen", again and the form shows an error alert with the reason

#### Scenario: Stop the time
- **WHEN** the organizer presses "Pause the time", in German "Zeit anhalten", during the ten seconds
- **THEN** no request to delete goes out until the organizer presses "Let the time run", in German "Zeit weiterlaufen lassen", and the rest of the seconds pass
