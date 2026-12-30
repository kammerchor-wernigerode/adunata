## ADDED Requirements

### Requirement: Member notified in a project
A member SHALL count as notified in a project while the invitation of the member at one or more gatherings of the project is notified. A cancelled gathering, an ended gathering and a gathering where the member is taken out SHALL count too, because the member got a mail about them.

#### Scenario: Notified only at an ended gathering
- **WHEN** Ben is notified at the ended gathering "Probe" and not notified yet at the upcoming gathering "Konzert" of the same project
- **THEN** Ben counts as notified in the project, so he is no recipient of its notification and is a recipient of its reminder while "Konzert" takes responses and he has no response there

#### Scenario: Notified only where taken off
- **WHEN** Ben was notified at "Probe", an organizer took him off "Probe" and he stands at "Konzert", not notified yet
- **THEN** Ben counts as notified in the project

#### Scenario: Gathering of another project
- **WHEN** Ben is notified only at a gathering that lies in Passion and not in Weihnachtsoratorium, and he is in the line-up of both
- **THEN** Ben does not count as notified in Weihnachtsoratorium

#### Scenario: Gathering shared with another project
- **WHEN** Ben is in the line-ups of Passion and Weihnachtsoratorium, "Probe" lies in both, and the notification of Passion notified him at "Probe"
- **THEN** Ben counts as notified in Weihnachtsoratorium too, and a gathering that lies only in Weihnachtsoratorium still reads "not notified yet" for him

### Requirement: Recipients of the notification of a project
The notification of a project SHALL go to each active member of its line-up who is not notified in the project and who stands, not taken out, at one or more gatherings of the project that are neither cancelled nor ended. A begun gathering, a gathering with a passed deadline and a gathering with a response that an organizer saved SHALL count. An inactive member and an asked member SHALL never receive it.

#### Scenario: Who is notified
- **WHEN** the line-up of a project with one upcoming gathering holds Ben, who is not notified yet, Clara, who is notified, Dora, who is not notified yet and inactive, and Emil, who is not notified yet and taken out at the gathering, and Mia is asked for the project
- **THEN** the notification of the project goes to Ben only

#### Scenario: Gathering that takes no responses
- **WHEN** Ben is not notified in the project and stands only at a begun gathering, and Finn is not notified in the project and stands only at a cancelled gathering
- **THEN** the notification goes to Ben and not to Finn

#### Scenario: Response saved by an organizer
- **WHEN** an organizer saved an acceptance for Ben at the only gathering of the project before any mail went to him
- **THEN** Ben is a recipient of the notification

### Requirement: Notification or reminder of a project
No member SHALL be a recipient of the notification and of the reminder of the same project at the same time. The button "Notify line-up", its dialog, its notice, "Resend", the route and the mail SHALL all follow "Recipients of the notification of a project".

#### Scenario: Line-up with both kinds
- **WHEN** a project has one upcoming gathering that takes responses, 3 members of the line-up who are not notified yet and 2 notified members without a response
- **THEN** the section "Line-up" offers "Notify line-up (3)" and "Remind line-up (2)", and the two dialogs name different members

#### Scenario: Notified members become recipients of the reminder
- **WHEN** an organizer sends the notification to these 3 members
- **THEN** "Notify line-up" is missing and the button of the reminder reads "Remind line-up (5)"

### Requirement: Route that notifies the line-up of a project
`POST /api/projects/{id}/notifications` with the body `{}` SHALL queue the mail "Notify line-up" for every recipient of the notification in one transaction and answer 201 with `{"count": n}`, the number of queued mails. The body MAY hold `memberIds`, and then the route SHALL notify only the recipients among those members. Without a recipient it SHALL queue nothing and answer 201 with `{"count": 0}`.

#### Scenario: One mail for the whole project
- **WHEN** Ben and Clara are not notified yet at the 6 upcoming gatherings of a project and an organizer sends `POST /api/projects/{id}/notifications` with `{}`
- **THEN** Adunata answers with status 201 and `{"count":2}` and the outbox holds two new mails, one to Ben and one to Clara, each naming the 6 gatherings

