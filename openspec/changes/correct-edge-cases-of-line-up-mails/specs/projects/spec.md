# Spec Delta

## ADDED Requirements

### Requirement: Reminder of a project while an earlier mail has not arrived
When the newest mail of the project to a recipient of the reminder still waits in the outbox or failed, the mail that replaces it SHALL also name each gathering of the project that this mail named, that is neither cancelled nor ended and where the member stands. If the reminder alone would drop one of them, the member SHALL get the mail "Notify line-up" in place of the reminder, with these gatherings and the open ones by first day. The route and the notice SHALL count it as a reminder.

#### Scenario: Waiting notification with a begun gathering
- **WHEN** the mail "Notify line-up" to Clara names the begun gathering "Probe" and the open gathering "Konzert" and still waits, and an organizer reminds the line-up
- **THEN** Adunata answers with `{"count":1}`, and the only waiting mail of the project to Clara is a new mail "Notify line-up" that names "Probe" and "Konzert", with both in its calendar file and a link that opens the project

#### Scenario: Reminder to one member
- **WHEN** the same mail still waits and an organizer confirms "Send reminder" on the page of Clara
- **THEN** the only waiting mail of the project to Clara names "Probe" and "Konzert"

#### Scenario: Second reminder
- **WHEN** an organizer reminds the line-up twice while the mail server is down and the first mail of the project to Clara named "Probe" and "Konzert"
- **THEN** the only waiting mail of the project to Clara names "Probe" and "Konzert"

#### Scenario: Invitation of an asked member who joined by hand
- **WHEN** the invitation to the project for Mia names a begun and an open gathering and still waits, an organizer adds her to the line-up by hand and then reminds the line-up
- **THEN** the only waiting mail of the project to Mia is the mail "Notify line-up" and names both gatherings

#### Scenario: Failed notification
- **WHEN** the mail "Notify line-up" to Clara named the begun gathering "Probe" and the open gathering "Konzert" and failed, and an organizer reminds the line-up
- **THEN** the new mail to Clara names "Probe" and "Konzert"

### Requirement: Reminder of a project after an earlier mail that needs no repeat
When the newest mail of the project to the member was sent, or when the reminder names every gathering that has to be repeated, the member SHALL get the reminder with the open gatherings alone. A gathering that was cancelled, has ended or has left the project since, or where the member was taken out since, SHALL not be repeated.

#### Scenario: Notification was sent
- **WHEN** the mail "Notify line-up" to Clara named the begun gathering "Probe" and the open gathering "Konzert" and was sent, and an organizer reminds the line-up
- **THEN** Clara gets the reminder, which names only "Konzert"

#### Scenario: Older mail was sent
- **WHEN** a sent mail of the project named the begun gathering "Probe" to Clara, a reminder that names only "Konzert" waits and an organizer reminds the line-up again
- **THEN** the only waiting mail of the project to Clara is a reminder that names only "Konzert"

#### Scenario: Waiting notification with open gatherings only
- **WHEN** the waiting mail "Notify line-up" to Clara names two gatherings, both take responses and she answered neither, and an organizer reminds the line-up
- **THEN** the only waiting mail of the project to Clara is the reminder, which names both

#### Scenario: Gathering cancelled since
- **WHEN** the waiting mail "Notify line-up" to Clara names "Probe" and "Konzert", "Probe" is then cancelled and an organizer reminds the line-up
- **THEN** the only waiting mail of the project to Clara is the reminder, which names only "Konzert"

#### Scenario: Gathering left the project since
- **WHEN** the waiting mail "Notify line-up" to Clara names the begun gathering "Probe" and the open gathering "Konzert", "Probe" then leaves the project and an organizer reminds the line-up
- **THEN** the only waiting mail of the project to Clara is the reminder, which names only "Konzert"

### Requirement: Mail "Notify line-up" that names only begun gatherings
When every gathering that the mail "Notify line-up" names has begun, the mail SHALL ask for no answer. The button SHALL read "View gathering", in German "Treffen ansehen", and lead to the project. The mail SHALL hold no sentence before the button or the link. Its subject, the line of the span, the personal note and the rows SHALL stay as in every mail "Notify line-up". A gathering whose deadline passed and that has not begun SHALL not count as begun.

