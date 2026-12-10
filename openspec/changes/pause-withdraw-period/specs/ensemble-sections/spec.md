## MODIFIED Requirements

### Requirement: Delete a section
Below the form of an existing section the button "Delete section", in German "Register löschen", SHALL delete the section after a withdraw period of ten seconds, as "Withdraw period of a deletion" of the member roster describes for a member. During the period the button SHALL read "Withdraw deletion", in German "Löschen widerrufen", and the button that stops the time SHALL stand next to it, as "Withdraw instead of confirm" of the user interface describes. Withdrawing SHALL report "Alt stays.", in German "Alt bleibt."

#### Scenario: Withdraw
- **WHEN** an organizer presses "Delete section", in German "Register löschen", on the form of Alt and presses "Withdraw deletion", in German "Löschen widerrufen", within ten seconds
- **THEN** no request to delete goes out, the button reads "Delete section", in German "Register löschen", again and the status says "Alt stays.", in German "Alt bleibt."

#### Scenario: Leave the page
- **WHEN** the organizer leaves the form within the ten seconds
- **THEN** no request to delete goes out and the section stays

#### Scenario: Stop the time
- **WHEN** an organizer presses "Delete section" on the form of Alt, presses "Pause the time", in German "Zeit anhalten", after three seconds and 60 seconds pass
- **THEN** no request to delete goes out, and after "Let the time run", in German "Zeit weiterlaufen lassen", the request goes out 7 seconds later
