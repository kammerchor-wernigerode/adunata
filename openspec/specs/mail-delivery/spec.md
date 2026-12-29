# mail-delivery Specification

## Purpose

Sends mail from Adunata through the mail server an operator configures, so that no mail is lost when that server is briefly unavailable.

## Requirements

### Requirement: Mail server configuration
Adunata SHALL send mail through an SMTP server that the operator configures with host, port, sender address, optional credentials and an optional name for `EHLO`. It SHALL require an encrypted connection to the mail server unless the operator explicitly allows an unencrypted one.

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
Adunata SHALL retry a failed delivery with increasing delays. It SHALL stop retrying once a configurable number of hours has passed since the mail was queued and mark the mail as failed. The number SHALL be a whole number from 1 to 168 and SHALL be 24 by default. The last attempt SHALL happen when that time has passed, unless the mail expires earlier. The time SHALL count from the moment the mail was queued, also while Adunata does not run.

#### Scenario: Mail server comes back
- **WHEN** a delivery fails and the mail server is reachable again at a later attempt
- **THEN** Adunata delivers the mail and marks it as sent

#### Scenario: Permanent failure
- **WHEN** a delivery fails and the configured number of hours has passed since the mail was queued
- **THEN** Adunata marks the mail as failed and stops retrying

#### Scenario: Restart with pending mail
- **WHEN** Adunata restarts while the outbox holds mail that is not yet sent and has not expired
- **THEN** it resumes sending that mail

#### Scenario: Outage over a night
- **WHEN** the mail server is unreachable for 12 hours after a mail without an expiry was queued and Adunata runs with the default settings
- **THEN** the mail still waits, and Adunata delivers it at the next attempt after the mail server is back

#### Scenario: Last attempt at the limit
- **WHEN** a delivery of a mail without an expiry fails and the usual delay would end after the configured number of hours
- **THEN** Adunata plans the next attempt for the moment in which that time has passed

#### Scenario: Refusal of the mail server
- **WHEN** the mail server answers an attempt with a 5xx reply, such as 550 or 535, or with a 4xx reply and the configured number of hours has not passed
- **THEN** the mail keeps waiting for its next attempt or its expiry

#### Scenario: Number of hours out of range
- **WHEN** Adunata starts with `ADNT_MAIL_RETRY_HOURS` set to `0` or to `169`
- **THEN** it exits with status 78 and a message that names `ADNT_MAIL_RETRY_HOURS` and the range

#### Scenario: Start after the time has passed
- **WHEN** Adunata starts with a waiting mail without an expiry that was queued longer ago than the configured number of hours and the mail server refuses the next attempt
- **THEN** Adunata marks the mail as failed after that one attempt

### Requirement: No resend after success
Adunata SHALL mark a mail as sent as soon as the mail server accepts it. It SHALL never resend a mail that is marked as sent.

#### Scenario: Accepted mail
- **WHEN** the mail server accepts a mail
- **THEN** Adunata marks the mail as sent and does not send it again

### Requirement: Plain text and HTML
Adunata SHALL send every mail with a plain text part and an HTML part that carry the same content. The one exception is the hidden preheader, which only the HTML part carries.

#### Scenario: Mail client without HTML
- **WHEN** a recipient opens a mail from Adunata in a client that shows only plain text
- **THEN** the recipient sees the complete message, including every link

### Requirement: Content removed after delivery
Adunata SHALL remove the recipient, the subject, the content and the calendar file of a mail from the outbox as soon as the mail server accepts the mail or Adunata marks it as failed. It SHALL keep all of them while a failed delivery waits for its next attempt. It SHALL keep the times and the number of attempts.

#### Scenario: Accepted mail
- **WHEN** the mail server accepts an invitation mail
- **THEN** the outbox keeps no recipient, subject, content, calendar file or link of that mail

#### Scenario: Failed mail
- **WHEN** Adunata marks a mail as failed
- **THEN** the outbox keeps no recipient, subject, content, calendar file or link of that mail and still records that it failed and after how many attempts

