## ADDED Requirements

### Requirement: Name of the ensemble in mail
When the operator set the name of the ensemble, the HTML part of every mail SHALL show it above the surface on the page colour, left-aligned with the surface, in the serif typeface with the weight 700, 18 px on wider screens and 16 px with space to the edge on a screen up to 480 px. It SHALL have the text colour of its scheme. The plain text part SHALL start with the name on a line of its own, followed by an empty line. The name SHALL be escaped like every other entered value. Without the name, the HTML part SHALL show nothing above the surface and the plain text part SHALL start as today.

#### Scenario: Invitation with the name
- **WHEN** the operator set the name `Vocal Ensemble Lindenhall` and Adunata sends an invitation mail
- **THEN** the HTML part shows "Vocal Ensemble Lindenhall" above the surface and the plain text part starts with the line `Vocal Ensemble Lindenhall` followed by an empty line

#### Scenario: Every mail
- **WHEN** the operator set a name and Adunata sends an invitation, a reminder, a cancellation and a sign-in mail
- **THEN** each of the four HTML parts shows the name above the surface

#### Scenario: Without the name
- **WHEN** the operator set no name and Adunata sends any mail
- **THEN** the HTML part holds nothing between the page colour and the surface, and the plain text part starts as before this change

#### Scenario: Name escaped
- **WHEN** the operator set the name `<b>Lindenhall</b> & Friends`
- **THEN** the HTML part shows the text as written and holds no `<b>` element from it

#### Scenario: Name in the dark scheme
- **WHEN** a mail client that honours the style sheet shows a mail with the name in the dark scheme
- **THEN** the name has the dark value of the text colour

### Requirement: Texts of the sign-in mail and the reminder with the name
When the operator set the name of the ensemble, the subject of the sign-in mail SHALL read "Your sign-in link · " followed by the name, in German "Dein Anmeldelink · " and the name, and its heading SHALL read "Your sign-in link", in German "Dein Anmeldelink". Its sentence SHALL read "open this link within one hour to sign in. It works once. Open it on the device you want to work on.", in German "öffne diesen Link innerhalb einer Stunde, um dich anzumelden. Er funktioniert einmal. Öffne ihn auf dem Gerät, auf dem du arbeiten willst.", and its button "Sign in now", in German "Jetzt anmelden". The reply lines of the reminder SHALL read "Answer with the button. A reply to this mail does not arrive.", in German "Antworte über den Knopf. Eine Antwort auf diese Mail kommt nicht an.", and "Answer through the link. A reply to this mail does not arrive.", in German "Antworte über den Link. Eine Antwort auf diese Mail kommt nicht an.". The subjects of invitation, reminder and cancellation SHALL stay as they are. Without the name, every one of these texts SHALL stay as it is today and name "Adunata".

#### Scenario: Sign-in mail with the name
- **WHEN** the operator set the name `Vocal Ensemble Lindenhall` and an English-speaking organizer requests a sign-in link
- **THEN** the subject is "Your sign-in link · Vocal Ensemble Lindenhall", the button reads "Sign in now" and neither the subject nor the body holds "Adunata"

#### Scenario: Sign-in mail without the name
- **WHEN** the operator set no name and an English-speaking organizer requests a sign-in link
- **THEN** the subject is "Your sign-in link for Adunata" and the button reads "Sign in to Adunata"

#### Scenario: Reminder with the name
- **WHEN** the operator set a name and Adunata sends a German reminder
- **THEN** the reply line reads "Eine Antwort auf diese Mail kommt nicht an." at its end and the mail holds no "Adunata"

#### Scenario: Subject of the invitation unchanged
- **WHEN** the operator set a name and Adunata sends an invitation
- **THEN** the subject is the same as without the name
