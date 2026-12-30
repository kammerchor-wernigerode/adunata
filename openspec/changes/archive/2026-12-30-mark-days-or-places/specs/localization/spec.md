# Spec Delta

## MODIFIED Requirements

### Requirement: Places in German texts
In a German text a place SHALL stand alone or behind a colon, because no fixed word fits every place. Only the word "Probably", in German "Voraussichtlich", MAY stand directly before it, because it fits every place.

#### Scenario: Place behind a colon
- **WHEN** a gathering moves to "Harz" and Adunata sends the mail about the change to a German-speaking member
- **THEN** its preheader names the place as "New place: Harz.", in German "Neuer Ort: Harz."

#### Scenario: Cancellation mail
- **WHEN** an organizer cancels "Probenwochenende" at "Harz" from 12 to 14 March 2027 and a member's language is German
- **THEN** the head of the mail shows the place, and the sentence below the greeting, which names it only in English, reads "Probenwochenende in Harz, March 12–14, 2027, does not take place. There is nothing more for you to do.", in German "Probenwochenende, 12.–14. März 2027, findet nicht statt. Du musst nichts weiter tun."

#### Scenario: Marked place behind a colon
- **WHEN** a gathering moves to "Harz" with marked places and Adunata sends the mail about the change
- **THEN** its preheader reads "New place: probably Harz.", in German "Neuer Ort: voraussichtlich Harz."