#### Scenario: Retry keeps the calendar file
- **WHEN** the delivery of a mail with a calendar file fails and the mail keeps waiting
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

### Requirement: Name of the ensemble in mail
When the operator set the name of the ensemble, the HTML part of every mail SHALL show it above the surface on the page colour, left-aligned with the surface, in the serif typeface with the weight 700, 18 px on wider screens and 16 px with space to the edge on a screen up to 480 px. It SHALL have the text colour of its scheme. Without the name, the HTML part SHALL show nothing above the surface.

#### Scenario: Every mail
- **WHEN** the operator set a name and Adunata sends an invitation, a reminder, a cancellation and a sign-in mail
- **THEN** each of the four HTML parts shows the name above the surface

#### Scenario: Name in the dark scheme
- **WHEN** a mail client that honours the style sheet shows a mail with the name in the dark scheme
- **THEN** the name has the dark value of the text colour

#### Scenario: Without the name
- **WHEN** the operator set no name and Adunata sends any mail
- **THEN** the HTML part holds nothing between the page colour and the surface, and the plain text part starts as before this change

### Requirement: Name of the ensemble in the plain text part
When the operator set the name of the ensemble, the plain text part of every mail SHALL start with the name on a line of its own, followed by an empty line. Without the name, the plain text part SHALL start as today. Adunata SHALL escape the name like every other entered value.

#### Scenario: Invitation with the name
- **WHEN** the operator set the name `Vocal Ensemble Lindenhall` and Adunata sends an invitation mail
- **THEN** the HTML part shows "Vocal Ensemble Lindenhall" above the surface and the plain text part starts with the line `Vocal Ensemble Lindenhall` followed by an empty line

#### Scenario: Name escaped
- **WHEN** the operator set the name `<b>Lindenhall</b> & Friends`
- **THEN** the HTML part shows the text as written and holds no `<b>` element from it

### Requirement: Subject and heading of the sign-in mail with the name
When the operator set the name of the ensemble, the subject of the sign-in mail SHALL read "Your sign-in link · " followed by the name, in German "Dein Anmeldelink · " and the name. Its heading SHALL read "Your sign-in link", in German "Dein Anmeldelink". Without the name, these texts SHALL stay as they are today and name "Adunata".

#### Scenario: Sign-in mail with the name
- **WHEN** the operator set the name `Vocal Ensemble Lindenhall` and an English-speaking organizer requests a sign-in link
- **THEN** the subject is "Your sign-in link · Vocal Ensemble Lindenhall", the button reads "Sign in now" and neither the subject nor the body holds "Adunata"

#### Scenario: Sign-in mail without the name
- **WHEN** the operator set no name and an English-speaking organizer requests a sign-in link
- **THEN** the subject is "Your sign-in link for Adunata" and the button reads "Sign in to Adunata"

### Requirement: Sentence and button of the sign-in mail with the name
When the operator set the name of the ensemble, the sentence of the sign-in mail SHALL read "open this link within one hour to sign in. It works once. Open it on the device you want to work on.", in German "öffne diesen Link innerhalb einer Stunde, um dich anzumelden. Er funktioniert einmal. Öffne ihn auf dem Gerät, auf dem du arbeiten willst.". Its button SHALL read "Sign in now", in German "Jetzt anmelden".

#### Scenario: Button with the name
- **WHEN** the operator set a name and a German-speaking organizer requests a sign-in link
- **THEN** the button reads "Jetzt anmelden"

### Requirement: Reply lines of the reminder with the name
When the operator set the name of the ensemble and no contact mail address, the reply line of the reminder SHALL read "Answer with the button. A reply to this mail does not arrive.", in German "Antworte über den Button. Eine Antwort auf diese Mail kommt nicht an.". Its other reply line SHALL read "Answer through the link. A reply to this mail does not arrive.", in German "Antworte über den Link. Eine Antwort auf diese Mail kommt nicht an.".