#### Scenario: Second send
- **WHEN** the organizer sends the same request again
- **THEN** Adunata answers with status 201 and `{"count":0}` and queues no mail

#### Scenario: Chosen members
- **WHEN** Ben and Clara are recipients, Anna is notified, and an organizer sends the request with `{"memberIds":[<Ben>, <Anna>]}`
- **THEN** Adunata answers with status 201 and `{"count":1}` and the outbox holds one new mail, to Ben

### Requirement: Refusals of the route that notifies the line-up of a project
`POST /api/projects/{id}/notifications` SHALL answer 401 without an organizer session and 404 for an unknown project, and SHALL then queue no mail and change no link.

#### Scenario: Without a session
- **WHEN** the request comes without a valid organizer session
- **THEN** Adunata answers with status 401, queues no mail and every link to the project works as before

#### Scenario: Unknown project
- **WHEN** an organizer sends the request for an id that no project has
- **THEN** Adunata answers with status 404

### Requirement: State after the notification of a project
The mail "Notify line-up" SHALL be a mail of the project, so it replaces the link of its member to the project, creates a missing one and notifies its member at each gathering it names. It SHALL never make its member asked and SHALL leave the line-up and every response as they are.

#### Scenario: Member added by hand
- **WHEN** Ben was added to the line-up by hand, stands at "Probe" and "Konzert", not notified yet, and an organizer notifies the line-up of the project
- **THEN** Ben is notified at both with an active personal link, the link in the mail opens the project, Ben stays in the line-up and the section "Asked" does not list him

#### Scenario: Earlier link to the project
- **WHEN** Clara holds a working link to the project, is not notified in the project and an organizer notifies the line-up
- **THEN** her old link opens the page of an invalid link and the link in the new mail opens the project

#### Scenario: Gathering that joins the project later
- **WHEN** "Generalprobe" joins the project after the mail to Ben
- **THEN** Ben stands at "Generalprobe", not notified yet, is no recipient of the notification of the project and the page of "Generalprobe" offers "Notify line-up (1)"

### Requirement: Gatherings the mail "Notify line-up" names
The mail "Notify line-up" SHALL name the gatherings that "Gatherings a mail of the project names" gives, so each gathering of the project that has neither ended nor been cancelled and where the member is not taken out, by first day. Its calendar file SHALL hold one `VEVENT` per named gathering, as "Calendar file of the mail of a project" describes.

#### Scenario: Gatherings of the mail
- **WHEN** a project has an ended, a cancelled, a begun and two upcoming gatherings, Ben is taken out at one of the upcoming ones, and an organizer notifies the line-up
- **THEN** the mail to Ben names the begun gathering and the other upcoming one, its calendar file `gathering.ics` holds these two as `VEVENT`, and Ben stays not notified at the gathering where he is taken out

### Requirement: Subject and head of the mail "Notify line-up"
The mail "Notify line-up" SHALL go to its member in the language of the member, with the subject of "Mail of a project" and the line of the span of "Head of the HTML part of the mail of a project" below the name of the project.

#### Scenario: Subjects
- **WHEN** Adunata sends the mail "Notify line-up" of Weihnachtsoratorium 2027 with one and with two named gatherings
- **THEN** the subjects read "Invitation: Weihnachtsoratorium 2027, one gathering" and "Invitation: Weihnachtsoratorium 2027, 2 gatherings", in German "Einladung: Weihnachtsoratorium 2027, ein Treffen" and "Einladung: Weihnachtsoratorium 2027, 2 Treffen"

### Requirement: Preheader and request of the mail "Notify line-up"
The preheader SHALL be the one of "Preheader of the reminder of a project". The request SHALL read "you are in the line-up of {name}. Tell us for the gatherings below whether you come.", in German "du wirkst bei {name} mit. Sag uns zu den Treffen unten, ob du kommst.".

#### Scenario: Preheader with two gatherings
- **WHEN** Adunata sends the mail "Notify line-up" naming "Probenwochenende Frühjahr" and "Generalprobe"
- **THEN** the hidden preheader reads "Tell us whether you come to Probenwochenende Frühjahr and Generalprobe.", in German "Sag uns zu Probenwochenende Frühjahr und Generalprobe, ob du kommst.", and the plain text part does not hold it

