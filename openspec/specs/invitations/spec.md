# invitations Specification

## Purpose
Lets organizers invite members to a gathering by mail and gives each invited member a personal link to answer without an account.

## Requirements

### Requirement: Invite active members
An organizer SHALL be able to invite all active members who are not yet invited to a gathering. An organizer SHALL also be able to invite a chosen subset of them. Adunata SHALL invite each member at most once per gathering. Adunata SHALL refuse invitations and resends for a gathering that is cancelled or has ended. Deactivating a member SHALL leave the member's existing invitations and links working.

#### Scenario: Invite everyone
- **WHEN** an organizer invites all active members to a gathering
- **THEN** Adunata creates one invitation per active member and queues one mail per invitation

#### Scenario: Invite a subset
- **WHEN** an organizer invites two chosen active members
- **THEN** Adunata creates invitations and queues mail for those two members only

#### Scenario: Ended gathering
- **WHEN** an organizer tries to invite members to a gathering whose last day has passed
- **THEN** Adunata refuses and creates no invitation

#### Scenario: Member added later
- **WHEN** an organizer adds a member after the first round of invitations and invites all members again
- **THEN** Adunata invites only the new member

### Requirement: Invitation mail
The invitation mail SHALL name the gathering, its places joined as "Joined places" of `gatherings` describes, and its span and SHALL contain the member's personal link. Its subject SHALL name the title and the span of the gathering, separated by a comma. It SHALL be written in the member's language. It SHALL link the privacy notice and the imprint when the operator configured them, inside the surface after the content.

#### Scenario: Mail content
- **WHEN** Adunata sends an invitation to a member whose language is German
- **THEN** the mail is in German and contains the title, the joined places, span and personal link of the gathering

#### Scenario: Subject names title and span
- **WHEN** Adunata sends an invitation for the gathering "Probenwochenende" from 12 to 14 March 2027 to a member whose language is German
- **THEN** the subject of the mail is `Invitation: Probenwochenende, March 12–14, 2027`, in German `Einladung: Probenwochenende, 12.–14. März 2027`

#### Scenario: Two places in the head
- **WHEN** Adunata invites a member whose language is German to a gathering at "Köln" and "Düsseldorf" in March 2027
- **THEN** both parts open with the place line "Köln and Düsseldorf, March 2027", in German "Köln und Düsseldorf, März 2027"

### Requirement: HTML part of the invitation mail
The HTML part of the invitation mail SHALL show, in this order, the head, the greeting, the request to answer with the last day, the button with the personal link, the note that the link is personal, a separator, the description if any and the sentence about the calendar file. Once the gathering has begun, the sentence for a begun gathering of "Last day to answer in mails" SHALL replace the request and the button SHALL offer to view the gathering.

#### Scenario: Head and button of the HTML part
- **WHEN** Adunata invites a member whose language is German to the gathering "Probenwochenende" at Kloster Drübeck from Friday 12 to Sunday 14 March 2027
- **THEN** the HTML part shows the German "Kloster Drübeck, März 2027" in italics, then "Probenwochenende" as a heading, then a day strip with the German cells "Fr 12.", "Sa 13." and "So 14.", then the German "Freitag, 12. bis Sonntag, 14. März 2027", and it holds a link with the label "Answer now", in German "Jetzt antworten", whose target is the personal link
- **AND** for a member whose language is English the place line reads "Kloster Drübeck, March 2027", the cells "Fri 12", "Sat 13" and "Sun 14" and the date "Friday, March 12 to Sunday, March 14, 2027"

#### Scenario: Button once the gathering has begun
- **WHEN** a gathering has begun and has not ended and an organizer invites a member whose language is German or resends an invitation to them
- **THEN** the HTML part holds a link with the label "View gathering", in German "Treffen ansehen", whose target is the personal link and holds no "Answer now", in German "Jetzt antworten"