#### Scenario: Reminder with the name
- **WHEN** the operator set a name and no contact mail address and Adunata sends a reminder
- **THEN** the reply line reads at its end "A reply to this mail does not arrive.", in German "Eine Antwort auf diese Mail kommt nicht an.", and the reply lines hold no "Adunata"

### Requirement: Reply lines of the reminder without the name
When the operator set neither the name of the ensemble nor a contact mail address, the reply lines of the reminder SHALL name "Adunata".

#### Scenario: Reminder without the name
- **WHEN** the operator set neither a name nor a contact mail address and Adunata sends a reminder
- **THEN** both reply lines read at their end "A reply to this mail does not reach Adunata.", in German "Eine Antwort auf diese Mail kommt bei Adunata nicht an."

### Requirement: Subjects of invitation, reminder and cancellation with the name
The subjects of invitation, reminder and cancellation SHALL stay as they are when the operator set the name of the ensemble.

#### Scenario: Subject of the invitation unchanged
- **WHEN** the operator set a name and Adunata sends an invitation
- **THEN** the subject is the same as without the name

### Requirement: Preheader of every mail
The HTML part of every mail SHALL start `<body>` with a preheader, a text the mail client shows next to the subject in the inbox. The preheader SHALL be the first element in `<body>`, before the table `page`, and SHALL be hidden with `display:none` and `mso-hide:all`. It SHALL be in the language of the recipient and escaped like every other text of the HTML part. It SHALL never equal the subject of its mail.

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

### Requirement: Preheader and the plain text part
The plain text part SHALL NOT carry the preheader, so the preheader adds nothing to the plain text part. A sentence of the body MAY say the same words, as the reminder with a deadline does.

#### Scenario: Plain text part
- **WHEN** Adunata sends any mail
- **THEN** its plain text part holds the words of the preheader no more often than the visible content of its HTML part, compared without regard to case

### Requirement: Waiting mail follows the member
While a mail to a member waits in the outbox, Adunata SHALL send it to the address and with the name that the member has at the time of the delivery. A sign-in mail that Adunata withdraws, as "Withdrawal of sign-in mail" says, SHALL go to no address. A mail that the mail server accepted or that Adunata marked as failed SHALL stay as it is. When a delivery has started before the change is saved, that attempt MAY still use the old address and name.

#### Scenario: Address changed while the mail server is down
- **WHEN** an invitation mail to a member waits because the mail server is unreachable, an organizer changes the mail address of the member and the mail server comes back
- **THEN** Adunata delivers the mail to the new address and no mail to the old one

#### Scenario: Name changed while a mail waits
- **WHEN** a mail to a member waits and an organizer changes the last name of the member
- **THEN** the delivered mail names the recipient with the new name

#### Scenario: Other members
- **WHEN** an organizer changes the mail address of a member while mails to that member and to another member wait
- **THEN** the mail to the other member still goes to the address of the other member

#### Scenario: Change that fails
- **WHEN** a change of the mail address of a member fails and is rolled back while a mail to the member waits
- **THEN** the mail still goes to the old address

#### Scenario: Sign-in mail and a new address
- **WHEN** a sign-in mail and an invitation mail to an organizer wait and another organizer saves a new mail address for the first
- **THEN** Adunata delivers the invitation mail to the new address and the sign-in mail to no address

### Requirement: Mail queued while the recipient changes
"Waiting mail follows the member" SHALL also hold for a mail about a gathering or a project that an action queues while the address or the name of the member changes.

#### Scenario: Mail queued while the address changes
- **WHEN** an organizer invites Clara, who has no earlier mail, to a gathering, and another organizer saves a new address for Clara before the invitation is stored
- **THEN** both actions succeed, and the outbox holds the invitation mail to Clara with the new address

