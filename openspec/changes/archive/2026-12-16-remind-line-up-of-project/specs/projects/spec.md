## ADDED Requirements

### Requirement: Recipients of the reminder of a project
The reminder of a project SHALL go to each active member of the line-up of the project who stands at one or more open gatherings of the project. An open gathering of a member SHALL be a gathering of the project that takes responses, as "Gatherings that take responses" defines, where the member has an invitation that is not taken out and has no response. A tentative response SHALL count as a response. An inactive member of the line-up and an asked member SHALL never receive it.

#### Scenario: Who counts
- **WHEN** the line-up of a project with one upcoming gathering that takes responses holds Anna, who answered Yes, Ben, who has no response and is not notified yet, Clara, who has no response and whose link to the project is revoked, Dora, who has no response and is inactive, and Emil, who has no response and is taken out at the gathering, and Mia is asked for the project
- **THEN** the reminder of the project goes to Ben and Clara only

#### Scenario: Gatherings that take no responses
- **WHEN** a member of the line-up has no response at a cancelled gathering, at a begun gathering and at a gathering whose deadline passed, and at no other gathering of the project
- **THEN** the member receives no reminder of the project

### Requirement: One rule for the reminder of a project
A recipient SHALL count whether or not the invitation is notified, whether the link to the project is active, revoked or missing and whether a mail of the project ever reached the member. The button "Remind line-up", its dialog, the notice after sending, "Resend" and the mail SHALL all follow the rule of "Recipients of the reminder of a project".

#### Scenario: Same count everywhere
- **WHEN** a project has the recipients Ben, who is not notified yet, and Clara, whose link is revoked, besides an inactive and an asked member, and an organizer sends the reminder from the dialog
- **THEN** the button reads "Remind line-up (2)", the dialog names Ben and Clara, the outbox holds two new mails, to Ben and Clara, and the notice reads "2 reminders sent."

### Requirement: Route that reminds the line-up of a project
`POST /api/projects/{id}/reminders` with the body `{}` SHALL queue the reminder of the project for every recipient in one transaction and answer 201 with `{"count": n}`, the number of queued reminders. The body MAY hold `memberIds`, and then the route SHALL remind only the recipients among those members. With nobody to remind it SHALL queue nothing and answer 201 with `{"count": 0}`. It SHALL answer 401 without an organizer session and 404 for an unknown project.

#### Scenario: Nobody to remind
- **WHEN** an organizer sends `POST /api/projects/{id}/reminders` with `{}` for a project whose line-up has answered every gathering that takes responses
- **THEN** Adunata answers with status 201 and `{"count":0}` and the outbox of mails holds no new mail

#### Scenario: One member
- **WHEN** an organizer sends `POST /api/projects/{id}/reminders` with `{"memberIds":[<Ben>]}` and both Ben and Clara are recipients
- **THEN** Adunata answers with status 201 and `{"count":1}` and the outbox holds one new mail, to Ben

#### Scenario: Without a session
- **WHEN** the request comes without a valid organizer session
- **THEN** Adunata answers with status 401 and queues no mail

### Requirement: The reminder of a project replaces the link
Each reminder of a project SHALL store the hash of a new secret of the link of its member to the project in place of the old one, in the transaction that queues the mail. A member of the line-up without a link SHALL get one. The old link and every old link to a gathering that became a link of the member to the project SHALL stop working, and a revoked link SHALL be replaced by a working one.

#### Scenario: Old link stops working
- **WHEN** Clara holds a working link to the project and an organizer reminds the line-up
- **THEN** her old link opens the page of an invalid link and the link in the reminder opens the project

#### Scenario: Revoked link works again
- **WHEN** the link of Clara to the project was revoked and an organizer reminds the line-up
- **THEN** the link in the reminder opens the project and the section "Link to the project" of her page reads "link works, mail waiting" or "link works, mail sent"

### Requirement: The reminder of a project asks nobody
The reminder SHALL never make a member asked. It SHALL be no mail of the project in the sense of "Asking a member of a project", "Mail kind of a member invited to a project" and "Gatherings a mail of the project names", also where it is the first mail of the project to its member.

#### Scenario: Member added by hand
- **WHEN** Ben was added to the line-up by hand, never had a link to the project and an organizer reminds the line-up
- **THEN** Ben has a working link to the project, stays in the line-up and is not listed in the section "Asked"

### Requirement: Gatherings the reminder of a project names
The reminder SHALL name the open gatherings of its member and no other gathering, ordered by first day. Its calendar file SHALL hold one `VEVENT` per named gathering, as "Calendar file of the mail of a project" describes. After the reminder is queued each invitation of the member at a named gathering SHALL be notified, as a mail of the project notifies, so "not notified yet" disappears there.