### Requirement: Content left out of the mail "Notify line-up"
The mail "Notify line-up" SHALL hold no sentence about joining and no description of the project. No part of it SHALL ask whether the member takes part, and none SHALL say that the member was asked, that the mail is a reminder or that an answer is missing.

#### Scenario: No question and no reminder
- **WHEN** Adunata sends the mail "Notify line-up" in English and in German
- **THEN** neither part holds "Will you take part?", "whether you take part", "you join the line-up", "once more", "Reminder" or "no answer", in German "Wirkst du mit?", "ob du bei", "wirkst du mit.", "noch einmal", "Erinnerung" or "keine Antwort"

### Requirement: Parts of the mail "Notify line-up"
Both parts of the mail "Notify line-up" SHALL follow the order of the mail of a project. In place of the sentence about joining the HTML part SHALL hold the sentence of "Sentence before the button of the reminder of a project" and the plain text part the one of "Sentence before the link of the reminder of a project".

#### Scenario: English plain text with two gatherings
- **WHEN** Adunata sends the mail "Notify line-up" of Weihnachtsoratorium 2027 to the English-speaking member Mehmet on an instance without the name of the ensemble and without a contact mail address, naming "Probenwochenende Frühjahr" in Kloster Drübeck from Friday, March 12 to Sunday, March 14, 2027 with the last day to answer February 25, 2027 and "Generalprobe" in St. Sylvestri on Friday, December 17, 2027 with the last day to answer December 1, 2027
- **THEN** the plain text part reads, line by line: "Weihnachtsoratorium 2027", "March 12 – December 17, 2027, 2 gatherings", "", "Hello Mehmet,", "", "you are in the line-up of Weihnachtsoratorium 2027. Tell us for the gatherings below whether you come.", "", "Answer through the link. A reply to this mail does not reach Adunata.", "", "https://<public URL>/project#<secret>", "", "This link is personal. Please do not forward this mail, because it works without a password.", "", "---", "", "Kloster Drübeck, March 2027", "Probenwochenende Frühjahr", "Friday, March 12 to Sunday, March 14, 2027", "Answers until the end of February 25, 2027", "", "St. Sylvestri, December 2027", "Generalprobe", "Friday, December 17, 2027", "Answers until the end of December 1, 2027", "", "The attached file adds the gatherings to your calendar. That does not answer the invitation yet.", followed by the footer

#### Scenario: Order of the HTML part
- **WHEN** Adunata sends the same mail on an instance with the name of the ensemble
- **THEN** the HTML part holds, in this order, the hidden preheader, the name of the project in the only `h1`, the line of the span, the greeting, the request, "Answer with the button. A reply to this mail does not arrive.", the button "Answer now" with `/project#<secret>`, the personal note, an `hr`, the two gatherings by first day and the sentence about the calendar file

### Requirement: Action "Notify line-up" in the section "Line-up"
While the project has a recipient of the notification, the section "Line-up" SHALL offer "Notify line-up ({count})", in German "Mitwirkende benachrichtigen ({count})", with the variant `outline`, where `{count}` counts the recipients and is part of the accessible name. Without a recipient the button SHALL be missing. It SHALL never be disabled for want of a gathering that takes responses.

#### Scenario: Button with its count
- **WHEN** an organizer opens the page of a project with 11 recipients of the notification
- **THEN** the section "Line-up" shows a button whose accessible name is "Notify line-up (11)", in German "Mitwirkende benachrichtigen (11)"

#### Scenario: One recipient
- **WHEN** the project has one recipient of the notification
- **THEN** the button reads "Notify line-up (1)"

#### Scenario: No recipient
- **WHEN** every active member of the line-up is notified in the project
- **THEN** the section shows no button "Notify line-up"

#### Scenario: No gathering that takes responses
- **WHEN** the only gathering of the project has begun and one active member stands there, not notified yet
- **THEN** "Invite members" is disabled, and "Notify line-up (1)" is enabled and opens its dialog