#### Scenario: Address changes while a first mail of a project is queued
- **WHEN** an organizer asks Mia, who has no earlier mail, to join a project, and another organizer saves a new address for Mia before the mail is stored
- **THEN** both actions succeed, and the outbox holds the mail of the project to Mia with the new address

#### Scenario: Mail queued while a change of the address is being saved
- **WHEN** a new address of Clara is being saved and an organizer invites her to a gathering before the save ends
- **THEN** the invitation waits for the save, and the outbox holds the invitation mail with the new address

#### Scenario: Two actions during one change
- **WHEN** a new address for Clara waits for an action that queues a mail to her, and a second action queues another mail to her before the save ends
- **THEN** the outbox holds both mails with the new address once all three have ended

#### Scenario: Address changes during a cancellation
- **WHEN** an organizer cancels a gathering to which Clara was invited by mail, and another organizer saves a new address for Clara before the cancellation is stored
- **THEN** both actions succeed, and the outbox holds the cancellation mail to Clara with the new address

### Requirement: Answers go to the contact mail address
When the operator set the contact mail address of the instance, every mail SHALL carry the header `Reply-To` with that address and no other. This SHALL hold for a confined mail too. When the domain of the address holds characters outside ASCII, the header SHALL carry the domain in its ASCII form. Without a contact mail address no mail SHALL carry the header `Reply-To`.

#### Scenario: Contact mail address set
- **WHEN** the operator set the contact mail address `orga@example.org` and Adunata delivers a mail
- **THEN** the mail server receives the mail with the header `Reply-To: orga@example.org` and with the configured sender address in `From`

#### Scenario: Contact mail address with an international domain
- **WHEN** the operator set the contact mail address `orga@bücher.example` and Adunata delivers a mail
- **THEN** the mail server receives the mail with the header `Reply-To: orga@xn--bcher-kva.example`

#### Scenario: No contact mail address
- **WHEN** the operator set no contact mail address and Adunata delivers a mail
- **THEN** the received mail has no header `Reply-To`

#### Scenario: Confined mail
- **WHEN** mail confinement is on, the operator set the contact mail address `orga@example.org` and Adunata delivers a mail for `ada@example.org`
- **THEN** the mail for the redirect address carries `Reply-To: orga@example.org` next to `X-Original-To: ada@example.org`

### Requirement: Message-ID of every mail
Every mail SHALL carry exactly one header `Message-ID` that Adunata sets itself. The part after the `@` SHALL be the domain of the configured sender address, also for a confined mail. Two mails SHALL never share a `Message-ID`. Every attempt to deliver the same mail SHALL use the same `Message-ID`.

#### Scenario: Domain of the sender address
- **WHEN** the sender address is `Adunata <adunata@example.org>` and Adunata delivers a mail
- **THEN** the received mail has one header `Message-ID` that starts with `<` and ends with `@example.org>`

#### Scenario: Two mails queued by one action
- **WHEN** one action queues two mails in the same transaction and Adunata delivers both
- **THEN** the two received mails have different values in `Message-ID`

#### Scenario: Mail sent a second time
- **WHEN** an attempt to deliver a mail counts as failed although the mail server accepted the mail, and the next attempt delivers it again
- **THEN** both copies carry the same `Message-ID`

### Requirement: Reply lines with a contact mail address
When the operator set a contact mail address, the reply line of the HTML part SHALL read "Answer with the button.", in German "Antworte über den Button.", and the reply line of the plain text part SHALL read "Answer through the link.", in German "Antworte über den Link.". This SHALL hold for every mail with a reply line, with and without the name of the ensemble.

#### Scenario: Reminder with a contact mail address
- **WHEN** the operator set a contact mail address and Adunata sends a reminder of a gathering, a reminder of a project and a mail "Invite again", once with and once without the name of the ensemble
- **THEN** each HTML part holds "Answer with the button.", in German "Antworte über den Button.", each plain text part holds "Answer through the link.", in German "Antworte über den Link.", and no part says that a reply does not arrive or does not reach Adunata

