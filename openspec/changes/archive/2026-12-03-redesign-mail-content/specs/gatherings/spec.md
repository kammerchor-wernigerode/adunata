## MODIFIED Requirements

### Requirement: Cancel gatherings
An organizer SHALL be able to cancel a gathering that has not ended. A cancelled gathering SHALL stay visible to organizers as cancelled. Adunata SHALL inform every invited member by mail. The subject of that mail SHALL name the title and the span of the gathering, separated by a comma, with the same prefix as the browser tab of a cancelled response page. The HTML part of the mail SHALL show the head of a mail about a gathering with the heading "Abgesagt: " and the title, a day strip with a dashed edge whose every weekday and every number is struck through on its own, then the greeting, the sentence that the gathering does not take place followed by "Du musst nichts weiter tun." and the sentence about the calendar file. The mail SHALL have no button. Its plain text part SHALL carry the same content. Its invitation links SHALL show that it is cancelled and accept no responses.

#### Scenario: Cancellation mail
- **WHEN** an organizer cancels a gathering
- **THEN** Adunata sends every invited member a mail in the member's language that names the cancelled gathering, and its subject reads `<prefix>: <title>, <span>` with the span in the member's language, for example `Abgesagt: Probenwochenende, 12.–14. März 2027` in German or `Cancelled: Probenwochenende, March 12–14, 2027` in English

#### Scenario: Content of the cancellation mail
- **WHEN** an organizer cancels the gathering "Probenwochenende" at Kloster Drübeck from 12 to 14 March 2027 and a member's language is German
- **THEN** the HTML part shows "Kloster Drübeck, März 2027" in italics, the heading "Abgesagt: Probenwochenende", a day strip with a dashed edge in which "Fr", "12.", "Sa", "13.", "So" and "14." are each struck through on their own, and "Freitag, 12. bis Sonntag, 14. März 2027", and both parts read "Probenwochenende in Kloster Drübeck, 12.–14. März 2027, findet nicht statt. Du musst nichts weiter tun."

#### Scenario: No button in the cancellation
- **WHEN** Adunata queues a cancellation mail
- **THEN** the HTML part holds no link to an invitation and no button

#### Scenario: Cancelled gathering takes no invitations
- **WHEN** an organizer tries to invite members to a cancelled gathering
- **THEN** Adunata refuses and explains that the gathering is cancelled

#### Scenario: Member opens a cancelled gathering
- **WHEN** a member opens the invitation link of a cancelled gathering
- **THEN** Adunata shows that the gathering is cancelled and offers no form
