# mail-delivery Specification

## Purpose

Sends mail from Adunata through the mail server an operator configures, so that no mail is lost when that server is briefly unavailable.

## Requirements

### Requirement: Mail server configuration
Adunata SHALL send mail through an SMTP server that the operator configures with host, port, sender address and optional credentials. It SHALL require an encrypted connection to the mail server unless the operator explicitly allows an unencrypted one.

#### Scenario: Send through the configured server
- **WHEN** Adunata sends a mail
- **THEN** it delivers the mail to the configured SMTP server with the configured sender address

#### Scenario: Server offers no encryption
- **WHEN** the configured mail server does not support an encrypted connection and the operator has not allowed an unencrypted one
- **THEN** Adunata does not send the mail and logs the reason

### Requirement: Outbox for every mail
Adunata SHALL store every mail in an outbox in the same transaction as the action that causes it. It SHALL send mail from the outbox, never directly from the action.

#### Scenario: Action fails
- **WHEN** an action that causes a mail fails and is rolled back
- **THEN** the outbox holds no mail for that action

#### Scenario: Action succeeds while the mail server is down
- **WHEN** an action that causes a mail succeeds while the mail server is unreachable
- **THEN** the action reports success and the mail stays in the outbox

### Requirement: Retry of failed deliveries
Adunata SHALL retry a failed delivery with increasing delays. It SHALL stop retrying after a configurable number of attempts and mark the mail as failed.

#### Scenario: Mail server comes back
- **WHEN** a delivery fails and the mail server is reachable again at a later attempt
- **THEN** Adunata delivers the mail and marks it as sent

#### Scenario: Permanent failure
- **WHEN** a delivery has failed for the configured number of attempts
- **THEN** Adunata marks the mail as failed and stops retrying

#### Scenario: Restart with pending mail
- **WHEN** Adunata restarts while the outbox holds mail that is not yet sent
- **THEN** it resumes sending that mail

### Requirement: No resend after success
Adunata SHALL mark a mail as sent as soon as the mail server accepts it. It SHALL never resend a mail that is marked as sent.

#### Scenario: Accepted mail
- **WHEN** the mail server accepts a mail
- **THEN** Adunata marks the mail as sent and does not send it again

### Requirement: Plain text and HTML
Adunata SHALL send every mail with a plain text part and an HTML part that carry the same content.

#### Scenario: Mail client without HTML
- **WHEN** a recipient opens a mail from Adunata in a client that shows only plain text
- **THEN** the recipient sees the complete message, including every link

### Requirement: Content removed after delivery
Adunata SHALL remove the recipient, the subject, the content and the calendar file of a mail from the outbox as soon as the mail server accepts the mail or Adunata marks it as failed. It SHALL keep all of them while a failed delivery waits for its next attempt. It SHALL keep the times and the number of attempts.

#### Scenario: Accepted mail
- **WHEN** the mail server accepts an invitation mail
- **THEN** the outbox keeps no recipient, subject, content, calendar file or link of that mail

#### Scenario: Failed mail
- **WHEN** Adunata marks a mail as failed after the configured number of attempts
- **THEN** the outbox keeps no recipient, subject, content, calendar file or link of that mail and still records that it failed

#### Scenario: Retry keeps the calendar file
- **WHEN** the delivery of a mail with a calendar file fails and attempts remain
- **THEN** the outbox still holds the calendar file, and the next successful attempt delivers it as the attachment

### Requirement: Mail of deleted members
Adunata SHALL delete every mail in the outbox that it addressed to a member when that member is deleted.

#### Scenario: Member deleted while a mail waits
- **WHEN** an organizer deletes a member whose invitation mail has not yet been delivered
- **THEN** the mail is gone from the outbox and Adunata never sends it

### Requirement: Entered values in HTML mail
Adunata SHALL escape every value that organizers or members entered before it puts the value into the HTML part of a mail.

#### Scenario: Title with markup
- **WHEN** an organizer names a gathering `<b>Probe</b>` and Adunata sends the invitation
- **THEN** the HTML part shows the text `<b>Probe</b>` and contains no bold element

### Requirement: Server certificate checked against the host's trust store
On an encrypted connection, Adunata SHALL verify the certificate of the mail server against the certificate authorities in the trust store of the host it runs on. It SHALL send no mail over a connection whose certificate that store does not trust, and SHALL log the failure as one of encryption.

#### Scenario: Certificate from an authority in the store
- **WHEN** the host's trust store contains the authority that issued the mail server's certificate, whether public or added by the operator
- **THEN** Adunata delivers the mail

#### Scenario: Untrusted certificate
- **WHEN** the mail server presents a certificate that no authority in the host's trust store vouches for
- **THEN** Adunata does not send the mail and logs the failure as one of encryption

#### Scenario: Image without further settings
- **WHEN** Adunata runs in its OCI image and the operator sets no trust store
- **THEN** Adunata verifies the certificate against the bundle of certificate authorities that the image ships

#### Scenario: Image with the operator's bundle
- **WHEN** the operator of the image sets `SSL_CERT_FILE` to a bundle that contains the authority of the mail server
- **THEN** Adunata verifies against that bundle instead of the one the image ships and delivers the mail

### Requirement: Mail confinement
While mail confinement is on, Adunata SHALL deliver every mail to the redirect address instead of its recipient. This SHALL hold for every mail in the outbox at delivery, including mail enqueued before the start and mail without a member. A redirected mail SHALL name its original recipient in the header `X-Original-To`. Its subject and both body parts SHALL stay unchanged. While confinement is off, Adunata SHALL deliver to the recipient and add no header `X-Original-To`.