### Requirement: Early end for a mail that Adunata cannot build
Adunata SHALL mark a mail as failed at its first attempt when it cannot build the mail or its recipient address, because no later attempt can change that. A reply of the mail server SHALL never end the retries before the configured time.

#### Scenario: Recipient address that cannot be sent to
- **WHEN** the outbox holds a waiting mail whose recipient address Adunata cannot turn into an address of a mail
- **THEN** Adunata marks the mail as failed at its first attempt and contacts no mail server for it

### Requirement: Log entry of the last attempt
Adunata SHALL log the attempt that marks a mail as failed with the message `mail failed for good` at the level `error`, once the outbox holds the mail as failed. It SHALL log a failed attempt that it repeats with the message `mail delivery failed` at the level `warn`. Both entries SHALL name the outbox entry, the number of the attempt and the kind of failure. For a refusal of the mail server the kind SHALL hold the three digits of the reply code and nothing of the reply text.

#### Scenario: Attempt that Adunata repeats
- **WHEN** a delivery fails and the mail keeps waiting
- **THEN** the log holds one entry `mail delivery failed` for that attempt and no entry `mail failed for good`

#### Scenario: Attempt that ends the wait
- **WHEN** a delivery fails and Adunata marks the mail as failed
- **THEN** the log holds one entry `mail failed for good` at the level `error` for that attempt, with the outbox entry, the number of the attempt and the kind of failure, and no entry `mail delivery failed` for it

#### Scenario: Reply code in the log
- **WHEN** the mail server answers an attempt with the reply `535 5.7.8 Authentication credentials invalid`
- **THEN** the entry names the kind `permanent rejection 535` and holds no other part of the reply

#### Scenario: Failure that cannot be stored
- **WHEN** an attempt would mark a mail as failed and the outbox cannot store that
- **THEN** the log holds the entry `mail delivery failed` for the attempt and no entry `mail failed for good`, and the mail keeps waiting

### Requirement: Newer mail withdraws waiting mail
When an action queues an invitation mail or a reminder of a gathering to a member, Adunata SHALL delete every mail to that member about the same invitation that still waits in the outbox. When an action queues a mail of a project to a member, Adunata SHALL delete every waiting mail of that project to that member. Both SHALL happen in the transaction that queues the newer mail.

#### Scenario: Reminder while the invitation mail waits
- **WHEN** the invitation mail to Clara still waits in the outbox and an organizer reminds the pending members of the gathering
- **THEN** the outbox holds the reminder to Clara and no longer holds her invitation mail

#### Scenario: Resend while two mails wait
- **WHEN** an invitation is resent twice while the mail server is down
- **THEN** the outbox holds exactly one waiting mail about that invitation, and its link opens the response form

#### Scenario: Mail of a project to one of two members
- **WHEN** mails of the project "Passion" to Mia and to Ben wait in the outbox and an organizer sends a newer mail of the project to Mia only
- **THEN** the outbox holds the newer mail to Mia, no longer holds her earlier mail and still holds the mail to Ben

#### Scenario: Reminder of a project
- **WHEN** a mail of a project to Clara waits in the outbox and an organizer reminds the line-up that holds her
- **THEN** the only waiting mail of that project to Clara is the reminder

#### Scenario: Action that fails
- **WHEN** an action that would queue a newer mail fails and is rolled back
- **THEN** the earlier mail still waits in the outbox

### Requirement: Mails that a newer mail leaves alone
A newer mail SHALL withdraw no mail that the mail server accepted or that Adunata marked as failed. It SHALL withdraw no mail to the member about another invitation or another project and no mail without a reference to an invitation or a project.

#### Scenario: Sent and failed mail
- **WHEN** the outbox holds a sent and a failed mail about an invitation and an organizer resends the invitation
- **THEN** both entries stay in the outbox next to the new mail