#### Scenario: English button once the gathering has begun
- **WHEN** a gathering has begun and has not ended and an organizer invites a member whose language is English
- **THEN** the HTML part holds a link with the label "View gathering" whose target is the personal link and holds no "Answer now"

#### Scenario: Note about the link
- **WHEN** Adunata queues an invitation mail for a member whose language is German
- **THEN** both parts hold "This link is personal. Please do not forward this mail, because it works without a password.", in German "Dieser Link ist persönlich. Bitte leite diese Mail nicht weiter, denn er funktioniert ohne Passwort."

#### Scenario: Without a description
- **WHEN** Adunata invites a member to a gathering without a description
- **THEN** the separator is followed only by the sentence about the calendar file

#### Scenario: Entered values in the head
- **WHEN** an organizer names a gathering `<b>Probe</b>` at the place `<i>Saal</i>` and Adunata sends the invitation
- **THEN** the heading and the place line of the HTML part show the text as written and the HTML part holds no `<b>` or `<i>` element from it

### Requirement: Plain text part of the invitation mail
The plain text part of the invitation mail SHALL carry the same content in the same order, opening with the place line, the title and the full date on their own lines and showing the full personal link where the HTML part shows the button.

#### Scenario: Plain text part
- **WHEN** Adunata queues the invitation mail of the scenario "Head and button of the HTML part"
- **THEN** the plain text part starts with the lines "Kloster Drübeck, March 2027", "Probenwochenende" and "Friday, March 12 to Sunday, March 14, 2027", in German "Kloster Drübeck, März 2027", "Probenwochenende" and "Freitag, 12. bis Sonntag, 14. März 2027", and holds the full personal link on a line of its own

### Requirement: Personal link
Each invitation SHALL have its own link that identifies it through a random secret of at least 128 bits. Adunata SHALL store only a hash of the secret. The link SHALL grant access to that one invitation and nothing else. When the operator set a contact mail address, the page of an invalid link SHALL show it after its text in one sentence, as a link that opens a new mail to that address.

#### Scenario: Open a valid link
- **WHEN** a member opens the personal link of an invitation
- **THEN** Adunata shows the response form for that invitation without asking for a sign-in

#### Scenario: Guessed link
- **WHEN** someone opens a link with a secret that matches no invitation
- **THEN** Adunata shows a page that says the link is invalid and reveals no gathering or member

#### Scenario: Text of an invalid link
- **WHEN** a member opens a personal link that a newer one replaced and the operator set no contact mail address
- **THEN** the page reads "This link is not valid", in German "Dieser Link ist nicht gültig", says that the member did nothing wrong, points to the newest mail about the gathering and to the people who plan it, and offers no action

#### Scenario: Contact on the page of an invalid link
- **WHEN** the operator set the contact mail address `orga@example.org` and a member opens a link that the server does not know, or a link without a secret
- **THEN** after its text the page reads "You can also write to orga@example.org.", in German "Du kannst auch an orga@example.org schreiben."
- **AND** the address is a link to `mailto:orga@example.org`

#### Scenario: Contact only on the page of an invalid link
- **WHEN** the operator set a contact mail address and a member opens a valid personal link
- **THEN** the page does not show the contact address

### Requirement: Link expiry
A personal link SHALL expire when its gathering has ended. An expired link SHALL show the gathering and the member's own response but accept no response and show no other member.

#### Scenario: Open after the gathering
- **WHEN** a member opens the personal link after the last day of the gathering
- **THEN** Adunata shows that the gathering is over, offers no form and lists no attendees

### Requirement: Resend and revoke
An organizer SHALL be able to resend an invitation. Resending SHALL create a new link and revoke the old one. An organizer SHALL be able to revoke a link without sending a new one.

#### Scenario: Resend
- **WHEN** an organizer resends an invitation
- **THEN** the member receives a mail with a new link and the old link no longer works

#### Scenario: Revoke without resend
- **WHEN** an organizer revokes a link without sending a new one
- **THEN** the link no longer works and Adunata sends no mail

