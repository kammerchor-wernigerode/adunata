## MODIFIED Requirements

### Requirement: Calendar file with invitation and reminder
The invitation mail, a resent invitation mail and the reminder mail SHALL carry the calendar file of the gathering as the attachment `gathering.ics`. The file SHALL be the one the response page offers, built the same way, and SHALL show the gathering as it is in the transaction that queues the mail.

#### Scenario: Invitation carries the file
- **WHEN** an organizer invites a member to a gathering that was changed twice
- **THEN** the queued mail carries a calendar file that equals the file the response page would serve for that gathering at that moment, with `SEQUENCE:2`, `STATUS:CONFIRMED` and no `METHOD`, `ORGANIZER` or `ATTENDEE`

#### Scenario: Reminder to a pending member
- **WHEN** an organizer reminds a member who has not answered
- **THEN** the reminder mail carries the calendar file of the gathering, although the response page offers that member no file

#### Scenario: Sentence next to the link
- **WHEN** Adunata queues an invitation mail for a member whose language is German to a gathering that has not begun
- **THEN** the plain text part and the HTML part each hold, after the description, "The attached file adds the gathering to your calendar. That does not answer the invitation yet.", in German "Die angehängte Datei trägt das Treffen in deinen Kalender ein. Damit hast du noch nicht geantwortet."

#### Scenario: Sentence once the gathering has begun
- **WHEN** Adunata queues an invitation mail, first or resent, for a member whose language is German to a gathering that has begun
- **THEN** the plain text part and the HTML part each hold, after the description, "The attached file adds the gathering to your calendar.", in German "Die angehängte Datei trägt das Treffen in deinen Kalender ein.", and no part holds "That does not answer the invitation yet.", in German "Damit hast du noch nicht geantwortet."

#### Scenario: Resent invitation
- **WHEN** an organizer resends an invitation
- **THEN** the new mail carries the calendar file of the gathering as it is at that moment

### Requirement: Sentence about the calendar file in the mail
After the description of the gathering, or after the separator when it has none, both the plain text part and the HTML part of these mails SHALL say in the member's language that the attached file adds the gathering to a calendar and that this does not answer the invitation yet. An invitation mail composed once the gathering has begun SHALL say only that the attached file adds the gathering to a calendar, because its link takes no response. The sentence SHALL stand in muted text in the HTML part.

#### Scenario: Sentence after the link in both parts
- **WHEN** Adunata queues one of these mails for a member whose language is English to a gathering that has not begun
- **THEN** the plain text part and the HTML part each hold, after the description, "The attached file adds the gathering to your calendar. That does not answer the invitation yet."

#### Scenario: Begun gathering in both parts
- **WHEN** Adunata queues an invitation mail for a member whose language is English to a gathering that has begun
- **THEN** the plain text part and the HTML part each hold, after the description, "The attached file adds the gathering to your calendar." in muted text in the HTML part, and no part holds "That does not answer the invitation yet."