#### Scenario: Mail about something else
- **WHEN** an invitation mail to another gathering, a mail of a project and a sign-in mail to the same member wait and an organizer resends an invitation to that member
- **THEN** these three mails still wait

### Requirement: Withdrawal during a delivery
When the delivery of a mail is in progress, an action that withdraws the mail SHALL wait until that attempt ends. The mail SHALL stay as sent if the mail server accepted it, and SHALL be deleted if it would wait for another attempt.

#### Scenario: Attempt succeeds
- **WHEN** an organizer resends an invitation while Adunata delivers the earlier mail about it and the mail server accepts that mail
- **THEN** the resend ends after the attempt, and the outbox holds the earlier mail as sent and the new mail as waiting

#### Scenario: Attempt fails
- **WHEN** an organizer resends an invitation while Adunata delivers the earlier mail about it and the attempt fails with the mail still waiting
- **THEN** the resend ends after the attempt, and the outbox holds only the new mail about that invitation

### Requirement: Change of a recipient during a withdrawal
A change of the name or address of a recipient that is saved while an action that withdraws mail waits for a delivery SHALL wait for that action and SHALL then reach the newer mail. This does not cover a change that still waits when the delivery of the newer mail starts.

#### Scenario: Address changes while the action waits
- **WHEN** a reminder to Anna and Ben waits for a delivery to Anna and an organizer saves a new address for Ben meanwhile
- **THEN** the reminder to Ben goes to the new address

#### Scenario: Change of the address waits for the action
- **WHEN** a reminder to Anna and Ben has withdrawn the waiting mail to Anna and still waits for a delivery to Ben, and an organizer saves a new address for Anna, and no delivery of the reminder to Anna starts before the save ends
- **THEN** the save ends after the reminder is stored, and the reminder to Anna goes to the new address

### Requirement: Expiry of a mail
A mail MAY carry an expiry that the action sets when it queues the mail. At or after the expiry Adunata SHALL start no attempt to deliver the mail and SHALL mark it as failed, also when the expiry passed while Adunata did not run. The earlier of the expiry and the end of the configured hours SHALL end the wait. A mail without an expiry SHALL wait as the requirement on retries says.

#### Scenario: Mail server comes back after the expiry
- **WHEN** a waiting mail reaches its expiry during an outage and the mail server is reachable again afterwards
- **THEN** the mail server receives nothing of that mail, and the outbox holds it as failed

#### Scenario: Exactly at the expiry
- **WHEN** a mail is due in the moment of its expiry
- **THEN** Adunata contacts no mail server for it and marks it as failed

#### Scenario: Before the expiry
- **WHEN** a mail with an expiry is due before that time and the mail server accepts it
- **THEN** Adunata delivers the mail and marks it as sent

#### Scenario: Delay that would end after the expiry
- **WHEN** a delivery fails before the expiry and the usual delay would end after it
- **THEN** the mail waits until its expiry, and Adunata then marks it as failed without a further attempt

#### Scenario: Expiry after the configured hours
- **WHEN** a delivery fails after the configured number of hours has passed and the expiry of the mail is still ahead
- **THEN** Adunata marks the mail as failed after that attempt

#### Scenario: Expiry while Adunata did not run
- **WHEN** Adunata starts with a waiting mail whose expiry has passed and the mail server is reachable
- **THEN** Adunata makes no attempt for the mail and marks it as failed

#### Scenario: Content of an expired mail
- **WHEN** Adunata marks a mail as failed because it expired
- **THEN** the outbox keeps no recipient, subject, content, calendar file or link of that mail, and its number of attempts counts only the attempts whose result the outbox stored

### Requirement: Log entry of an expired mail
Adunata SHALL log a mail that it marks as failed because of its expiry with the message `mail failed for good` at the level `error`, once the outbox holds the mail as failed. The entry SHALL name the outbox entry, the number of attempts whose result the outbox stored and the kind of failure `expired`, which no other failure uses.