### Requirement: Place of "Notify line-up" among the actions of the section "Line-up"
"Notify line-up ({count})" SHALL stand right after "Invite members", before "Remind line-up ({count})" and "Set line-up". "Invite members" SHALL stay the one action of the section with the primary variant.

#### Scenario: Order with all four actions
- **WHEN** an organizer opens the page of a project with 3 recipients of the notification and 2 recipients of the reminder
- **THEN** the section offers "Invite members", "Notify line-up (3)", "Remind line-up (2)" and "Set line-up" in this order, and only "Invite members" has the primary variant

### Requirement: Dialog of "Notify line-up" on the page of a project
"Notify line-up" SHALL open a `Dialog` titled "Notify the line-up?", in German "Mitwirkende benachrichtigen?", with "{count} members of the line-up each receive one invitation to the whole project {name}.", in German "{count} Mitwirkende bekommen je eine Einladung zum ganzen Projekt {name}.". It SHALL show the names as "Names in the dialog "Remind the line-up?"" describes and offer "Back", in German "Zurück", and "Notify", in German "Benachrichtigen".

#### Scenario: Two recipients
- **WHEN** an organizer presses "Notify line-up (2)" on the page of Weihnachtsoratorium with the recipients Ben Adler and Clara Grün
- **THEN** the dialog shows "Notify the line-up?", "2 members of the line-up each receive one invitation to the whole project Weihnachtsoratorium.", "Ben Adler and Clara Grün", "Back" and "Notify", and no mail is queued

#### Scenario: One recipient
- **WHEN** the dialog opens with one recipient
- **THEN** its text reads "One member of the line-up receives one invitation to the whole project Weihnachtsoratorium.", in German "Einer der Mitwirkenden bekommt eine Einladung zum ganzen Projekt Weihnachtsoratorium."

#### Scenario: Long name of the project
- **WHEN** the project has a name of 100 characters without spaces and the dialog opens at 320 px
- **THEN** the whole name is visible and the dialog scrolls only vertically

### Requirement: Focus and closing of the dialog of "Notify line-up" on the page of a project
The dialog SHALL place the focus and close as the dialog "Remind the line-up?" does, before, during and after a failed send, with "Notify" in place of "Send reminders" and "Notify line-up" as the button that gets the focus back. A failed send SHALL show the text that "Text of a failed action" of `user-interface` gives in a region with `role="alert"` inside the dialog.

#### Scenario: Closing without a send
- **WHEN** an organizer opens the dialog and presses Enter, another time Escape and another time clicks outside it
- **THEN** the focus first lies on "Back", each time the dialog closes, the focus returns to "Notify line-up" and no request reaches the server

#### Scenario: Close attempt during the send
- **WHEN** an organizer presses "Notify" and then Escape before the server answers
- **THEN** the dialog stays open and "Back" and "Notify" are disabled

#### Scenario: Failed send
- **WHEN** the server answers with status 500
- **THEN** the dialog stays open, shows "Adunata could not do this. If it happens again, tell the operator the error {id}." in its region with `role="alert"`, and "Notify" is enabled and has the focus

### Requirement: Notice after notifying the line-up of a project
After a successful send the dialog SHALL close and the page of the project SHALL show "{count} members of the line-up notified.", in German "{count} Mitwirkende benachrichtigt.", or "One member of the line-up notified.", in German "Ein Mitwirkender benachrichtigt.", at the place and in the form of "Notice after reminding the line-up", with the count of the server. The notice SHALL take the focus, and the section "Line-up" SHALL show the state after the send.

#### Scenario: Notice takes the focus
- **WHEN** an organizer sends the notification to 11 recipients who all stand at a gathering that takes responses
- **THEN** the dialog closes, "11 members of the line-up notified." stands below the head of the page and holds the focus, "Notify line-up" is missing and the section offers "Remind line-up (11)"

### Requirement: Notice when nobody is left to notify
When the server reports a count of 0 after "Notify line-up" on the page of a project, the notice SHALL read "Nobody left to notify.", in German "Niemand mehr zu benachrichtigen.", at the place and in the form of "Notice after notifying the line-up of a project", and SHALL take the focus.

