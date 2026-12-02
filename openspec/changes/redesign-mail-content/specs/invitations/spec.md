## MODIFIED Requirements

### Requirement: Invitation mail
The invitation mail SHALL name the gathering, its location and its span and SHALL contain the member's personal link. Its subject SHALL name the title and the span of the gathering, separated by a comma. It SHALL be written in the member's language. It SHALL link the privacy notice and the imprint when the operator configured them, inside the surface after the content. Its HTML part SHALL show, in this order, the head of a mail about a gathering, the greeting, the request to answer with the last day to answer, the button "Jetzt antworten" with the personal link, the note "Dieser Link ist persönlich." followed by the request not to forward the mail, a separator, the description of the gathering when it has one and the sentence about the calendar file. Its plain text part SHALL carry the same content in the same order, opening with the place line, the title and the full date on their own lines and showing the full personal link where the HTML part shows the button.

#### Scenario: Mail content
- **WHEN** Adunata sends an invitation to a member whose language is German
- **THEN** the mail is in German and contains the title, location, span and personal link of the gathering

#### Scenario: Subject names title and span
- **WHEN** Adunata sends an invitation for the gathering "Probenwochenende" from 12 to 14 March 2027 to a member whose language is German
- **THEN** the subject of the mail is `Einladung: Probenwochenende, 12.–14. März 2027`

#### Scenario: Head and button of the HTML part
- **WHEN** Adunata invites a member whose language is German to the gathering "Probenwochenende" at Kloster Drübeck from Friday 12 to Sunday 14 March 2027
- **THEN** the HTML part shows "Kloster Drübeck, März 2027" in italics, then "Probenwochenende" as a heading, then a day strip with the cells "Fr 12.", "Sa 13." and "So 14.", then "Freitag, 12. bis Sonntag, 14. März 2027", and it holds a link with the label "Jetzt antworten" whose target is the personal link

#### Scenario: Note about the link
- **WHEN** Adunata queues an invitation mail for a member whose language is German
- **THEN** both parts hold "Dieser Link ist persönlich. Bitte leite diese Mail nicht weiter, denn er funktioniert ohne Passwort."

#### Scenario: Plain text part
- **WHEN** Adunata queues the invitation mail of the scenario "Head and button of the HTML part"
- **THEN** the plain text part starts with the lines "Kloster Drübeck, März 2027", "Probenwochenende" and "Freitag, 12. bis Sonntag, 14. März 2027" and holds the full personal link on a line of its own

#### Scenario: Without a description
- **WHEN** Adunata invites a member to a gathering without a description
- **THEN** the separator is followed only by the sentence about the calendar file

#### Scenario: Entered values in the head
- **WHEN** an organizer names a gathering `<b>Probe</b>` at the location `<i>Saal</i>` and Adunata sends the invitation
- **THEN** the heading and the place line of the HTML part show the text as written and the HTML part holds no `<b>` or `<i>` element from it

### Requirement: Reminder mail
The reminder mail SHALL be written in the member's language. Its subject SHALL start with `Erinnerung:` in German and `Reminder:` in English and then name the title and the span of the gathering, separated by a comma, as the invitation does. Its body SHALL follow the invitation mail, with the head of a mail about a gathering, the new personal link as the button "Jetzt antworten" and the links to the privacy notice and the imprint when the operator configured them. In place of the request to answer it SHALL say that no answer has arrived yet, with the last day to answer when there is one, and that a reply to the mail does not reach Adunata.

#### Scenario: Subject of a German reminder
- **WHEN** Adunata reminds a member whose language is German for the gathering "Probenwochenende" from 12 to 14 March 2027
- **THEN** the subject of the mail is `Erinnerung: Probenwochenende, 12.–14. März 2027`

#### Scenario: Subject of an English reminder
- **WHEN** Adunata reminds a member whose language is English for the same gathering
- **THEN** the subject of the mail starts with `Reminder: Probenwochenende, `