#### Scenario: Only open gatherings
- **WHEN** Ben stands at "Probe", without a response, at "Konzert", with the response Yes, and at "Stimmprobe", without a response but cancelled, and an organizer reminds the line-up
- **THEN** Ben's reminder names only "Probe" and its calendar file holds one `VEVENT` with the `UID` of "Probe"

#### Scenario: Notified afterwards
- **WHEN** Ben's invitation at "Probe" is not notified yet and an organizer reminds the line-up
- **THEN** the invitation at "Probe" is notified with an active personal link and the overview of "Probe" no longer shows "not notified yet" for Ben

### Requirement: Mail of the reminder of a project
The reminder SHALL go to its member in the language of the member. Its subject SHALL read "Your gatherings in {name}: {count} open", in German "Deine Treffen in {name}: {count} offen", and with one named gathering "Your gatherings in {name}: one open", in German "Deine Treffen in {name}: eines offen".

#### Scenario: Subjects
- **WHEN** Adunata sends the reminder of Weihnachtsoratorium 2027 with one, two and three named gatherings to an English-speaking and to a German-speaking member
- **THEN** the subjects read "Your gatherings in Weihnachtsoratorium 2027: one open", "Your gatherings in Weihnachtsoratorium 2027: 2 open" and "Your gatherings in Weihnachtsoratorium 2027: 3 open", in German "Deine Treffen in Weihnachtsoratorium 2027: eines offen", "Deine Treffen in Weihnachtsoratorium 2027: 2 offen" and "Deine Treffen in Weihnachtsoratorium 2027: 3 offen"

### Requirement: Content left out of the reminder of a project
The reminder SHALL hold no description of the project, no place and no day strip in its head. It SHALL say "Maybe" and "take part" and never "tentative". No part of it SHALL say that the member was asked before or that an answer is still missing.

#### Scenario: No description
- **WHEN** Adunata sends the reminder of a project with a description
- **THEN** neither part of the mail holds the description and the HTML part holds no day strip

### Requirement: Preheader of the reminder of a project
The preheader SHALL read "Tell us whether you come to {titles}.", in German "Sag uns zu {titles}, ob du kommst.". `{titles}` SHALL name the title of one named gathering, the titles of two joined by "and", in German "und", and from three on the first title followed by "and {count} more gatherings", in German "und {count} weiteren Treffen", where `{count}` counts the other named gatherings.

#### Scenario: Titles for one, two and three gatherings
- **WHEN** Adunata sends the reminder naming "Probenwochenende Frühjahr", then "Probenwochenende Frühjahr" and "Generalprobe", then those two and "Konzert", in this order
- **THEN** the hidden preheader reads "Tell us whether you come to Probenwochenende Frühjahr.", "Tell us whether you come to Probenwochenende Frühjahr and Generalprobe." and "Tell us whether you come to Probenwochenende Frühjahr and 2 more gatherings.", in German "Sag uns zu Probenwochenende Frühjahr, ob du kommst.", "Sag uns zu Probenwochenende Frühjahr und Generalprobe, ob du kommst." and "Sag uns zu Probenwochenende Frühjahr und 2 weiteren Treffen, ob du kommst.", and the plain text part holds none of them

### Requirement: Head and request of the reminder of a project
Below the name of the project the reminder SHALL show in muted text the line "{count} open gatherings", in German "{count} offene Treffen", or with one gathering "one open gathering", in German "ein offenes Treffen", without a span. The request after the greeting `invitation-mail-greeting` SHALL read "you are in the line-up of {name}. Tell us for the gatherings below whether you come.", in German "du wirkst bei {name} mit. Sag uns zu den Treffen unten, ob du kommst.".

#### Scenario: Line below the name with one gathering
- **WHEN** Adunata sends the reminder naming one gathering to a German-speaking member
- **THEN** the line below the name of the project reads "one open gathering", in German "ein offenes Treffen"

### Requirement: HTML part of the reminder of a project
The HTML part SHALL show top down the hidden preheader, the frame with the name of the ensemble above the card, the name of the project as the only `h1`, the line below it, the greeting, the request, the sentence before the button and the button `invitation-mail-button` with the new link to the project, with spacing as in the mail of a project.

