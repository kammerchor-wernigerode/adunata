## ADDED Requirements

### Requirement: Preheader of every mail
The HTML part of every mail SHALL start `<body>` with a preheader, a text the mail client shows next to the subject in the inbox. The preheader SHALL be the first element in `<body>`, before the table `page`, and SHALL be hidden with `display:none` and `mso-hide:all`. It SHALL be in the language of the recipient and escaped like every other text of the HTML part. It SHALL never equal the subject of its mail. The plain text part SHALL NOT carry it, so the preheader adds nothing to it. A sentence of the body MAY say the same words, as the reminder with a deadline does.

#### Scenario: Invitation
- **WHEN** Adunata sends an invitation, or resends one, for a gathering that has not begun and whose deadline has not passed, to a member whose language is English
- **THEN** the first element in `<body>` of the HTML part is hidden with `display:none` and `mso-hide:all` and holds "Tell us whether and when you come.", in German "Sag uns, ob und wann du kommst."

#### Scenario: Invitation after the deadline
- **WHEN** Adunata sends an invitation for a gathering whose deadline has passed and that has not begun
- **THEN** the preheader is "The deadline has passed. You can still decline.", in German "Die Frist ist abgelaufen. Absagen kannst du noch."

#### Scenario: Invitation once the gathering has begun
- **WHEN** Adunata sends an invitation for a gathering that has begun
- **THEN** the preheader is "The gathering has begun. Responses are closed.", in German "Das Treffen hat begonnen. Antworten geht nicht mehr."

#### Scenario: Reminder
- **WHEN** Adunata sends a reminder, with or without a deadline
- **THEN** the preheader is "We have no answer from you yet.", in German "Von dir ist noch keine Antwort eingegangen."

#### Scenario: Cancellation
- **WHEN** Adunata sends a cancellation
- **THEN** the preheader is "The gathering does not take place. There is nothing more for you to do.", in German "Das Treffen findet nicht statt. Du musst nichts weiter tun."

#### Scenario: Sign-in mail
- **WHEN** Adunata sends a sign-in mail, with or without the name of the ensemble
- **THEN** the preheader is "The link works for one hour and only once.", in German "Der Link gilt eine Stunde und funktioniert einmal."

#### Scenario: German recipient
- **WHEN** Adunata sends any of the four mails to a member whose language is German
- **THEN** the preheader is the German text of that mail

#### Scenario: Not the subject
- **WHEN** Adunata sends any mail
- **THEN** its preheader differs from its subject

#### Scenario: Plain text part
- **WHEN** Adunata sends any mail
- **THEN** its plain text part holds the words of the preheader no more often than the visible content of its HTML part, compared without regard to case

## MODIFIED Requirements

### Requirement: Plain text and HTML
Adunata SHALL send every mail with a plain text part and an HTML part that carry the same content. The one exception is the hidden preheader, which only the HTML part carries.

#### Scenario: Mail client without HTML
- **WHEN** a recipient opens a mail from Adunata in a client that shows only plain text
- **THEN** the recipient sees the complete message, including every link
