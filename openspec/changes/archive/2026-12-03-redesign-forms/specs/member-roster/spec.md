## MODIFIED Requirements

### Requirement: Delete members
An organizer SHALL be able to delete a member. Adunata SHALL then delete the member together with all of the member's invitations, responses, sessions, sign-in links and mail in the outbox. The form of the member SHALL send the deletion only after ten seconds in which the organizer can withdraw it. During those seconds the button "Mitglied löschen" SHALL read "Löschen widerrufen" with a number of seconds left that is hidden from screen readers and a bar in the primary colour that runs down. Below the button a warning alert with `role="status"` SHALL say that the member will be deleted shortly, that pressing the button again withdraws it and that the member list loads afterwards. It SHALL name no number of seconds and SHALL not be announced every second. In forced colours the bar SHALL disappear. While the operating system asks for reduced motion, the bar SHALL not move and the number SHALL still count.

#### Scenario: Delete a member
- **WHEN** an organizer deletes a member
- **THEN** the member, the member's invitations, responses, sessions and queued mail are gone and the member's invitation links no longer work

#### Scenario: Period to withdraw
- **WHEN** an organizer presses "Mitglied löschen" on the form of Anna Bergmann
- **THEN** no request to delete goes out, the button has the accessible name "Löschen widerrufen" and a warning alert says "Anna Bergmann wird gleich gelöscht. Drücke den Knopf noch einmal, um das zu widerrufen. Danach geht es zur Mitgliederliste."

#### Scenario: Withdraw
- **WHEN** the organizer presses "Löschen widerrufen" within the ten seconds
- **THEN** no request to delete goes out, the button reads "Mitglied löschen" again and the status says "Anna Bergmann bleibt."

#### Scenario: Period ends
- **WHEN** ten seconds pass without a second press
- **THEN** the form sends the deletion and on success opens the member list with the alert "Anna Bergmann ist gelöscht."

#### Scenario: Leave the page
- **WHEN** the organizer leaves the form within the ten seconds
- **THEN** no request to delete goes out and the member stays

#### Scenario: Refused deletion
- **WHEN** the server refuses the deletion after the ten seconds
- **THEN** the button reads "Mitglied löschen" again and the form shows an error alert with the reason

## ADDED Requirements

### Requirement: Hint of the active flag
The form of a member SHALL describe the checkbox "Aktiv" with the hint "Nur aktive Mitglieder bekommen Einladungen.". Active and organizer SHALL appear only when an organizer edits a member.

#### Scenario: Edit a member
- **WHEN** an organizer edits a member
- **THEN** the checkbox "Aktiv" is described by "Nur aktive Mitglieder bekommen Einladungen."

### Requirement: Message for an incomplete mail address
When the server refuses a mail address as invalid, the form SHALL say "Diese Mailadresse ist unvollständig. Gib eine Adresse wie name@example.org ein." at the field.

#### Scenario: Incomplete address
- **WHEN** an organizer saves a member and the server refuses the mail address with the code `invalid`
- **THEN** the field shows "Diese Mailadresse ist unvollständig. Gib eine Adresse wie name@example.org ein."