#### Scenario: Order of the HTML part with the name of the ensemble
- **WHEN** Adunata sends the reminder of Weihnachtsoratorium 2027 naming two gatherings to the English-speaking member Mehmet on an instance with the name of the ensemble
- **THEN** the HTML part holds, in this order, the hidden preheader, the name of the ensemble, "Weihnachtsoratorium 2027" in the only `h1`, "2 open gatherings", "Hello Mehmet,", "you are in the line-up of Weihnachtsoratorium 2027. Tell us for the gatherings below whether you come.", "Answer with the button. A reply to this mail does not arrive." and the button "Answer now" with `/project#<secret>`

### Requirement: HTML part of the reminder of a project below the button
Below the button the HTML part SHALL show `invitation-mail-personal` in muted text, the rule, the rows of the named gatherings, the calendar sentence of a project in muted text and the footer, with rows and spacing as in the mail of a project.

#### Scenario: Order below the button
- **WHEN** Adunata sends the reminder of Weihnachtsoratorium 2027 naming two gatherings
- **THEN** the button is followed, in this order, by the personal note, an `hr`, the two gatherings by first day with their titles in 18 px inside a `strong` and "The attached file adds the gatherings to your calendar. That does not answer the invitation yet."

### Requirement: Sentence before the button of the reminder of a project
The sentence before the button SHALL be `reminder-mail-reply-button`, or `reminder-mail-reply-button-ensemble` when the operator set the name of the ensemble.

#### Scenario: Without the name of the ensemble
- **WHEN** Adunata sends the reminder on an instance without the name of the ensemble
- **THEN** the sentence before the button reads "Answer with the button. A reply to this mail does not reach Adunata."

### Requirement: Plain text part of the reminder of a project
The plain text part SHALL follow the order of the HTML part without the preheader, with the full link in place of the button, a line `---` in place of the rule and the blocks of the gatherings of the mail of a project. The sentence before the link SHALL be `reminder-mail-reply-link`, or `reminder-mail-reply-link-ensemble` when the operator set the name of the ensemble. The name of the ensemble SHALL start the part as `mail-delivery` requires for every mail.

#### Scenario: English plain text with one gathering
- **WHEN** Adunata sends the reminder of Weihnachtsoratorium 2027 naming only "Generalprobe" in St. Sylvestri on Friday, December 17, 2027 with the last day to answer December 1, 2027 to the English-speaking member Clara on an instance without the name of the ensemble
- **THEN** the plain text part reads, line by line: "Weihnachtsoratorium 2027", "one open gathering", "", "Hello Clara,", "", "you are in the line-up of Weihnachtsoratorium 2027. Tell us for the gatherings below whether you come.", "", "Answer through the link. A reply to this mail does not reach Adunata.", "", "https://<public URL>/project#<secret>", "", "This link is personal. Please do not forward this mail, because it works without a password.", "", "---", "", "St. Sylvestri, December 2027", "Generalprobe", "Friday, December 17, 2027", "Answers until the end of December 1, 2027", "", "The attached file adds the gathering to your calendar. That does not answer the invitation yet.", followed by the footer

#### Scenario: German plain text with the name of the ensemble
- **WHEN** Adunata sends the same reminder to a German-speaking member on an instance with the name of the ensemble
- **THEN** the plain text part starts with the name of the ensemble and an empty line, then holds "Weihnachtsoratorium 2027", "one open gathering", in German "ein offenes Treffen", the request in German and "Answer through the link. A reply to this mail does not arrive.", in German "Antworte über den Link. Eine Antwort auf diese Mail kommt nicht an.", before the link

### Requirement: Action "Remind line-up" in the section "Line-up"
While the project has a recipient of the reminder, the section "Line-up" SHALL offer "Remind line-up ({count})", in German "Mitwirkende erinnern ({count})", with the variant `outline`, where `{count}` counts the recipients and is part of the accessible name of the button. Without a recipient the button SHALL be missing.

#### Scenario: Button with its count
- **WHEN** an organizer opens the page of a project with 11 recipients of the reminder
- **THEN** the section "Line-up" shows a button whose accessible name is "Remind line-up (11)"

#### Scenario: No recipient
- **WHEN** every member of the line-up has answered every gathering that takes responses or is inactive
- **THEN** the section "Line-up" shows no button "Remind line-up"

### Requirement: Dialog "Remind the line-up?"
"Remind line-up" SHALL open a `Dialog` with a focus trap, closing on Escape and, when it closes without a successful send, returning the focus to the button. On opening, the focus SHALL rest on "Back", so Enter sends nothing. The title SHALL read "Remind the line-up?", in German "Mitwirkende erinnern?". The buttons SHALL be `overview-remind-back` and `overview-remind-send`. When sending fails the dialog SHALL stay open and show `error-unexpected` in its region with `role="alert"`.