#### Scenario: English plain text with one begun gathering
- **WHEN** Adunata sends the mail "Notify line-up" of Weihnachtsoratorium 2027 to an English-speaking member and it names only a begun gathering
- **THEN** the plain text part holds the request of "Request of the mail "Notify line-up" that names only begun gatherings" and right after it the link, its row ends with "The gathering has begun.", and neither part holds "Tell us", "Answer now", "Answer with the button", "Answer through the link" or "That does not answer the invitation yet."

#### Scenario: German HTML part with two begun gatherings
- **WHEN** Adunata sends the mail to a German-speaking member and it names two begun gatherings
- **THEN** the button reads "View gathering", in German "Treffen ansehen", with `/project#<secret>`, and neither part holds "Tell us", in German "Sag uns", "Answer now", in German "Jetzt antworten", "Answer with the button", in German "Antworte über den Button", "Answer through the link", in German "Antworte über den Link", or "That does not answer the invitation yet.", in German "Damit hast du noch nicht geantwortet."

#### Scenario: One gathering has not begun
- **WHEN** the mail names a begun gathering and one that takes responses, and another time a begun gathering and one whose deadline passed
- **THEN** each time the request reads "you are in the line-up of {name}. Tell us for the gatherings below whether you come.", the button reads "Answer now" and the row of the begun gathering ends with "The gathering has begun."

### Requirement: Request of the mail "Notify line-up" that names only begun gatherings
With one begun gathering the request SHALL read "you are in the line-up of {name}. The gathering below has begun, so you can no longer respond through your personal link. Speak with the people who plan the project.", in German "du wirkst im Projekt {name} mit. Das Treffen unten hat begonnen. Über deinen persönlichen Link kannst du deshalb nicht mehr antworten. Sprich mit den Leuten, die das Projekt planen.".

#### Scenario: Several begun gatherings
- **WHEN** the mail names two begun gatherings of Weihnachtsoratorium 2027
- **THEN** the request reads "you are in the line-up of Weihnachtsoratorium 2027. The gatherings below have begun, so you can no longer respond through your personal link. Speak with the people who plan the project.", in German "du wirkst im Projekt Weihnachtsoratorium 2027 mit. Die Treffen unten haben begonnen. Über deinen persönlichen Link kannst du deshalb nicht mehr antworten. Sprich mit den Leuten, die das Projekt planen."

### Requirement: Preheader and calendar sentence of the mail "Notify line-up" that names only begun gatherings
With one begun gathering the preheader SHALL read `invitation-mail-preheader-begun` and the sentence about the calendar file `invitation-mail-calendar-begun`. With several the preheader SHALL read "The gatherings have begun. Responses are closed.", in German "Die Treffen haben begonnen. Antworten geht nicht mehr.", and the sentence "The attached file adds the gatherings to your calendar.", in German "Die angehängte Datei trägt die Treffen in deinen Kalender ein.".

#### Scenario: One begun gathering
- **WHEN** the mail names one begun gathering
- **THEN** the hidden preheader reads "The gathering has begun. Responses are closed.", in German "Das Treffen hat begonnen. Antworten geht nicht mehr.", and both parts hold "The attached file adds the gathering to your calendar.", in German "Die angehängte Datei trägt das Treffen in deinen Kalender ein."

#### Scenario: Two begun gatherings
- **WHEN** the mail names two begun gatherings
- **THEN** the hidden preheader reads "The gatherings have begun. Responses are closed." and both parts hold "The attached file adds the gatherings to your calendar."

### Requirement: Notified member without a link to the project in the section "Link to the project"
A member of the line-up who never had a link to the project and counts as notified in the project, as "Member notified in a project" defines, SHALL show "no link yet", in German "noch kein Link", in place of the state of the link.

#### Scenario: Notified by the invitation to one gathering
- **WHEN** an organizer opens the page of Ben, who got the invitation to the gathering "Probe" of the project, never had a link to the project and has no response at a gathering that takes responses
- **THEN** the section "Link to the project" reads "no link yet", not "not notified yet", and offers "Send reminder" and no "Send invitation"