#### Scenario: Old link after resend
- **WHEN** a member opens a link that was revoked
- **THEN** Adunata shows that the link is no longer valid and accepts no response

### Requirement: Links stay out of logs and referrers
Adunata SHALL keep personal links out of its logs. Pages reached through a personal link SHALL not send the link to other sites as a referrer.

#### Scenario: Request with a personal link
- **WHEN** a member opens a personal link and answers through it
- **THEN** no line that Adunata writes to its log contains the secret

### Requirement: Remind pending members
An organizer SHALL be able to remind every member of a gathering who has not answered. The recipients SHALL be every invitation of the gathering that has no response and whose link is active, including invitations whose mail failed for good and invitations of deactivated members. A tentative answer SHALL count as an answer.

#### Scenario: Remind pending members
- **WHEN** a gathering has one accepted, one tentative and two pending invitations with active links and an organizer reminds the pending members
- **THEN** Adunata queues a reminder for the two pending members only and reports a count of 2

#### Scenario: Old link after a reminder
- **WHEN** a member opens the link they held before a reminder
- **THEN** Adunata shows that the link is no longer valid, and the link in the reminder opens the response form

#### Scenario: Revoked link is skipped
- **WHEN** a pending invitation has a revoked link and an organizer reminds the pending members
- **THEN** Adunata queues no reminder for it and its link stays revoked

#### Scenario: Failed mail is included
- **WHEN** the invitation mail of a pending member failed for good and an organizer reminds the pending members
- **THEN** Adunata queues a reminder for that member

#### Scenario: Nobody to remind
- **WHEN** every invited member has answered and an organizer reminds the pending members
- **THEN** Adunata queues no mail and reports a count of 0

#### Scenario: Closed gathering
- **WHEN** an organizer reminds the pending members of a gathering that is cancelled or has ended
- **THEN** Adunata refuses with the same error as for a resend, changes no link and queues no mail

#### Scenario: Gathering has begun
- **WHEN** the first day of a gathering that is not cancelled is today in the time zone of the instance and an organizer reminds its pending members
- **THEN** Adunata answers with status 422 and `{"errors":[{"field":"gathering","code":"begun"}]}`, changes no link and queues no mail

#### Scenario: Day before the first day
- **WHEN** the first day of a gathering is tomorrow in the time zone of the instance and an organizer reminds its pending members
- **THEN** Adunata queues a reminder for each of them

#### Scenario: Invite and resend after the first day
- **WHEN** a gathering has begun and has not ended and an organizer invites a member or resends an invitation
- **THEN** Adunata accepts and queues the mail

#### Scenario: Second reminder
- **WHEN** an organizer reminds the pending members twice
- **THEN** Adunata queues a reminder each time

### Requirement: Language and subject of the reminder mail
The reminder mail SHALL be written in the member's language. Its subject SHALL start with `Reminder:`, in German `Erinnerung:`, and then name the title and the span of the gathering, separated by a comma, as the invitation does.

#### Scenario: Subject of a German reminder
- **WHEN** Adunata reminds a member whose language is German for the gathering "Probenwochenende" from 12 to 14 March 2027
- **THEN** the subject of the mail is the German `Erinnerung: Probenwochenende, 12.–14. März 2027`

#### Scenario: Subject of an English reminder
- **WHEN** Adunata reminds a member whose language is English for the same gathering
- **THEN** the subject of the mail starts with `Reminder: Probenwochenende, `

### Requirement: Reminder mail
The body of the reminder mail SHALL follow the invitation mail, with the head of a mail about a gathering, the new personal link as the button "Answer now", in German "Jetzt antworten", and the links to the privacy notice and the imprint when the operator configured them. In place of the request to answer it SHALL say that no answer has arrived yet, with the last day to answer when there is one, and that a reply to the mail does not reach Adunata.