#### Scenario: Line-up notified meanwhile
- **WHEN** another organizer notified the line-up after the page opened, and the organizer confirms with "Notify"
- **THEN** the dialog closes, no further mail is queued and "Nobody left to notify." holds the focus

### Requirement: "Resend" for a member who is not notified
While a member of the line-up is a recipient of the notification of the project, the section "Link to the project" of the page of the member SHALL offer "Resend", in German "Neu senden", at the place that ""Resend" for one member of the line-up" gives, with the sentence "Resend sends the invitation to the project.", in German "Neu senden schickt die Einladung zum Projekt.", in place of the one about the reminder.

#### Scenario: Recipient of the notification
- **WHEN** an organizer opens the page of Ben, who is active, in the line-up and not notified in the project, and stands at an upcoming gathering
- **THEN** the section reads "not notified yet", "Resend sends the invitation to the project." and offers "Resend", and it does not read "Resend sends the reminder of the project."

### Requirement: Sending "Resend" to a member who is not notified
For a recipient of the notification "Resend" SHALL send the mail "Notify line-up" to this member alone without a dialog. The page SHALL then show the state of the new link and mail and the notice "Invitation sent to {name}.", in German "Einladung an {name} gesendet.", as an `Alert` of the kind success that takes the focus.

#### Scenario: Resend to one member
- **WHEN** Ben Adler and Clara Grün are recipients of the notification and an organizer presses "Resend" on the page of Ben
- **THEN** the outbox holds one mail "Notify line-up" to Ben and none to Clara, and the page shows "Invitation sent to Ben Adler." with the focus and "Resend sends the reminder of the project." while Ben has no response at a gathering that takes responses

### Requirement: "Resend" that notifies nobody
When the server notifies nobody after "Resend", the section "Link to the project" SHALL show "No invitation went out, because {name} is inactive, no longer in the line-up, notified already or has no gathering left.", in German "Es ging keine Einladung hinaus, weil {name} inaktiv ist, nicht mehr mitwirkt, schon benachrichtigt ist oder kein Treffen mehr hat.", in its region with `role="alert"` and read the member again.

#### Scenario: Member notified meanwhile
- **WHEN** another organizer notified the line-up after the page of Ben Adler opened, and the organizer presses "Resend"
- **THEN** the outbox holds no further mail to Ben, and the section shows "No invitation went out, because Ben Adler is inactive, no longer in the line-up, notified already or has no gathering left."

### Requirement: Recipients of the notification in the reads of the line-up
Each member of `GET /api/projects/{id}/line-up` and the member of `GET /api/projects/{id}/line-up/{memberId}` SHALL carry `notifiable`, which SHALL be true exactly when the member is a recipient of the notification of the project at the moment of the read.

#### Scenario: Flag of the line-up
- **WHEN** an organizer reads `GET /api/projects/{id}/line-up` for the project of the scenario "Who is notified"
- **THEN** Ben carries `"notifiable": true` and `"remindable": false`, and Clara, Dora and Emil carry `"notifiable": false`

#### Scenario: Asked member
- **WHEN** an organizer reads `GET /api/projects/{id}/line-up/{memberId}` for the asked member Mia
- **THEN** the answer carries `"notifiable": false`

## MODIFIED Requirements

### Requirement: Asking a member of a project
The first mail of the project to a member outside its line-up SHALL make the member asked and give the member a link to the project. Asking a member SHALL create no invitation, so an asked member stands at a gathering of the project only through another project.

#### Scenario: Asked member stands nowhere
- **WHEN** an organizer invites a member who stands at no gathering to a project with two upcoming gatherings
- **THEN** the member is asked, has no invitation at either gathering, is not in the line-up of the project and the outbox of mails holds one mail of the project to the member

### Requirement: Inactive members of a line-up
A member who is deactivated while in the line-up SHALL stay in it and SHALL stay at the gatherings where the member stands. An inactive member SHALL come to no new gathering of a project and SHALL get no invitation, no notification and no reminder of a gathering of a project through the line-up, "Notify line-up" or the reminder.