#### Scenario: One recipient
- **WHEN** an organizer presses "Remind line-up (1)" with the recipient Ben Adler
- **THEN** the dialog shows "Remind the line-up?", "One member of the line-up receives a new link to the project. Their old link stops working then.", "Ben Adler", and "Back" holds the focus

#### Scenario: Failed send
- **WHEN** the server answers the reminder with status 500
- **THEN** the dialog stays open and shows "Something went wrong. Try again." in its region with `role="alert"`

### Requirement: Closing the dialog "Remind the line-up?" during the send
Closing the dialog with Escape, "Back" or a click outside it while the send is still running SHALL return the focus to the button and SHALL NOT stop the send, so the notice appears and takes the focus once the send succeeds. While the send is running the button SHALL stay `aria-disabled` and open no dialog.

#### Scenario: Closing during the send
- **WHEN** an organizer presses "Send reminders" and then Escape before the server answers
- **THEN** the dialog closes and the focus returns to "Remind line-up", and once the server answers with status 201 the notice appears and holds the focus

### Requirement: Text and names of the dialog "Remind the line-up?"
The text SHALL read "{count} members of the line-up receive a new link to the project. Their old link stops working then.", in German "{count} Mitwirkende bekommen einen neuen Link zum Projekt. Ihr alter Link funktioniert dann nicht mehr.", and with one recipient "One member of the line-up receives a new link to the project. Their old link stops working then.", in German "Ein Mitwirkender bekommt einen neuen Link zum Projekt. Sein alter Link funktioniert dann nicht mehr.".

#### Scenario: Eleven recipients
- **WHEN** the dialog opens with 11 recipients
- **THEN** its text reads "11 members of the line-up receive a new link to the project. Their old link stops working then."

### Requirement: Names in the dialog "Remind the line-up?"
Below its text the dialog SHALL name up to twelve recipients as text, joined by commas and "and", in German "und", and with more SHALL show them behind the button "Show names", in German "Namen zeigen".

#### Scenario: Twelve and thirteen recipients
- **WHEN** the dialog opens with 12 recipients, and another time with 13
- **THEN** with 12 the names stand as text joined by commas and "and", and with 13 the dialog shows the button "Show names", which reveals the 13 names

### Requirement: Notice after reminding the line-up
After sending, the dialog SHALL close and the page of the project SHALL show `reminders-sent`, such as "11 reminders sent.", in German "11 Erinnerungen gesendet.", as an `Alert` of the kind success with `data-arrival-focus` at the place of "Notice on the page of a project", which SHALL take the focus. After a successful send the dialog SHALL NOT return the focus to its button, so that the notice keeps it. The section "Line-up" SHALL then show the recipients as they are after sending.

#### Scenario: Notice takes the focus
- **WHEN** an organizer sends the reminder to 11 recipients
- **THEN** the dialog closes without returning the focus to its button, "11 reminders sent." stands below the head of the page and holds the focus, and the button still reads "Remind line-up (11)", because the 11 members still have no response

### Requirement: "Resend" for one member of the line-up
While an active member of the line-up is a recipient of the reminder of the project, the section "Link to the project" of the page of the member SHALL offer `invitation-resend`, "Resend", in German "Neu senden", with the variant `outline` before "Revoke link", and SHALL show the sentence "Resend sends the reminder of the project.", in German "Neu senden schickt die Erinnerung zum Projekt.", before the buttons.

#### Scenario: Recipient of the reminder
- **WHEN** an organizer opens the page of an active member of the line-up who is a recipient of the reminder of the project
- **THEN** the section "Link to the project" shows "Resend sends the reminder of the project." and "Resend" before "Revoke link"

### Requirement: Members without "Resend"
For an asked member, an inactive member and a member without an open gathering the section "Link to the project" SHALL show neither `invitation-resend` nor its sentence.

#### Scenario: Inactive member
- **WHEN** an organizer opens the page of an inactive member of the line-up who has no response at a gathering that takes responses
- **THEN** the section "Link to the project" shows neither "Resend" nor its sentence

#### Scenario: No open gathering
- **WHEN** an organizer opens the page of a member of the line-up who answered every gathering that takes responses
- **THEN** the section "Link to the project" shows neither "Resend" nor its sentence

### Requirement: Sending "Resend"
"Resend" SHALL send the reminder of the project to this member alone without a dialog. The page SHALL then show the state of the new link and mail and the notice "Reminder sent to {name}.", in German "Erinnerung an {name} gesendet.", as an `Alert` of the kind success that takes the focus. When the server reminds nobody or fails, the section SHALL show `error-unexpected` in its region with `role="alert"` and read the member again.