#### Scenario: Expired after failed attempts
- **WHEN** a mail expires after two failed attempts
- **THEN** the log holds one entry `mail failed for good` at the level `error` for it with the attempt number 2 and the kind `expired`, and the entry names neither recipient nor link

#### Scenario: Expired before the first attempt
- **WHEN** a mail expires before Adunata made an attempt
- **THEN** the entry `mail failed for good` has the attempt number 0 and the kind `expired`

### Requirement: Withdrawal of sign-in mail
When Adunata withdraws the sign-in mail of a member, it SHALL delete only sign-in mail to that member that still waits. A mail that the mail server accepted or that Adunata marked as failed SHALL stay, and so SHALL every other mail.

#### Scenario: Other mail to the member
- **WHEN** a sign-in mail, an invitation mail, a reminder, a cancellation and a mail of a project to the same organizer wait and the role of the organizer is revoked
- **THEN** the outbox no longer holds the sign-in mail and still holds the other four as waiting

#### Scenario: Sent and failed sign-in mail
- **WHEN** the outbox holds a sent and a failed sign-in mail to an organizer whose role is revoked
- **THEN** both entries stay in the outbox

#### Scenario: Sign-in mail to another organizer
- **WHEN** sign-in mails to two organizers wait and the role of one of them is revoked
- **THEN** the sign-in mail to the other one still waits

### Requirement: Withdrawal of sign-in mail during a delivery
A withdrawal of sign-in mail SHALL wait for a delivery of that mail in progress, as "Withdrawal during a delivery" says. A revocation of the organizer role SHALL itself lock no other mail and wait for the delivery of none. It MAY wait for another action that holds the sign-in mail, a sign-in link of the member or the organizer roles, also while that action waits for a delivery.

#### Scenario: Attempt succeeds
- **WHEN** an organizer revokes the role of another organizer while Adunata delivers the sign-in mail to the other one and the mail server accepts that mail
- **THEN** the revocation ends after the attempt, and the outbox holds the mail as sent

#### Scenario: Attempt fails
- **WHEN** an organizer revokes the role of another organizer while Adunata delivers the sign-in mail to the other one and the attempt fails with the mail still waiting
- **THEN** the revocation ends after the attempt, and the outbox no longer holds the mail

#### Scenario: Delivery of another mail
- **WHEN** an organizer revokes the role of another organizer while Adunata delivers an invitation mail to the other one and no other action holds the sign-in mail to the other one, a sign-in link of the other one or the organizer roles
- **THEN** the revocation ends before the attempt does

#### Scenario: Save that asks about a working link
- **WHEN** the only unused sign-in link of an organizer works and its mail was sent, a save of a new address for that organizer waits for the delivery of an invitation mail before it asks about new links, and another organizer revokes the role
- **THEN** the revocation ends before the attempt does

### Requirement: Name in EHLO
Adunata SHALL send the name that `hello-name` in the table `smtp` holds in every `EHLO`, also in the one after STARTTLS. It SHALL send an IPv6 address in its canonical form. Without the setting it SHALL send the host name of the system as it is, or `[127.0.0.1]` when it cannot read that name.

#### Scenario: Name set
- **WHEN** the operator set `ADNT_SMTP_HELLO_NAME` to `adunata.example.org` and Adunata sends a mail
- **THEN** the mail server receives `EHLO adunata.example.org`

#### Scenario: Address literal set
- **WHEN** the operator set `ADNT_SMTP_HELLO_NAME` to `[IPv6:2001:db8::1]` and Adunata sends a mail
- **THEN** the mail server receives `EHLO [IPv6:2001:db8::1]`

#### Scenario: Name not set
- **WHEN** no source sets `smtp.hello-name`, the host name of the system is `server` and Adunata sends a mail
- **THEN** the mail server receives `EHLO server`

#### Scenario: Upgrade with STARTTLS
- **WHEN** the operator set a name and the connection upgrades with STARTTLS
- **THEN** the `EHLO` after the upgrade holds the same name as the one before it