#### Scenario: Deactivated member stays
- **WHEN** an organizer deactivates a member of the line-up who stands at two gatherings of the project
- **THEN** the member stays in the line-up and at both gatherings

#### Scenario: Deactivated member misses a new gathering
- **WHEN** a member of the line-up is inactive and an organizer creates a gathering in the project
- **THEN** the member has no invitation to the new gathering

### Requirement: Actions of the section "Line-up"
After its heading and the line about inactive members the section "Line-up" SHALL show its actions. First SHALL stand "Invite members", in German "Mitglieder einladen", with the primary variant as "Action "Invite members" in the section "Line-up"" describes. Last SHALL stand "Set line-up", in German "Mitwirkende festlegen", with the variant `outline`, which opens the page "Set line-up".

#### Scenario: Order of the actions
- **WHEN** an organizer opens the page of a project without a recipient of the notification or of the reminder
- **THEN** the section "Line-up" offers "Invite members" with the primary variant and then "Set line-up" with the variant `outline`, which opens the page "Set line-up"

### Requirement: Saving the line-up
"Save" without a change SHALL return without a notice. "Save" with a change SHALL add every ticked member outside the line-up and take out every member of the line-up whose tick was cleared, in one step, and SHALL return with a success alert that takes the focus.

#### Scenario: Save from the overview of a gathering
- **WHEN** an organizer opened the page from the overview of a gathering, ticks two members and chooses "Save"
- **THEN** the overview of that gathering opens with the focus on "Line-up saved. 2 joined and are not notified yet.", lists both members with "not notified yet" and offers "Notify line-up (2)"

#### Scenario: Save without a change
- **WHEN** an organizer chooses "Save" without a change of a tick, or after ticking a row and clearing it again
- **THEN** the page it was opened from opens without an alert about the line-up

### Requirement: Actions before "Revoke link" in the section "Link to the project"
For an active asked member, while a gathering of the project takes responses, the section "Link to the project" SHALL offer "Invite again", in German "Erneut einladen", before `invitation-revoke`. For a member of the line-up who is a recipient of the notification or of the reminder of the project it SHALL offer "Resend" before it, as ""Resend" for one member of the line-up" and ""Resend" for a member who is not notified" describe.

#### Scenario: Asked member with a sent mail
- **WHEN** an organizer opens the page of the asked member Mia, whose link is active and whose newest mail of the project was sent
- **THEN** the section "Link to the project" reads "link works, mail sent" and offers "Invite again" and "Revoke link"

#### Scenario: Member of the line-up with an open gathering
- **WHEN** an organizer opens the page of Clara, whose link is active and who has no response at a gathering that takes responses
- **THEN** the section offers "Resend" and then "Revoke link"

### Requirement: Member of the line-up without a link to the project in the section "Link to the project"
A member of the line-up who never had a link to the project SHALL show `notify-not-notified`, "not notified yet", in German "noch nicht benachrichtigt", in place of the state of the link, as the page of an invitation that is not notified does.

#### Scenario: Member of the line-up added by hand
- **WHEN** an organizer opens the page of Ben, whom an organizer added to the line-up by hand, who never had a link to the project and who stands at no gathering that is neither cancelled nor ended
- **THEN** the section "Link to the project" reads "not notified yet" and offers neither "Revoke link" nor "Invite again" nor "Resend"

#### Scenario: Member added by hand with an open gathering
- **WHEN** Ben, added by hand and without a link to the project, has no response at a gathering that takes responses
- **THEN** the section reads "not notified yet" and offers "Resend" and no "Revoke link"

### Requirement: Recipients of the reminder of a project
The reminder of a project SHALL go to each active member of the line-up of the project who is notified at a gathering of the project, as "Member notified in a project" defines, and stands at one or more open gatherings of the project. An open gathering of a member SHALL be a gathering of the project that takes responses, as "Gatherings that take responses" defines, where the member has an invitation that is not taken out and has no response. A tentative response SHALL count as a response. An inactive member of the line-up and an asked member SHALL never receive it.