#### Scenario: Reminder content
- **WHEN** Adunata reminds a member and the operator configured a privacy notice and an imprint
- **THEN** the mail says that no answer has arrived yet and contains the title, location, span, the new personal link and both legal links

#### Scenario: Reply by mail
- **WHEN** Adunata reminds a member whose language is German and the operator set no name of the ensemble
- **THEN** the HTML part holds "Answer with the button. A reply to this mail does not reach Adunata.", in German "Antworte über den Knopf. Eine Antwort auf diese Mail kommt bei Adunata nicht an." and the plain text part holds "Answer through the link. A reply to this mail does not reach Adunata.", in German "Antworte über den Link. Eine Antwort auf diese Mail kommt bei Adunata nicht an."

#### Scenario: Reminder without a deadline
- **WHEN** Adunata reminds a member whose language is German for a gathering without a deadline
- **THEN** the sentence after the greeting reads "we have no answer from you yet.", in German "von dir ist noch keine Antwort eingegangen."

### Requirement: Reminder mail with the name of the ensemble
When the operator set the name of the ensemble, the reply lines of the reminder mail SHALL follow the requirement on the reply lines of the reminder with the name in the capability `mail-delivery`.

#### Scenario: Reply by mail with the name
- **WHEN** Adunata reminds a member and the operator set the name of the ensemble
- **THEN** the reply lines of the reminder hold no "Adunata"

### Requirement: Reminders end at the deadline
Adunata SHALL refuse to remind pending members once the deadline for responses of the gathering has passed, with status 422 and the error code `deadlinePassed` on the field `gathering`. It SHALL then change no link and queue no mail. A cancelled or ended gathering SHALL keep its error code, and a gathering that has begun SHALL keep the code `begun`. Inviting members and resending an invitation SHALL stay possible after the deadline until the gathering has ended.

#### Scenario: Remind after the deadline
- **WHEN** today is 7 March 2027, a gathering has the first day 14 March 2027 and a deadline of 7 days and an organizer reminds its pending members
- **THEN** Adunata answers with status 422 and `{"errors":[{"field":"gathering","code":"deadlinePassed"}]}`, changes no link and queues no mail

#### Scenario: Remind on the last day to answer
- **WHEN** today is 6 March 2027 for the same gathering and an organizer reminds its pending members
- **THEN** Adunata queues a reminder for each of them

#### Scenario: Invite and resend after the deadline
- **WHEN** the deadline of a gathering has passed, it has not begun and an organizer invites a member or resends an invitation
- **THEN** Adunata accepts and queues the mail

### Requirement: Last day to answer in mails
When the gathering has a deadline, the invitation and reminder mails SHALL name the last day to answer as one date in the member's language, the last day included. An invitation sent after the deadline SHALL instead say that it passed and that the member can still decline through the link. Without a deadline both mails SHALL name no last day. An invitation composed once the gathering has begun SHALL instead say that the member can no longer respond, which wins over a passed deadline.

#### Scenario: Invitation with a deadline
- **WHEN** Adunata invites a member whose language is German to a gathering with the first day 14 March 2027 and a deadline of 7 days before 7 March 2027
- **THEN** both parts of the mail read "Please answer by the end of March 6, 2027.", in German "Bitte antworte bis einschließlich 6. März 2027.", and no German part reads "bis zum"

#### Scenario: Reminder with a deadline
- **WHEN** Adunata reminds a member whose language is English for the same gathering
- **THEN** the mail names `March 6, 2027` as the last day to answer with "by the end of"

#### Scenario: Invitation after the deadline
- **WHEN** Adunata invites a member to a gathering whose deadline has passed and which has not begun
- **THEN** the mail says that the deadline passed on the last day to answer and that the member can still decline through the link, holds no request "whether and when you come", in German "ob und wann du kommst", and still shows the button

#### Scenario: No deadline
- **WHEN** Adunata invites a member to a gathering without a deadline
- **THEN** the mail names no last day to answer