#### Scenario: Notified only at an ended gathering
- **WHEN** Ben, without a link to the project, is notified only at an ended gathering of the project
- **THEN** the section reads "no link yet"

### Requirement: Reading the line-up again after a failed mail to the line-up
After a failed "Notify line-up" or "Remind line-up" the page of the project SHALL read the line-up again behind the open dialog, also when no answer arrives, apart from a status 404. The dialog SHALL stay open and show the text of the failure without waiting for this read. The buttons of the section "Line-up" and the count and names in the dialog SHALL then follow the new read.

#### Scenario: Further members join before the answer is lost
- **WHEN** the page offers "Notify line-up (3)", the server notifies the 3 members, its answer never arrives and another organizer has added 2 members who are not notified yet meanwhile
- **THEN** the dialog stays open with "Adunata did not answer. Try again in a moment." and names only these 2 members, and behind it the button reads "Notify line-up (2)"

#### Scenario: Answer to the reminder is lost
- **WHEN** an organizer sends the reminder to Ben and Clara, Clara answered her last open gathering meanwhile and the answer of the server never arrives
- **THEN** the dialog stays open with "Adunata did not answer. Try again in a moment." and names only Ben, and behind it the button reads "Remind line-up (1)"

#### Scenario: Read gets no answer
- **WHEN** the send fails with status 500 and the read of the line-up after it gets no answer
- **THEN** the dialog shows the text of the failure and "Back" closes it

#### Scenario: Project is gone
- **WHEN** the server answers the send with status 404
- **THEN** the dialog stays open with "This project no longer exists." and the page does not read the line-up again

### Requirement: Failed mail to the line-up that leaves no recipient
When the read after a failed send finds no recipient, the dialog SHALL stay open with its title, the text of the failure and "Back" alone, without the question, the names and the button that sends. "Back" SHALL have the focus. Behind the dialog the button that opened it SHALL be missing. When the dialog then closes, the focus SHALL be on the main heading of the page.

#### Scenario: Answer to the notification is lost
- **WHEN** an organizer confirms "Notify line-up (11)", the server notifies the 11 members, who all have an open gathering, and its answer never arrives
- **THEN** the dialog "Notify the line-up?" shows "Adunata did not answer. Try again in a moment." and offers only "Back", and once the organizer pressed "Back" the section offers "Remind line-up (11)" and no "Notify line-up" and the main heading has the focus

### Requirement: Nobody left to mail while the question to the line-up is open
When a read of the line-up finds no recipient while the dialog of "Notify line-up" or "Remind line-up" is open and shows no failure, the dialog SHALL keep its buttons and the question and the names of the last read that found a recipient, also during a send. The button that opened it SHALL be missing behind the dialog. When the organizer closes the dialog without a send, the focus SHALL be on the main heading of the page.

#### Scenario: Another organizer notified the line-up
- **WHEN** the dialog "Notify the line-up?" names 2 members, another organizer notifies both, the page reads the line-up again and the organizer presses "Notify"
- **THEN** the dialog names both members until the server answers, then closes, and "Nobody left to notify." holds the focus

#### Scenario: Recipients shrink before nobody is left
- **WHEN** the dialog "Notify the line-up?" names 3 members, a read of the line-up finds 2 of them and a later read finds none
- **THEN** the dialog names the 2 members and its question counts 2

## MODIFIED Requirements

### Requirement: Route that reminds the line-up of a project
`POST /api/projects/{id}/reminders` with the body `{}` SHALL queue one mail for every recipient of the reminder of the project in one transaction and answer 201 with `{"count": n}`, the number of queued mails. The mail SHALL be the reminder of the project, or the mail "Notify line-up" where "Reminder of a project while an earlier mail has not arrived" puts it in place of the reminder. The body MAY hold `memberIds`, and then the route SHALL remind only the recipients among those members. With nobody to remind it SHALL queue nothing and answer 201 with `{"count": 0}`. It SHALL answer 401 without an organizer session and 404 for an unknown project.

#### Scenario: Nobody to remind
- **WHEN** an organizer sends `POST /api/projects/{id}/reminders` with `{}` for a project whose line-up has answered every gathering that takes responses
- **THEN** Adunata answers with status 201 and `{"count":0}` and the outbox of mails holds no new mail