#### Scenario: Who counts
- **WHEN** the line-up of a project with one upcoming gathering that takes responses holds Anna, who answered Yes, Ben, who has no response and is notified, Clara, who has no response, is notified and whose link to the project is revoked, Dora, who has no response and is inactive, Emil, who has no response and is taken out at the gathering, and Finn, who has no response and is not notified yet, and Mia is asked for the project
- **THEN** the reminder of the project goes to Ben and Clara only

#### Scenario: Gatherings that take no responses
- **WHEN** a member of the line-up has no response at a cancelled gathering, at a begun gathering and at a gathering whose deadline passed, and at no other gathering of the project
- **THEN** the member receives no reminder of the project

#### Scenario: Notified at one of two gatherings
- **WHEN** Ben is notified at "Probe", where he answered, and stands at "Konzert", which takes responses, not notified yet and without a response
- **THEN** the reminder of the project goes to Ben and names only "Konzert"

### Requirement: One rule for the reminder of a project
A recipient SHALL count whether or not the invitation at an open gathering is notified, whether the link to the project is active, revoked or missing and whether a mail of the project ever reached the member. The button "Remind line-up", its dialog, the notice after sending, "Resend" and the mail SHALL all follow the rule of "Recipients of the reminder of a project".

#### Scenario: Same count everywhere
- **WHEN** a project has the recipients Ben, who never had a link to the project, and Clara, whose link is revoked, besides an inactive member, an asked member and a member who is notified at no gathering of the project, and an organizer sends the reminder from the dialog
- **THEN** the button reads "Remind line-up (2)", the dialog names Ben and Clara, the outbox holds two new mails, to Ben and Clara, and the notice reads "2 reminders sent."

### Requirement: The reminder of a project asks nobody
The reminder SHALL never make a member asked. It SHALL be no mail of the project in the sense of "Asking a member of a project", "Mail kind of a member invited to a project" and "Gatherings a mail of the project names", also where it is the first mail of the project to its member.

#### Scenario: Member added by hand
- **WHEN** Ben was added to the line-up by hand, was notified by the invitation mail of one gathering, never had a link to the project and an organizer reminds the line-up
- **THEN** Ben has a working link to the project, stays in the line-up and is not listed in the section "Asked"

### Requirement: Gatherings the reminder of a project names
The reminder SHALL name the open gatherings of its member and no other gathering, ordered by first day. Its calendar file SHALL hold one `VEVENT` per named gathering, as "Calendar file of the mail of a project" and "Time zones in the calendar file of the mail of a project" describe. After the reminder is queued each invitation of the member at a named gathering SHALL be notified, as a mail of the project notifies, so "not notified yet" disappears there.

#### Scenario: Only open gatherings
- **WHEN** Ben stands at "Probe", without a response, at "Konzert", with the response Yes, and at "Stimmprobe", without a response but cancelled, and an organizer reminds the line-up
- **THEN** Ben's reminder names only "Probe" and its calendar file holds one `VEVENT` with the `UID` of "Probe"

#### Scenario: Notified afterwards
- **WHEN** Ben is notified at "Konzert", his invitation at "Probe" is not notified yet and an organizer reminds the line-up
- **THEN** the invitation at "Probe" is notified with an active personal link and the overview of "Probe" no longer shows "not notified yet" for Ben

### Requirement: Members without "Resend"
For an asked member, an inactive member and a member who is a recipient of neither the notification nor the reminder of the project the section "Link to the project" SHALL show neither `invitation-resend` nor its sentence.

#### Scenario: Inactive member
- **WHEN** an organizer opens the page of an inactive member of the line-up who has no response at a gathering that takes responses
- **THEN** the section "Link to the project" shows neither "Resend" nor its sentence

#### Scenario: No open gathering
- **WHEN** an organizer opens the page of a notified member of the line-up who answered every gathering that takes responses
- **THEN** the section "Link to the project" shows neither "Resend" nor its sentence

### Requirement: Sending "Resend"
For a recipient of the reminder "Resend" SHALL send the reminder of the project to this member alone without a dialog. When the server reminded the member, the page SHALL show the state of the new link and mail and the notice "Reminder sent to {name}.", in German "Erinnerung an {name} gesendet.", as an `Alert` of the kind success that takes the focus.

