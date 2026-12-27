# Spec Delta

## MODIFIED Requirements

### Requirement: Sign-in by mail link
An organizer SHALL sign in by entering a mail address and opening the link that Adunata then sends to it. The link SHALL work once and expire one hour after the request. In local mode Adunata SHALL also create one link at start-up without mail, as the capability local-mode describes.

#### Scenario: Successful sign-in
- **WHEN** an active organizer requests a sign-in link, opens it within one hour of the request and confirms with the button
- **THEN** Adunata starts a session for that organizer and the link no longer works

#### Scenario: Link sent
- **WHEN** someone enters a mail address on the German sign-in page and presses "Send sign-in link", in German "Anmeldelink senden"
- **THEN** the form gives way to a section with the heading "Check your inbox", in German "Sieh in dein Postfach", the text "If this address belongs to an organizer, a sign-in link is on its way. It works once within one hour. Open it on the device you want to work on.", in German "Wenn diese Adresse einem Organisator gehört, ist ein Anmeldelink unterwegs. Er funktioniert einmal innerhalb einer Stunde. Öffne ihn auf dem Gerät, auf dem du arbeiten willst.", and the button "Enter another address", in German "Andere Adresse eingeben", and the heading has keyboard focus

#### Scenario: Another address
- **WHEN** someone presses "Enter another address", in German "Andere Adresse eingeben", in the sent state
- **THEN** the request returns with the address entered before and the mail field has keyboard focus

#### Scenario: Sending fails
- **WHEN** the request for a link fails because Adunata does not answer
- **THEN** the form stays, an error alert below the button names the failure and a screen reader announces it

#### Scenario: Link opened by a mail scanner
- **WHEN** a program that checks mail for malicious content opens the sign-in link
- **THEN** Adunata shows a page with a button to sign in, starts no session and keeps the link usable

#### Scenario: Link used twice
- **WHEN** someone opens a sign-in link that was already used and presses the button to sign in
- **THEN** Adunata starts no session and shows, in place of the confirmation, the heading "This link no longer works", in German "Dieser Link gilt nicht mehr", with keyboard focus, the text "It was already used or has expired. A link works once within one hour.", in German "Er wurde schon benutzt oder ist abgelaufen. Ein Link funktioniert einmal innerhalb einer Stunde.", and the button "Request a new link", in German "Neuen Link anfordern"

#### Scenario: Expired link
- **WHEN** someone opens a sign-in link after it expired and presses the button to sign in
- **THEN** Adunata starts no session and offers "Request a new link", in German "Neuen Link anfordern", which shows the request with its heading "Sign in", in German "Anmelden", in keyboard focus

## ADDED Requirements

### Requirement: Sign-in mail only while its link works
Adunata SHALL set the expiry of the sign-in mail to the moment in which its sign-in link expires, so that it starts no delivery of a link that no longer works.

#### Scenario: Outage longer than the life of the link
- **WHEN** an organizer requests a sign-in link three times while the mail server is unreachable and the mail server comes back more than one hour after the last request
- **THEN** the organizer receives none of the three sign-in mails, and the outbox holds all three as failed

#### Scenario: Outage shorter than the life of the link
- **WHEN** an organizer requests a sign-in link while the mail server is unreachable and a later attempt within one hour of the request reaches the mail server
- **THEN** the organizer receives the sign-in mail, and its link works until one hour after the request

#### Scenario: Higher number of hours
- **WHEN** the operator set `ADNT_MAIL_RETRY_HOURS` to `168` and an organizer requests a sign-in link
- **THEN** the sign-in mail still expires together with its link

#### Scenario: Other mails
- **WHEN** Adunata queues an invitation, a reminder or a cancellation
- **THEN** the mail has no expiry