#### Scenario: One member
- **WHEN** an organizer sends `POST /api/projects/{id}/reminders` with `{"memberIds":[<Ben>]}` and both Ben and Clara are recipients
- **THEN** Adunata answers with status 201 and `{"count":1}` and the outbox holds one new mail, to Ben

#### Scenario: Without a session
- **WHEN** the request comes without a valid organizer session
- **THEN** Adunata answers with status 401 and queues no mail

### Requirement: Notification or reminder of a project
No member SHALL be a recipient of the notification and of the reminder of the same project at the same time. The button "Notify line-up", its dialog, its notice, "Send invitation" on the page of a member and the route that notifies the line-up SHALL all follow "Recipients of the notification of a project". The mail "Notify line-up" SHALL go to these recipients and to the recipients of the reminder for whom "Reminder of a project while an earlier mail has not arrived" puts it in place of the reminder.

#### Scenario: Line-up with both kinds
- **WHEN** a project has one upcoming gathering that takes responses, 3 members of the line-up who are not notified yet and 2 notified members without a response
- **THEN** the section "Line-up" offers "Notify line-up (3)" and "Remind line-up (2)", and the two dialogs name different members

#### Scenario: Notified members become recipients of the reminder
- **WHEN** an organizer sends the notification to these 3 members
- **THEN** "Notify line-up" is missing and the button of the reminder reads "Remind line-up (5)"

### Requirement: Member of the line-up without a link to the project in the section "Link to the project"
A member of the line-up who never had a link to the project and does not count as notified in the project, as "Member notified in a project" defines, SHALL show `notify-not-notified`, "not notified yet", in German "noch nicht benachrichtigt", in place of the state of the link, as the page of an invitation that is not notified does.

#### Scenario: Member of the line-up added by hand
- **WHEN** an organizer opens the page of Ben, whom an organizer added to the line-up by hand, who never had a link to the project, is notified at none of its gatherings and stands at no gathering that is neither cancelled nor ended
- **THEN** the section "Link to the project" reads "not notified yet" and offers none of "Revoke link", "Invite again", "Send invitation" and "Send reminder"

#### Scenario: Member added by hand with an open gathering
- **WHEN** Ben, added by hand, without a link to the project and notified at none of its gatherings, has no response at a gathering that takes responses
- **THEN** the section reads "not notified yet" and offers "Send invitation" and no "Revoke link"

### Requirement: Gatherings the reminder of a project names
The reminder SHALL name the open gatherings of its member and no other gathering, ordered by first day. "Reminder of a project while an earlier mail has not arrived" says when the member gets another mail in its place. Its calendar file SHALL hold one `VEVENT` per named gathering, as "Calendar file of the mail of a project" and "Time zones in the calendar file of the mail of a project" describe. After the reminder is queued each invitation of the member at a named gathering SHALL be notified, as a mail of the project notifies, so "not notified yet" disappears there.

#### Scenario: Only open gatherings
- **WHEN** Ben stands at "Probe", without a response, at "Konzert", with the response Yes, and at "Stimmprobe", without a response but cancelled, and an organizer reminds the line-up
- **THEN** Ben's reminder names only "Probe" and its calendar file holds one `VEVENT` with the `UID` of "Probe"

#### Scenario: Notified afterwards
- **WHEN** Ben is notified at "Konzert", his invitation at "Probe" is not notified yet and an organizer reminds the line-up
- **THEN** the invitation at "Probe" is notified with an active personal link and the overview of "Probe" no longer shows "not notified yet" for Ben

### Requirement: Gatherings the mail "Notify line-up" names
The mail "Notify line-up" SHALL name the gatherings that "Gatherings a mail of the project names" gives, so each gathering of the project that has neither ended nor been cancelled and where the member is not taken out, by first day. When "Reminder of a project while an earlier mail has not arrived" puts it in place of a reminder, it SHALL name only the gatherings that this requirement gives. Its calendar file SHALL hold one `VEVENT` per named gathering, as "Calendar file of the mail of a project" describes.

