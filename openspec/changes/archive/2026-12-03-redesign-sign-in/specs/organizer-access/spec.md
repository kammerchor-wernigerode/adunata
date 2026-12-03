## MODIFIED Requirements

### Requirement: Sign-in by mail link
An organizer SHALL sign in by entering a mail address and opening the link that Adunata then sends to it. The link SHALL work once and expire one hour after Adunata sent it. In local mode Adunata SHALL also create one link at start-up without mail, as the capability local-mode describes.

#### Scenario: Successful sign-in
- **WHEN** an active organizer requests a sign-in link, opens it within one hour and confirms with the button
- **THEN** Adunata starts a session for that organizer and the link no longer works

#### Scenario: Link sent
- **WHEN** someone enters a mail address on the German sign-in page and presses "Anmeldelink senden"
- **THEN** the form gives way to a section with the heading "Sieh in dein Postfach", the text "Wenn diese Adresse einem Organisator gehört, ist ein Anmeldelink unterwegs. Er funktioniert einmal innerhalb einer Stunde. Öffne ihn auf dem Gerät, auf dem du arbeiten willst." and the button "Andere Adresse eingeben", and the heading has keyboard focus

#### Scenario: Another address
- **WHEN** someone presses "Andere Adresse eingeben" in the sent state
- **THEN** the request returns with the address entered before and the mail field has keyboard focus

#### Scenario: Sending fails
- **WHEN** the request for a link fails because Adunata does not answer
- **THEN** the form stays, an error alert below the button names the failure and a screen reader announces it

#### Scenario: Link opened by a mail scanner
- **WHEN** a program that checks mail for malicious content opens the sign-in link
- **THEN** Adunata shows a page with a button to sign in, starts no session and keeps the link usable

#### Scenario: Link used twice
- **WHEN** someone opens a sign-in link that was already used and presses the button to sign in
- **THEN** Adunata starts no session and shows, in place of the confirmation, the heading "Dieser Link gilt nicht mehr" with keyboard focus, the text "Er wurde schon benutzt oder ist abgelaufen. Ein Link funktioniert einmal innerhalb einer Stunde." and the button "Neuen Link anfordern"

#### Scenario: Expired link
- **WHEN** someone opens a sign-in link after it expired and presses the button to sign in
- **THEN** Adunata starts no session and offers "Neuen Link anfordern", which shows the request with its heading "Anmelden" in keyboard focus

### Requirement: No disclosure of accounts
The response to a sign-in request SHALL be the same whether or not the mail address belongs to an active organizer. Adunata SHALL send a link only to active organizers.

#### Scenario: Unknown address
- **WHEN** someone requests a sign-in link for an address that belongs to no organizer
- **THEN** Adunata shows the same sent state as for an organizer, whose text says only that a link is on its way if the address belongs to an organizer, and sends no mail