#### Scenario: Begun gathering without a deadline
- **WHEN** a gathering without a deadline has begun and has not ended and an organizer invites a member whose language is German
- **THEN** both parts of the mail read "the gathering has begun, so you can no longer respond through your personal link. Speak with the people who plan the gathering.", in German "das Treffen hat begonnen. Über deinen persönlichen Link kannst du deshalb nicht mehr antworten. Sprich mit den Leuten, die das Treffen planen.", and no part reads "whether and when you come", in German "ob und wann du kommst"

#### Scenario: Begun gathering with a passed deadline
- **WHEN** a gathering whose deadline has passed has begun and has not ended and an organizer resends an invitation to a member whose language is English
- **THEN** both parts of the mail read "the gathering has begun, so you can no longer respond through your personal link. Speak with the people who plan the gathering." and no part names the deadline or reads "decline"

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

### Requirement: Reminder replaces the link
For each recipient Adunata SHALL store a new secret in place of the old one and queue a reminder mail, all in one transaction, so the old link stops working.

#### Scenario: New secret with each reminder
- **WHEN** an organizer reminds a pending member
- **THEN** Adunata stores a new secret in place of the old one and queues a reminder mail in one transaction, so the old link stops working

### Requirement: Count of queued reminders
Adunata SHALL report how many reminders it queued.

#### Scenario: Count reported
- **WHEN** an organizer reminds the pending members
- **THEN** Adunata reports how many reminders it queued

### Requirement: No reminder for a closed gathering
Adunata SHALL refuse a reminder for a gathering that is cancelled or has ended.

#### Scenario: Reminder refused for a closed gathering
- **WHEN** an organizer sends a reminder for a gathering that is cancelled or has ended
- **THEN** Adunata refuses it

### Requirement: No reminder once the gathering has begun
Adunata SHALL refuse a reminder once the first day of the gathering has begun in the time zone of the instance, the same moment from which the link shows the response without a form, with status 422 and the error code `begun` on the field `gathering`.

#### Scenario: Reminder refused after the start
- **WHEN** the first day of a gathering has begun in the time zone of the instance and an organizer sends a reminder
- **THEN** Adunata refuses it with status 422 and the error code `begun` on the field `gathering`

### Requirement: Reminders leave no record
Adunata SHALL record no time of a reminder and SHALL allow a second reminder.

#### Scenario: Nothing recorded
- **WHEN** an organizer sends a reminder
- **THEN** Adunata records no time of the reminder

#### Scenario: Further reminder allowed
- **WHEN** an organizer has sent a reminder
- **THEN** Adunata allows a second reminder

### Requirement: Calendar file for every invited member
Every invited member SHALL receive the calendar file with these mails, whatever the member answered.

#### Scenario: File regardless of the answer
- **WHEN** Adunata queues one of these mails for an invited member
- **THEN** the mail carries the calendar file, whatever the member answered

### Requirement: Sentence about the calendar file in the mail
After the description of the gathering, or after the separator when it has none, both the plain text part and the HTML part of these mails SHALL say in the member's language that the attached file adds the gathering to a calendar and, while the gathering has not begun, that this does not answer the invitation yet. The sentence SHALL stand in muted text in the HTML part.

#### Scenario: Sentence after the link in both parts
- **WHEN** Adunata queues one of these mails for a member whose language is English to a gathering that has not begun
- **THEN** the plain text part and the HTML part each hold, after the description, "The attached file adds the gathering to your calendar. That does not answer the invitation yet."

### Requirement: Sentence about the calendar file after the gathering began
An invitation mail composed once the gathering has begun SHALL say only that the attached file adds the gathering to a calendar, because its link takes no response.

#### Scenario: Begun gathering in both parts
- **WHEN** Adunata queues an invitation mail for a member whose language is English to a gathering that has begun
- **THEN** the plain text part and the HTML part each hold, after the description, "The attached file adds the gathering to your calendar." in muted text in the HTML part, and no part holds "That does not answer the invitation yet."