#### Scenario: Invitation while confined
- **WHEN** `serve --dev` runs with `ADNT_MAIL_CONFINE=true` and `ADNT_MAIL_CONFINE_TO=test@example.org` and an organizer invites the member `ada@example.org`
- **THEN** the mail server receives the invitation for `test@example.org` only, with the header `X-Original-To: ada@example.org` and the subject and bodies of an unconfined invitation

#### Scenario: Mail waiting from before the start
- **WHEN** the outbox holds a mail for `ada@example.org` from an earlier run and `serve --dev` starts with confinement on
- **THEN** the mail server receives that mail for the redirect address only

#### Scenario: Confinement off
- **WHEN** `serve --dev` runs without `ADNT_MAIL_CONFINE`
- **THEN** each mail goes to its recipient and carries no header `X-Original-To`

### Requirement: Calendar attachment
A mail MAY carry a calendar file. Adunata SHALL send such a mail with its plain text part and its HTML part as alternatives, followed by the calendar file as an attachment named `gathering.ics` with the media type `text/calendar` and the charset UTF-8. The attachment SHALL be encoded so that characters outside US-ASCII survive a transport that is not 8-bit clean. Adunata SHALL send a mail without a calendar file with only its plain text part and its HTML part, as before.

#### Scenario: Mail with a calendar file
- **WHEN** Adunata delivers a mail that carries a calendar file whose summary contains umlauts
- **THEN** the received mail has a plain text part, an HTML part and one attachment named `gathering.ics` with the content type `text/calendar; charset=utf-8`, and the decoded attachment equals the stored calendar file byte for byte

#### Scenario: Mail without a calendar file
- **WHEN** Adunata delivers the sign-in mail of an organizer
- **THEN** the received mail has a plain text part and an HTML part and no attachment

### Requirement: Frame of the HTML part
The HTML part of every mail SHALL be a complete document that states the language of the mail and shows its content on a surface of at most 560 px in the middle of a page colour. On a screen up to 480 px wide the surface SHALL run from edge to edge. Tables that only lay out the frame SHALL be marked as presentation. The frame SHALL load nothing from a network and SHALL state its sizes in px.

#### Scenario: Language of the document
- **WHEN** Adunata sends a mail to a member whose language is English
- **THEN** the HTML part declares the language `en`

#### Scenario: Narrow screen
- **WHEN** a mail client shows a mail on a screen 320 px wide
- **THEN** the mail scrolls only vertically and its surface has no side edges

#### Scenario: Screen reader
- **WHEN** a screen reader reads a mail
- **THEN** it announces no table for the frame

#### Scenario: Nothing loaded
- **WHEN** a recipient opens any mail from Adunata
- **THEN** the HTML part refers to no font, image or style sheet on a network

#### Scenario: Entered values stay escaped
- **WHEN** the subject of a mail holds a title with the text `<b>Probe</b>`
- **THEN** the title of the document shows the text as written and the document holds no `<b>` element from it

### Requirement: Colour scheme of the HTML part
The frame SHALL declare both colour schemes and SHALL use the light values of the colour roles of the pages. In a mail client that honours the style sheet of the document and reports a dark scheme, it SHALL use the dark values. A link other than the button SHALL have the text colour of its scheme and an underline. Muted text SHALL be `#55646d` in the light scheme and `#a9b6bd` in the dark scheme, and no rule for the text colour SHALL repaint it or the label of the button.

#### Scenario: Dark colour scheme
- **WHEN** a mail client that honours the style sheet shows a mail on a device in the dark scheme
- **THEN** the page, the surface and the text take the dark values of their roles

#### Scenario: Mail client without style sheets
- **WHEN** a mail client ignores the style sheet of the document
- **THEN** the mail shows the light scheme with its surface as a card, whatever scheme the device reports, and stays readable

#### Scenario: Link in the dark scheme
- **WHEN** a mail client shows a mail with a link in the dark scheme
- **THEN** the link has the dark value of the text colour and an underline

#### Scenario: Muted text in the dark scheme
- **WHEN** a mail client that honours the style sheet shows the note about the personal link in the dark scheme
- **THEN** the note has the colour `#a9b6bd`, not the text colour

### Requirement: Button in the HTML part
The HTML part SHALL show the main action of a mail as a link styled as a button, with a label in the weight 600, no underline and corners of 8 px. Inline styles SHALL give it the background `#2f4a5a` and the label `#ffffff`. The section of the style for the dark scheme SHALL give it the background `#9cc3d5` and the label `#0d1b22`. Its colours SHALL depend only on the colour scheme, never on the width of the screen. Its label SHALL reach a contrast of at least 4.5:1 in both schemes.

#### Scenario: Light scheme
- **WHEN** a mail client shows an invitation mail at 390 px or 1280 px in the light scheme
- **THEN** the button "Answer now", in German "Jetzt antworten", has the background `#2f4a5a` and a white label

#### Scenario: Dark scheme
- **WHEN** a mail client that honours the style sheet shows the same mail at 390 px or 1280 px in the dark scheme
- **THEN** the button has the background `#9cc3d5` and the label `#0d1b22`

#### Scenario: Rules of the style
- **WHEN** someone reads the style element of a framed mail
- **THEN** the rule for the button with `#9cc3d5` stands inside the section for the dark scheme, the section for screens up to 480 px names no colour of the button, and the only rule that sets the text colour of the button with `!important` is the rule in the section for the dark scheme that gives its label `#0d1b22`