#### Scenario: Resend to one member
- **WHEN** an organizer presses "Resend" on the page of Clara Grün, who is notified and has an open gathering
- **THEN** the outbox holds one reminder of the project to Clara, her old link opens the page of an invalid link and the page shows "Reminder sent to Clara Grün." with the focus

### Requirement: Reading the member again after "Resend"
After a "Resend" that reaches nobody and after every failed "Resend" the section "Link to the project" SHALL read the member again, also when no answer arrives, apart from a status 404, whose text SHALL stay on the page.

#### Scenario: Resend fails
- **WHEN** the server answers "Resend" on the page of Clara Grün with status 500
- **THEN** the section shows "Adunata could not do this. If it happens again, tell the operator the error {id}." and reads Clara again

#### Scenario: Answer is lost
- **WHEN** the server sends the mail after "Resend" on the page of Clara Grün and its answer never arrives
- **THEN** the section shows "Adunata did not answer. Try again in a moment." and the state of the new link and mail

### Requirement: Recipients in the reads of the line-up
Each member of `GET /api/projects/{id}/line-up` and the member of `GET /api/projects/{id}/line-up/{memberId}` SHALL carry `remindable`, which SHALL be true exactly when the member is a recipient of the reminder of the project at the moment of the read.

#### Scenario: Flag of the line-up
- **WHEN** an organizer reads `GET /api/projects/{id}/line-up` for the project of the scenario "Who counts"
- **THEN** Ben and Clara carry `"remindable": true` and Anna, Dora, Emil and Finn carry `"remindable": false`

### Requirement: New link to a project after a change of the mail address
When the organizer chose to send new links, Adunata SHALL send for each project with a link that stopped the mail with a new link that it can send today. An active asked member SHALL get the mail of "Invite again" and a member of the line-up who is a recipient of the reminder of the project SHALL get that reminder. A member of the line-up who is a recipient of the notification SHALL get the mail "Notify line-up" in its place. What the member is before the first of these mails SHALL decide for every project. The new mail SHALL replace a waiting mail of the project and its link. Where neither can go out, no mail SHALL go out and the link SHALL stop all the same.

#### Scenario: Asked member
- **WHEN** Mia is asked for a project with a gathering that takes responses and an organizer changes her address and chooses "Save and send new links"
- **THEN** the outbox holds one mail "Invite again" to the new address, its link opens the project and the old link opens the page of an invalid link

#### Scenario: Member of the line-up with an open gathering
- **WHEN** the same change concerns Clara, who is in the line-up, is notified and has no response at a gathering that takes responses
- **THEN** the outbox holds one reminder of the project to the new address and its link opens the project

#### Scenario: Waiting mail from before "Stop asking"
- **WHEN** a mail of the project to Mia still waits, an organizer stopped asking her, "Adventssingen" with her mailed link then joined the project and an organizer changes her address and chooses "Save and send new links"
- **THEN** the outbox holds one mail of the project to the new address, its link opens the project and her old link to "Adventssingen" opens the page of an invalid link

#### Scenario: Everything answered
- **WHEN** the same change concerns a notified member of the line-up who answered every gathering that takes responses
- **THEN** the link stops working and no mail of the project goes out

#### Scenario: Member of the line-up who is not notified
- **WHEN** a mail of the project named only "Probe" to Clara, "Probe" was cancelled, Clara was then added to the line-up by hand and stands only at "Konzert", not notified yet, and an organizer changes her address and chooses "Save and send new links"
- **THEN** the outbox holds exactly one mail of the project to the new address, the mail "Notify line-up" naming "Konzert", and its link opens the project

#### Scenario: Two projects that share a gathering
- **WHEN** Clara is in the line-ups of two projects, holds a mailed link to each, is notified in neither, both hold the gathering "Konzert" where she stands and whose last day to answer has passed, and an organizer changes her address and chooses "Save and send new links"
- **THEN** the outbox holds one mail "Notify line-up" for each of the two projects to the new address, and both links open their project