#### Scenario: Reminder content
- **WHEN** Adunata reminds a member and the operator configured a privacy notice and an imprint
- **THEN** the mail says that no answer has arrived yet and contains the title, location, span, the new personal link and both legal links

#### Scenario: Reply by mail
- **WHEN** Adunata reminds a member whose language is German
- **THEN** the HTML part holds "Antworte über den Knopf. Eine Antwort auf diese Mail kommt bei Adunata nicht an." and the plain text part holds "Antworte über den Link. Eine Antwort auf diese Mail kommt bei Adunata nicht an."

#### Scenario: Reminder without a deadline
- **WHEN** Adunata reminds a member whose language is German for a gathering without a deadline
- **THEN** the sentence after the greeting reads "von dir ist noch keine Antwort eingegangen."

### Requirement: Last day to answer in mails
When the gathering has a deadline, the invitation mail and the reminder mail SHALL name the last day to answer as a single date in the member's language, as the last day included: "bis einschließlich" in German and "by the end of" in English, like the response page. An invitation mail sent after the deadline has passed SHALL instead say that the deadline passed on that day and that the member can still decline through the link. Without a deadline both mails SHALL name no last day.

#### Scenario: Invitation with a deadline
- **WHEN** Adunata invites a member whose language is German to a gathering with the first day 14 March 2027 and a deadline of 7 days before 7 March 2027
- **THEN** both parts of the mail read "Bitte antworte bis einschließlich 6. März 2027." and no part reads "bis zum"

#### Scenario: Reminder with a deadline
- **WHEN** Adunata reminds a member whose language is English for the same gathering
- **THEN** the mail names `March 6, 2027` as the last day to answer with "by the end of"

#### Scenario: Invitation after the deadline
- **WHEN** Adunata invites a member to a gathering whose deadline has passed
- **THEN** the mail says that the deadline passed on the last day to answer and that the member can still decline through the link, holds no request "ob und wann du kommst" and still shows the button

#### Scenario: No deadline
- **WHEN** Adunata invites a member to a gathering without a deadline
- **THEN** the mail names no last day to answer

### Requirement: Calendar file with invitation and reminder
The invitation mail, a resent invitation mail and the reminder mail SHALL carry the calendar file of the gathering as the attachment `gathering.ics`. The file SHALL be the one the response page offers, built the same way, and SHALL show the gathering as it is in the transaction that queues the mail.

#### Scenario: Invitation carries the file
- **WHEN** an organizer invites a member to a gathering that was changed twice
- **THEN** the queued mail carries a calendar file that equals the file the response page would serve for that gathering at that moment, with `SEQUENCE:2`, `STATUS:CONFIRMED` and no `METHOD`, `ORGANIZER` or `ATTENDEE`

#### Scenario: Reminder to a pending member
- **WHEN** an organizer reminds a member who has not answered
- **THEN** the reminder mail carries the calendar file of the gathering, although the response page offers that member no file

#### Scenario: Sentence next to the link
- **WHEN** Adunata queues an invitation mail for a member whose language is German
- **THEN** the plain text part and the HTML part each hold, after the description, "Die angehängte Datei trägt das Treffen in deinen Kalender ein. Damit hast du noch nicht geantwortet."

#### Scenario: Resent invitation
- **WHEN** an organizer resends an invitation
- **THEN** the new mail carries the calendar file of the gathering as it is at that moment

### Requirement: Sentence about the calendar file in the mail
After the description of the gathering, or after the separator when it has none, both the plain text part and the HTML part of these mails SHALL say in the member's language that the attached file adds the gathering to a calendar and that this does not answer the invitation yet. The sentence SHALL stand in muted text in the HTML part.

#### Scenario: Sentence after the link in both parts
- **WHEN** Adunata queues one of these mails for a member whose language is English
- **THEN** the plain text part and the HTML part each hold, after the description, "The attached file adds the gathering to your calendar. That does not answer the invitation yet."
