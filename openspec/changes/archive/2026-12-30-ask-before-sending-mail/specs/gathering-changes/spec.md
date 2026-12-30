# Spec Delta

## MODIFIED Requirements

### Requirement: Text of the dialog
The dialog SHALL say when the mail leaves and how many members get it, and SHALL promise no delivery: "The mail goes to 3 members in 5 minutes.", in German "Die Mail wird in 5 Minuten an 3 Mitglieder verschickt.". For one member it SHALL read "The mail goes to one member in 5 minutes.", in German "Die Mail wird in 5 Minuten an ein Mitglied verschickt.". The text SHALL end with "Whoever gets a new link with the mail can no longer use the old one then.", in German "Wer mit der Mail einen neuen Link bekommt, kann den alten dann nicht mehr nutzen.".

#### Scenario: Three members
- **WHEN** the dialog opens for a save with `count` 3
- **THEN** its text reads "The mail goes to 3 members in 5 minutes. Whoever gets a new link with the mail can no longer use the old one then."

#### Scenario: One member
- **WHEN** the dialog opens for a save with `count` 1
- **THEN** its text reads "The mail goes to one member in 5 minutes. Whoever gets a new link with the mail can no longer use the old one then."