#### Scenario: Gatherings of the mail
- **WHEN** a project has an ended, a cancelled, a begun and two upcoming gatherings, Ben is taken out at one of the upcoming ones, and an organizer notifies the line-up
- **THEN** the mail to Ben names the begun gathering and the other upcoming one, its calendar file `gathering.ics` holds these two as `VEVENT`, and Ben stays not notified at the gathering where he is taken out

### Requirement: Preheader and request of the mail "Notify line-up"
While one or more gatherings that the mail names have not begun, the preheader SHALL be the one of "Preheader of the reminder of a project". The request SHALL then read "you are in the line-up of {name}. Tell us for the gatherings below whether you come.", in German "du wirkst im Projekt {name} mit. Sag uns zu den Treffen unten, ob du kommst.".

#### Scenario: Preheader with two gatherings
- **WHEN** Adunata sends the mail "Notify line-up" naming "Probenwochenende Frühjahr" and "Generalprobe"
- **THEN** the hidden preheader reads "Tell us whether you come to Probenwochenende Frühjahr and Generalprobe.", in German "Sag uns zu den Treffen Probenwochenende Frühjahr und Generalprobe, ob du kommst.", and the plain text part does not hold it

### Requirement: Parts of the mail "Notify line-up"
Both parts of the mail "Notify line-up" SHALL follow the order of the mail of a project. While one or more gatherings that the mail names have not begun, in place of the sentence about joining the HTML part SHALL hold the sentence of "Sentence before the button of the reminder of a project" and the plain text part the one of "Sentence before the link of the reminder of a project".

#### Scenario: English plain text with two gatherings
- **WHEN** Adunata sends the mail "Notify line-up" of Weihnachtsoratorium 2027 to the English-speaking member Mehmet on an instance without the name of the ensemble and without a contact mail address, naming "Probenwochenende Frühjahr" in Kloster Drübeck from Friday, March 12 to Sunday, March 14, 2027 with the last day to answer February 25, 2027 and "Generalprobe" in St. Sylvestri on Friday, December 17, 2027 with the last day to answer December 1, 2027
- **THEN** the plain text part reads, line by line: "Weihnachtsoratorium 2027", "March 12 – December 17, 2027, 2 gatherings", "", "Hello Mehmet,", "", "you are in the line-up of Weihnachtsoratorium 2027. Tell us for the gatherings below whether you come.", "", "Answer through the link. A reply to this mail does not reach Adunata.", "", "https://<public URL>/project#<secret>", "", "This link is personal. Please do not forward this mail, because it works without a password.", "", "---", "", "Kloster Drübeck, March 2027", "Probenwochenende Frühjahr", "Friday, March 12 to Sunday, March 14, 2027", "Answers until the end of February 25, 2027", "", "St. Sylvestri, December 2027", "Generalprobe", "Friday, December 17, 2027", "Answers until the end of December 1, 2027", "", "The attached file adds the gatherings to your calendar. That does not answer the invitation yet.", followed by the footer

#### Scenario: Order of the HTML part
- **WHEN** Adunata sends the same mail on an instance with the name of the ensemble
- **THEN** the HTML part holds, in this order, the hidden preheader, the name of the project in the only `h1`, the line of the span, the greeting, the request, "Answer with the button. A reply to this mail does not arrive.", the button "Answer now" with `/project#<secret>`, the personal note, an `hr`, the two gatherings by first day and the sentence about the calendar file

### Requirement: Sentence about the calendar file in the mail of a project
The sentence about the calendar file SHALL be one catalog text with a selector on the number of named gatherings: with one gathering it SHALL read as `invitation-mail-calendar`, with several "The attached file adds the gatherings to your calendar. That does not answer the invitation yet.", in German "Die angehängte Datei trägt die Treffen in deinen Kalender ein. Damit hast du noch nicht geantwortet." The mail about a single gathering SHALL keep `invitation-mail-calendar`. A mail "Notify line-up" that names only begun gatherings SHALL hold the sentence of "Preheader and calendar sentence of the mail "Notify line-up" that names only begun gatherings" instead.

#### Scenario: Sentence with one gathering
- **WHEN** Adunata sends the mail of a project with one named gathering in English
- **THEN** the sentence about the calendar file reads "The attached file adds the gathering to your calendar. That does not answer the invitation yet."
