## MODIFIED Requirements

### Requirement: HTML part of the invitation mail
The HTML part of the invitation mail SHALL show, in this order, the head of a mail about a gathering, the greeting, the request to answer with the last day to answer, the button "Jetzt antworten" with the personal link, the note "Dieser Link ist persönlich." followed by the request not to forward the mail, a separator, the description of the gathering when it has one and the sentence about the calendar file. Once the gathering has begun, the sentence for a begun gathering of "Last day to answer in mails" SHALL take the place of the request to answer and the button SHALL read "Treffen ansehen" in German and "View gathering" in English, still with the personal link as its target.

#### Scenario: Head and button of the HTML part
- **WHEN** Adunata invites a member whose language is German to the gathering "Probenwochenende" at Kloster Drübeck from Friday 12 to Sunday 14 March 2027
- **THEN** the HTML part shows "Kloster Drübeck, März 2027" in italics, then "Probenwochenende" as a heading, then a day strip with the cells "Fr 12.", "Sa 13." and "So 14.", then "Freitag, 12. bis Sonntag, 14. März 2027", and it holds a link with the label "Jetzt antworten" whose target is the personal link

#### Scenario: Button once the gathering has begun
- **WHEN** a gathering has begun and has not ended and an organizer invites a member whose language is German or resends an invitation to them
- **THEN** the HTML part holds a link with the label "Treffen ansehen" whose target is the personal link and holds no "Jetzt antworten"

#### Scenario: English button once the gathering has begun
- **WHEN** a gathering has begun and has not ended and an organizer invites a member whose language is English
- **THEN** the HTML part holds a link with the label "View gathering" whose target is the personal link and holds no "Answer now"

#### Scenario: Note about the link
- **WHEN** Adunata queues an invitation mail for a member whose language is German
- **THEN** both parts hold "Dieser Link ist persönlich. Bitte leite diese Mail nicht weiter, denn er funktioniert ohne Passwort."

#### Scenario: Without a description
- **WHEN** Adunata invites a member to a gathering without a description
- **THEN** the separator is followed only by the sentence about the calendar file

#### Scenario: Entered values in the head
- **WHEN** an organizer names a gathering `<b>Probe</b>` at the place `<i>Saal</i>` and Adunata sends the invitation
- **THEN** the heading and the place line of the HTML part show the text as written and the HTML part holds no `<b>` or `<i>` element from it

### Requirement: Last day to answer in mails
When the gathering has a deadline, the invitation mail and the reminder mail SHALL name the last day to answer as a single date in the member's language, as the last day included: "bis einschließlich" in German and "by the end of" in English, like the response page. An invitation mail sent after the deadline has passed SHALL instead say that the deadline passed on that day and that the member can still decline through the link. Without a deadline both mails SHALL name no last day. An invitation mail composed once the gathering has begun SHALL instead, with or without a deadline, say in German "das Treffen hat begonnen. Über deinen persönlichen Link kannst du deshalb nicht mehr antworten. Sprich mit den Leuten, die das Treffen planen." and in English "the gathering has begun, so you can no longer respond through your personal link. Speak with the people who plan the gathering." This sentence wins over the sentence for a passed deadline.

#### Scenario: Invitation with a deadline
- **WHEN** Adunata invites a member whose language is German to a gathering with the first day 14 March 2027 and a deadline of 7 days before 7 March 2027
- **THEN** both parts of the mail read "Bitte antworte bis einschließlich 6. März 2027." and no part reads "bis zum"

#### Scenario: Reminder with a deadline
- **WHEN** Adunata reminds a member whose language is English for the same gathering
- **THEN** the mail names `March 6, 2027` as the last day to answer with "by the end of"

#### Scenario: Invitation after the deadline
- **WHEN** Adunata invites a member to a gathering whose deadline has passed and which has not begun
- **THEN** the mail says that the deadline passed on the last day to answer and that the member can still decline through the link, holds no request "ob und wann du kommst" and still shows the button

#### Scenario: No deadline
- **WHEN** Adunata invites a member to a gathering without a deadline
- **THEN** the mail names no last day to answer

#### Scenario: Begun gathering without a deadline
- **WHEN** a gathering without a deadline has begun and has not ended and an organizer invites a member whose language is German
- **THEN** both parts of the mail read "das Treffen hat begonnen. Über deinen persönlichen Link kannst du deshalb nicht mehr antworten. Sprich mit den Leuten, die das Treffen planen." and no part reads "ob und wann du kommst"

#### Scenario: Begun gathering with a passed deadline
- **WHEN** a gathering whose deadline has passed has begun and has not ended and an organizer resends an invitation to a member whose language is English
- **THEN** both parts of the mail read "the gathering has begun, so you can no longer respond through your personal link. Speak with the people who plan the gathering." and no part names the deadline or reads "decline"