#### Scenario: Resend to one member
- **WHEN** an organizer presses "Resend" on the page of Clara Grün, who has an open gathering
- **THEN** the outbox holds one reminder of the project to Clara, her old link opens the page of an invalid link and the page shows "Reminder sent to Clara Grün." with the focus

#### Scenario: Member answered meanwhile
- **WHEN** Clara answered her last open gathering after the organizer opened her page, and the organizer presses "Resend"
- **THEN** the outbox holds no new mail and the section shows "Something went wrong. Try again." in its region with `role="alert"`

### Requirement: Recipients in the reads of the line-up
Each member of `GET /api/projects/{id}/line-up` and the member of `GET /api/projects/{id}/line-up/{memberId}` SHALL carry `remindable`, which SHALL be true exactly when the member is a recipient of the reminder of the project at the moment of the read.

#### Scenario: Flag of the line-up
- **WHEN** an organizer reads `GET /api/projects/{id}/line-up` for the project of the scenario "Who counts"
- **THEN** Ben and Clara carry `"remindable": true` and Anna, Dora and Emil carry `"remindable": false`

## MODIFIED Requirements

### Requirement: Actions of the section "Line-up"
After its heading and the line about inactive members the section "Line-up" SHALL show its actions. First SHALL stand "Invite members", in German "Mitglieder einladen", with the primary variant as "Action "Invite members" in the section "Line-up"" describes. Then SHALL stand "Remind line-up ({count})" with the variant `outline` while the project has a recipient of the reminder, as "Action "Remind line-up" in the section "Line-up"" describes. Then SHALL stand "Edit line-up", in German "Mitwirkende bearbeiten", with the variant `outline`, which opens the page "Edit line-up".

#### Scenario: Order of the actions
- **WHEN** an organizer opens the page of a project without a recipient of the reminder
- **THEN** the section "Line-up" offers "Invite members" with the primary variant and then "Edit line-up" with the variant `outline`, which opens the page "Edit line-up"

#### Scenario: Order with a recipient of the reminder
- **WHEN** an organizer opens the page of a project with 3 recipients of the reminder
- **THEN** the section "Line-up" offers "Invite members", "Remind line-up (3)" and "Edit line-up" in this order

### Requirement: Section "Link to the project" on the page of one member
For every member who is asked or in the line-up the page of the member SHALL show the section "Link to the project", in German "Link zum Projekt", with a heading `h2`. While the link is active the section SHALL offer `invitation-revoke`. For an active asked member, while a gathering of the project takes responses, it SHALL offer "Invite again", in German "Erneut einladen", before it. For a member of the line-up who is a recipient of the reminder of the project it SHALL offer "Resend" before it, as ""Resend" for one member of the line-up" describes. A failed action SHALL show `error-unexpected` as an `Alert` of the kind error in a region with `role="alert"`.

#### Scenario: Asked member with a sent mail
- **WHEN** an organizer opens the page of the asked member Mia, whose link is active and whose newest mail of the project was sent
- **THEN** the section "Link to the project" reads "link works, mail sent" and offers "Invite again" and "Revoke link"

#### Scenario: Member of the line-up who joined through the link
- **WHEN** an organizer opens the page of Clara, who joined the line-up by answering Yes through her link, whose mail of the project was sent and who has answered every gathering that takes responses
- **THEN** the section reads "link works, mail sent" and offers "Revoke link" and neither "Invite again" nor "Resend"

#### Scenario: Member of the line-up with an open gathering
- **WHEN** an organizer opens the page of Clara, whose link is active and who has no response at a gathering that takes responses
- **THEN** the section offers "Resend" and then "Revoke link"

### Requirement: Member of the line-up without a link to the project in the section "Link to the project"
A member of the line-up who never had a link to the project SHALL show `notify-not-notified`, "not notified yet", in German "noch nicht benachrichtigt", in place of the state of the link, as the page of an invitation that is not notified does.

#### Scenario: Member of the line-up added by hand
- **WHEN** an organizer opens the page of Ben, whom an organizer added to the line-up by hand, who never had a link to the project and who stands at no gathering that takes responses
- **THEN** the section "Link to the project" reads "not notified yet" and offers neither "Revoke link" nor "Invite again" nor "Resend"

#### Scenario: Member added by hand with an open gathering
- **WHEN** Ben, added by hand and without a link to the project, has no response at a gathering that takes responses
- **THEN** the section reads "not notified yet" and offers "Resend" and no "Revoke link"
