## ADDED Requirements

### Requirement: Gatherings that take responses
A gathering SHALL take responses while it is not cancelled, has not begun and its deadline has not passed. Only these gatherings SHALL decide whether an organizer may invite members to a project.

#### Scenario: Begun gathering takes no responses
- **WHEN** a project has one gathering, which began yesterday and ends tomorrow
- **THEN** the project has no gathering that takes responses

#### Scenario: Deadline passed
- **WHEN** a project has one upcoming gathering whose deadline passed yesterday and one cancelled upcoming gathering
- **THEN** the project has no gathering that takes responses

### Requirement: Action "Invite members" in the section "Line-up"
The section "Line-up" of the page of a project SHALL offer "Invite members", in German "Mitglieder einladen", as its first action, as a button with the primary variant that opens the selection of members for this project at `/projects/<id>/invite`. Without a gathering of the project that takes responses the button SHALL be disabled with `aria-disabled="true"`, SHALL stay focusable, SHALL open nothing when pressed and SHALL have the sentence "Create an upcoming gathering first.", in German "Lege zuerst ein kommendes Treffen an.", below it as its `aria-describedby`. Creating a project or a gathering SHALL send no mail.

#### Scenario: Button opens the selection
- **WHEN** an organizer opens the page of a project with an upcoming gathering whose deadline has not passed and chooses "Invite members"
- **THEN** the page `/projects/<id>/invite` opens

#### Scenario: Button disabled with its reason
- **WHEN** an organizer opens the page of a project whose only gatherings are cancelled, have begun or have a passed deadline
- **THEN** "Invite members" carries `aria-disabled="true"`, can take the focus, has the paragraph "Create an upcoming gathering first." below it as its description and pressing it leaves the page as it is

#### Scenario: Creating sends no mail
- **WHEN** an organizer creates a project and then a gathering in it
- **THEN** the outbox of mails holds no new mail

### Requirement: Selection of members for a project
The page at `/projects/<id>/invite` SHALL be the selection of members of a gathering with its steps "Choice" and "Check", the preselection, the search, the view, the status line and the history of the steps as "Invite active members" in `invitations` describes them, with the differences this requirement names. Below the heading "Invite members", in German "Mitglieder einladen", the step "Choice" SHALL say in muted text "to {name} with {count} upcoming gatherings", in German "zu {name} mit {count} kommenden Treffen", and for one gathering "to {name} with one upcoming gathering", in German "zu {name} mit einem kommenden Treffen", where `{count}` counts the gatherings of the project that have neither ended nor been cancelled. A member of the line-up SHALL have no check box and carry "in the line-up", in German "wirkt mit". An asked member SHALL have no check box and carry "asked", in German "angefragt". Inactive members SHALL be missing. The preselection "Line-up of a project" SHALL not offer the own project. Opening the page while no gathering of the project takes responses SHALL lead to the page of the project.

#### Scenario: Rows of the choice
- **WHEN** an organizer opens the selection of Weihnachtsoratorium with 3 upcoming gatherings while Clara is in its line-up, Ben is asked, Mia is active and neither and Tom is inactive
- **THEN** the page shows "Invite members", "to Weihnachtsoratorium with 3 upcoming gatherings" muted below it, Clara's row reads "in the line-up" without a check box, Ben's row reads "asked" without a check box, Mia's row has a check box and Tom has no row

#### Scenario: No gathering takes responses
- **WHEN** an organizer opens `/projects/<id>/invite` for a project whose only upcoming gathering has a passed deadline
- **THEN** the page of the project opens

### Requirement: Preselection on the selection for a project
A preselection SHALL never tick a member who is asked or in the line-up. When it skipped asked members, the status line SHALL add after the sentence of the applied members "{skipped} asked members stay unticked.", in German "{skipped} angefragte Mitglieder bleiben ohne Häkchen.", and for one "One asked member stays unticked.", in German "Ein angefragtes Mitglied bleibt ohne Häkchen."

#### Scenario: All active members with asked members
- **WHEN** an organizer applies "All active members (5)" while 1 of the 5 is in the line-up and 2 are asked
- **THEN** the 2 other members are ticked and the status line reads "2 applied. 2 asked members stay unticked." followed by the count of selected members

#### Scenario: One asked member
- **WHEN** an organizer applies the invitees of a gathering, one of whom is asked
- **THEN** the status line contains "One asked member stays unticked."

### Requirement: Step "Check" of the selection for a project
The step "Check the invitation", in German "Einladung prüfen", SHALL read "{count} members receive an invitation to {name}. The mail names these {gatherings} gatherings.", in German "{count} Mitglieder bekommen eine Einladung zu {name}. Die Mail nennt diese {gatherings} Treffen.", and for one member "One member receives an invitation to {name}. The mail names these {gatherings} gatherings.", in German "Ein Mitglied bekommt eine Einladung zu {name}. Die Mail nennt diese {gatherings} Treffen." With one gathering the second sentence SHALL read "The mail names this gathering.", in German "Die Mail nennt dieses Treffen." A list of the gatherings that have neither ended nor been cancelled SHALL follow, each with title and days, by first day. The names per section, the warning, the button "Send {count} invitations", "Back to the choice" and the error alert SHALL stay as the selection of a gathering has them. The sentence "These are all active members who are not invited yet." SHALL not appear.

#### Scenario: Two members and three gatherings
- **WHEN** an organizer ticks two members on the selection of Weihnachtsoratorium with 3 upcoming gatherings and presses "Continue"
- **THEN** the step reads "2 members receive an invitation to Weihnachtsoratorium. The mail names these 3 gatherings.", lists the 3 gatherings with title and days by first day and offers "Send 2 invitations"

#### Scenario: One member and one gathering
- **WHEN** an organizer ticks one member on the selection of a project with one upcoming gathering and presses "Continue"
- **THEN** the step reads "One member receives an invitation to {name}. The mail names this gathering."

### Requirement: Sending the invitation to a project
After "Send {count} invitations" the page of the project SHALL open with the success alert `invitations-sent`, such as "12 members invited.", in German "12 Mitglieder eingeladen.", which takes the focus through `data-arrival-focus`. When sending fails, the step "Check" SHALL stay with every tick and show the error alert "The invitations were not sent. Try again." in the region of the step.

#### Scenario: Sent
- **WHEN** an organizer sends the invitation to 2 chosen members
- **THEN** the client sends `POST /api/projects/{id}/invitations` with exactly those two `memberIds` and the page of the project opens with "2 members invited." in a success alert that has the focus

#### Scenario: Sending fails
- **WHEN** the server answers the invitation with status 422 or 500
- **THEN** the step "Check" stays with every tick and shows "The invitations were not sent. Try again."

### Requirement: Route that invites members to a project
`POST /api/projects/{id}/invitations` SHALL take `memberIds` and invite the chosen members in one transaction. It SHALL answer 401 without an organizer session, 404 for an unknown project and 422 with the field `project` and the code `noOpenGathering` when no gathering of the project takes responses, and SHALL then create nothing. It SHALL skip a member who is inactive, asked already or in the line-up, and a member for whom the mail would name no gathering. For each other member it SHALL make the member asked, store the hash of a new secret of the link to the project in place of an old one, record each gathering the mail names for the member and queue one mail. It SHALL answer 201 with the count of invited members. `GET /api/projects/{id}/asked` SHALL list the ids of the asked members of the project for an organizer.

#### Scenario: Second press mails nobody twice
- **WHEN** an organizer invites Mia and Ben to a project and then sends the same request again
- **THEN** the first answer counts 2 and queues 2 mails, the second answer counts 0 and the outbox of mails holds no further mail

#### Scenario: Refused without a gathering that takes responses
- **WHEN** an organizer invites a member to a project whose only gatherings are cancelled or have begun
- **THEN** Adunata answers with status 422 and the code `noOpenGathering`, the member is not asked and the outbox of mails holds no new mail

#### Scenario: Members skipped
- **WHEN** an organizer invites an inactive member, a member of the line-up, an asked member and Mia
- **THEN** the answer counts 1 and only Mia gets a mail and is asked

#### Scenario: Member who left the line-up
- **WHEN** an organizer took Clara out of the line-up of the project and then invites her to it
- **THEN** Clara is asked and gets a mail with a new link to the project

#### Scenario: Asked members listed
- **WHEN** an organizer reads `GET /api/projects/{id}/asked` after Mia was invited to the project
- **THEN** the list holds the id of Mia

### Requirement: A new mail of the project replaces the link
Each mail of the project to a member SHALL store the hash of a new secret in place of the old one in the transaction that queues the mail, so the link of an earlier mail of the project stops working.

#### Scenario: Second mail invalidates the first link
- **WHEN** Clara was invited to a project, took the link of her mail, joined the line-up, was taken out of it and is invited again
- **THEN** the link of the first mail opens the page of an invalid link and the link of the second mail opens the project

### Requirement: Gatherings a mail of the project names
A mail of the project SHALL name each gathering of the project that has neither ended nor been cancelled, ordered by first day, also one that has begun or whose deadline has passed. It SHALL name no gathering where the member is taken out, and SHALL count as no notification there. A member counts as taken out here only where an organizer took the member off the gathering by hand. A member who left a line-up and is taken out only for that reason SHALL find the gathering named, because joining the line-up places the member there again.

#### Scenario: Past and cancelled gatherings missing
- **WHEN** a project has a past, a cancelled, a begun and two upcoming gatherings and an organizer invites a member
- **THEN** the mail names the begun gathering and the two upcoming gatherings by first day and neither the past nor the cancelled one

#### Scenario: Taken off by hand
- **WHEN** Clara was taken off the gathering "Stimmprobe" by hand and an organizer invites her to its project with the further gathering "Probe"
- **THEN** her mail names "Probe" and not "Stimmprobe"

### Requirement: Mail of a project
Each invited member SHALL receive one mail in the language of the member. Its subject SHALL read "Invitation: {name}, {count} gatherings", in German "Einladung: {name}, {count} Treffen", and with one named gathering "Invitation: {name}, one gathering", in German "Einladung: {name}, ein Treffen". Its preheader SHALL read "Will you take part? Tell us for each gathering whether you come.", in German "Wirkst du mit? Sag uns zu jedem Treffen, ob du kommst." The mail SHALL hold no description of the project, no place and no day strip in its head, and SHALL say "Maybe" and "take part" and never "tentative".

#### Scenario: Subject with several gatherings
- **WHEN** Adunata sends the mail of the project Weihnachtsoratorium 2027 with two named gatherings to an English-speaking member
- **THEN** the subject is "Invitation: Weihnachtsoratorium 2027, 2 gatherings"

#### Scenario: Subject with one gathering
- **WHEN** Adunata sends the mail of the project Passion with one named gathering to an English-speaking member
- **THEN** the subject is "Invitation: Passion, one gathering", in German "Einladung: Passion, ein Treffen"

#### Scenario: Preheader
- **WHEN** Adunata sends the mail of a project
- **THEN** the first element in `<body>` of the HTML part is hidden with `display:none` and `mso-hide:all` and holds "Will you take part? Tell us for each gathering whether you come.", and the plain text part does not hold that sentence

#### Scenario: No description
- **WHEN** Adunata sends the mail of a project with a description to a member
- **THEN** neither part of the mail holds the description and the HTML part holds no day strip

### Requirement: HTML part of the mail of a project
The HTML part SHALL show from top to bottom the hidden preheader, the frame with the name of the ensemble above the card, the name of the project as `h1`, in muted text "{span}, {count} gatherings", in German "{span}, {count} Treffen", with the count as `gatherings-count` forms it, so one gathering reads "{span}, 1 gathering", and with `{span}` formed like the span of a gathering from the earliest first day of the named gatherings to the latest last day of the named gatherings, the greeting `invitation-mail-greeting` 20 px below, the request "we are asking whether you take part in {name}. Tell us for each gathering below whether you come.", in German "wir fragen dich, ob du bei {name} mitwirkst. Sag uns zu jedem Treffen unten, ob du kommst.", 12 px below the greeting, the sentence "If you answer Yes or Maybe for a gathering, you join the line-up. If you do not take part, there is nothing to do.", in German "Sagst du ein Treffen mit Ja oder Vielleicht zu, wirkst du mit. Wirkst du nicht mit, musst du nichts tun.", 20 px below the request, the button `invitation-mail-button` with the link to the project, `invitation-mail-personal` in muted text, a rule with 24 px above and 16 px below, the named gatherings, the sentence about the calendar file in muted text and the footer with privacy notice and imprint. Each gathering SHALL be one row with 16 px between rows, showing the place line as `mail-place` forms it in muted italics, the title in 18 px inside a `strong`, the full date as `full-date-*` forms it and in muted text the line of its deadline. The titles SHALL be no headings.

#### Scenario: Order of the HTML part
- **WHEN** Adunata sends the mail of a project with two named gatherings to an English-speaking member
- **THEN** the HTML part holds, in this order, the preheader, the name of the project in the only `h1`, the span of the two gatherings followed by ", 2 gatherings", "Hello {firstName},", the request, the sentence about joining, the button "Answer now" with `/project#<secret>`, the personal note, an `hr`, the two gatherings by first day and "The attached file adds the gatherings to your calendar. That does not answer the invitation yet."

#### Scenario: Titles are no headings
- **WHEN** someone reads the HTML part of a mail of a project
- **THEN** each title of a gathering stands inside a `strong` with 18 px and no `h2` or `h3` holds it

### Requirement: Line of the deadline in the mail of a project
The line of the deadline of a gathering SHALL read "Answers until the end of {day}", in German "Antworten bis einschließlich {day}", with `{day}` as `invitation-mail-deadline` forms it. Without a deadline the line SHALL be missing. After the deadline it SHALL read "The deadline has passed.", in German "Die Frist ist abgelaufen." Once the gathering has begun and while it has not ended, it SHALL read "The gathering has begun.", in German "Das Treffen hat begonnen.", whether or not it has a deadline. Both parts of the mail SHALL hold the same lines.

#### Scenario: Open deadline
- **WHEN** a named gathering has the last day to answer February 25, 2027, which has not passed, and the member speaks English
- **THEN** both parts of the mail hold "Answers until the end of February 25, 2027", in German "Antworten bis einschließlich 25. Februar 2027", for that gathering

#### Scenario: Without a deadline
- **WHEN** a named gathering has no deadline and has not begun
- **THEN** its row shows place line, title and full date and no line of the deadline

#### Scenario: Passed deadline
- **WHEN** the deadline of a named gathering has passed and it has not begun
- **THEN** its row ends with "The deadline has passed."

#### Scenario: Begun gathering
- **WHEN** a named gathering began yesterday and ends tomorrow
- **THEN** its row ends with "The gathering has begun." and holds no line about the deadline

### Requirement: Plain text part of the mail of a project
The plain text part SHALL follow the order of the HTML part without the preheader, with the full link in place of the button and a line `---` in place of the rule. Each gathering SHALL be a block of lines with place line, title, full date and the line of its deadline where it has one, with an empty line between blocks. The name of the ensemble SHALL start the plain text part as "Name of the ensemble in the plain text part" of `mail-delivery` requires for every mail.

#### Scenario: English plain text with two gatherings
- **WHEN** Adunata sends the mail of Weihnachtsoratorium 2027 to the English-speaking member Mehmet on an instance without the name of the ensemble, naming "Probenwochenende Frühjahr" in Kloster Drübeck from Friday, March 12 to Sunday, March 14, 2027 with the last day to answer February 25, 2027 and "Generalprobe" in St. Sylvestri on Friday, December 17, 2027 with the last day to answer December 1, 2027
- **THEN** the plain text part reads, line by line: "Weihnachtsoratorium 2027", "March 12 – December 17, 2027, 2 gatherings", "", "Hello Mehmet,", "", "we are asking whether you take part in Weihnachtsoratorium 2027. Tell us for each gathering below whether you come.", "", "If you answer Yes or Maybe for a gathering, you join the line-up. If you do not take part, there is nothing to do.", "", "https://<public URL>/project#<secret>", "", "This link is personal. Please do not forward this mail, because it works without a password.", "", "---", "", "Kloster Drübeck, March 2027", "Probenwochenende Frühjahr", "Friday, March 12 to Sunday, March 14, 2027", "Answers until the end of February 25, 2027", "", "St. Sylvestri, December 2027", "Generalprobe", "Friday, December 17, 2027", "Answers until the end of December 1, 2027", "", "The attached file adds the gatherings to your calendar. That does not answer the invitation yet.", followed by the footer

#### Scenario: German plain text
- **WHEN** Adunata sends the same mail to a German-speaking member
- **THEN** the plain text part holds the German forms of the request, "we are asking whether you take part in Weihnachtsoratorium 2027.", in German "wir fragen dich, ob du bei Weihnachtsoratorium 2027 mitwirkst.", of the first line of a deadline, "Answers until the end of February 25, 2027", in German "Antworten bis einschließlich 25. Februar 2027", and of the calendar sentence, "The attached file adds the gatherings to your calendar. That does not answer the invitation yet.", in German "Die angehängte Datei trägt die Treffen in deinen Kalender ein. Damit hast du noch nicht geantwortet."

### Requirement: Calendar file of the mail of a project
Every mail of a project SHALL carry one calendar file with one `VEVENT` per named gathering, in the order of the gatherings in the mail. Each `VEVENT` SHALL equal the event of the calendar file of that single gathering, with the same `UID` and `SEQUENCE`, so a calendar that holds the single file of a gathering updates that entry and adds no second one. Adunata SHALL read every gathering in the transaction that queues the mail. The attachment SHALL be named `gathering.ics` as for every mail with a calendar file. The sentence about the calendar file SHALL be one catalog text with a selector on the number of named gatherings: with one gathering it SHALL read as `invitation-mail-calendar`, with several "The attached file adds the gatherings to your calendar. That does not answer the invitation yet.", in German "Die angehängte Datei trägt die Treffen in deinen Kalender ein. Damit hast du noch nicht geantwortet." The mail about a single gathering SHALL keep `invitation-mail-calendar`.

#### Scenario: One event per gathering
- **WHEN** Adunata sends the mail of a project with three named gatherings
- **THEN** its calendar file holds one `VCALENDAR` with three `VEVENT`, and each has the `UID` and `SEQUENCE` of the calendar file of its gathering

#### Scenario: Sentence with one gathering
- **WHEN** Adunata sends the mail of a project with one named gathering in English
- **THEN** the sentence about the calendar file reads "The attached file adds the gathering to your calendar. That does not answer the invitation yet."

### Requirement: A mail of the project notifies
A mail of the project SHALL count as the notification for each gathering it named to its member. Adunata SHALL record these gatherings per project and member. Every invitation of the member at such a gathering that is not taken out SHALL be notified, when the mail is queued for an invitation that exists then, and when a line-up creates it later, whether through the line-up of this or of another project and whether the member joins, turns active again or the gathering joins a project, so the outcome does not depend on whether the mail or the line-up came first. A line-up SHALL notify only an invitation that it creates or lets stand again after the member left a line-up, and only at a named gathering that is neither cancelled nor ended. Taking a member back at a gathering by hand SHALL leave the invitation not notified yet, as "Taking a member back" of `responses` states, also when a line-up places the member at another gathering later. An invitation that turns notified this way and has no personal link SHALL get one of its own without a mail. A gathering that joined the project after the mail SHALL not count as named. Deleting the project, the member or the gathering SHALL delete the record. The retention SHALL delete the record of a gathering together with its invitations.

#### Scenario: Join after the mail
- **WHEN** Mia was invited to a project with the gatherings "Probe" and "Konzert", a gathering "Generalprobe" then joins the project and Mia answers Yes to "Probe" through her link
- **THEN** Mia is in the line-up, "Probe" holds Yes, "Konzert" holds an invitation without a response that is notified and has an active link, "Generalprobe" holds an invitation marked "not notified yet" and the outbox of mails holds no new mail

#### Scenario: Added by hand after the mail
- **WHEN** Mia was invited to a project with the gathering "Konzert" and an organizer adds her to the line-up by hand
- **THEN** her invitation at "Konzert" is notified

#### Scenario: Invitation through another project
- **WHEN** Mia stands at "Konzert" through the line-up of Passion, not notified yet, and an organizer invites her to Weihnachtsoratorium, in which "Konzert" lies too
- **THEN** her invitation at "Konzert" is notified once the mail is queued

#### Scenario: Line-up of another project after the mail
- **WHEN** a mail of Weihnachtsoratorium named "Konzert" to Mia, who stood nowhere, and an organizer then adds her to the line-up of Passion, in which "Konzert" lies too
- **THEN** her invitation at "Konzert" is notified and has an active link

#### Scenario: Member who turns active after the mail
- **WHEN** a mail of the project named two gatherings to Clara, Clara turns inactive, answers Yes to the first and so joins the line-up, and an organizer then activates her
- **THEN** her new invitation at the second gathering is notified and has an active link

#### Scenario: Taken back by hand after the mail
- **WHEN** a mail of Weihnachtsoratorium named "Konzert" and "Probe" to Mia, who stands at "Konzert" through the line-up of Passion, an organizer takes her off "Konzert" and back and then adds her to the line-up of Weihnachtsoratorium
- **THEN** her invitation at "Konzert" is not notified yet and has no link, and her invitation at "Probe" is notified

#### Scenario: Cancelled named gathering
- **WHEN** a mail of the project named "Probe" and "Konzert" to Mia, "Probe" is then cancelled and an organizer adds her to the line-up
- **THEN** Mia has no invitation at "Probe" and a notified one at "Konzert"

#### Scenario: Ended named gathering
- **WHEN** a mail of the project named "Probe" and "Konzert" to Mia, "Probe" has ended since and an organizer adds her to the line-up
- **THEN** Mia has no invitation at "Probe" and a notified one at "Konzert"

## MODIFIED Requirements

### Requirement: Asked members of a project
An asked member SHALL be a member who was asked for a project and is not in its line-up. Adunata SHALL store an asked member per project together with the link of the member to that project. The first mail of the project to a member SHALL make the member asked and give the member a link to the project. Asking a member SHALL create no invitation, so an asked member stands at a gathering of the project only through another project. A member in the line-up of a project SHALL never be asked for it. The selection of members for a project SHALL mark asked members. No other page of organizers SHALL list asked members yet.

#### Scenario: Asked member stands nowhere
- **WHEN** an organizer invites a member who stands at no gathering to a project with two upcoming gatherings
- **THEN** the member is asked, has no invitation at either gathering, is not in the line-up of the project and the outbox of mails holds one mail of the project to the member

#### Scenario: Member of the line-up is not asked
- **WHEN** a member of the line-up of a project gets a link to that project
- **THEN** the member stays in the line-up and is not asked

### Requirement: Member who becomes active again
When a member of a line-up becomes active again, through the form of the member or the command that grants the organizer role, the member SHALL get an invitation at every gathering of each of the member's projects that is neither past nor cancelled and where the member has none. The invitation SHALL be notified where a mail of a project named the gathering to the member and "not notified yet" elsewhere. No mail SHALL go out.

#### Scenario: Activate a member of the line-up
- **WHEN** a member of the line-up of Weihnachtsoratorium was inactive while a gathering of the project was created and an organizer activates the member
- **THEN** the member has an invitation to that gathering, not notified yet, and the outbox of mails holds no new mail

#### Scenario: Activate a member after a mail of the project
- **WHEN** a mail of Weihnachtsoratorium named two gatherings to an asked member, who turned inactive and joined the line-up by answering Yes to the first, so the member has no invitation at the second, and an organizer then activates the member
- **THEN** the member has an invitation to the second gathering that is notified, and the outbox of mails holds no new mail

### Requirement: Joining the line-up by answering
The first Yes or Maybe of an asked member at a gathering of the project SHALL put the member in the line-up. The member SHALL then stand at every gathering as the line-up places members, with the answer at that gathering, each stored decline as No at its gathering that is neither past nor cancelled, notified at each other gathering that a mail of a project to this member named and that is neither cancelled nor ended, as "A mail of the project notifies" states, and "not notified yet" at the others. The member SHALL no longer be asked. Joining SHALL send no mail.

#### Scenario: Decline first, then Yes
- **WHEN** an asked member to whom no mail of the project named a gathering declined the first of three upcoming gatherings and then answers Yes at the second
- **THEN** the member is in the line-up, the first gathering holds No, the second Yes, the third an invitation without a response marked "not notified yet", and the outbox of mails holds no new mail

#### Scenario: Decline first, then Yes after a mail
- **WHEN** a mail of the project named three upcoming gatherings to an asked member, who declined the first and then answers Yes at the second
- **THEN** the first gathering holds No, the second Yes and the third an invitation without a response that is notified

#### Scenario: Two cards at once
- **WHEN** an asked member saves Yes on two cards at the same moment
- **THEN** the member is in the line-up once and both gatherings hold Yes

#### Scenario: Yes at a gathering of two projects
- **WHEN** a member stands at a gathering through the line-up of Passion, is asked for Weihnachtsoratorium, in which the gathering lies too, and answers Yes to it through the link to Weihnachtsoratorium
- **THEN** the invitation at the gathering holds Yes and the member is in the line-up of Weihnachtsoratorium and no longer asked for it

#### Scenario: Inactive asked member
- **WHEN** an inactive asked member declined one gathering and answers Maybe at another
- **THEN** the member is in the line-up and stands only at those two gatherings

### Requirement: Gathering draws from the line-up
When a gathering joins a project, by "Save" in its form or on creation from the page of the project, every active member of the line-up SHALL get an invitation to it at once, not notified yet unless a mail of a project to the member named the gathering, as "A mail of the project notifies" states, and no inactive member SHALL get one. Joining SHALL send no mail.

#### Scenario: New gathering in a project
- **WHEN** an organizer creates a gathering in a project whose line-up holds two active members and one inactive member
- **THEN** the gathering has two invitations, both not notified yet, none for the inactive member, and the outbox of mails holds no new mail

#### Scenario: New gathering in two projects
- **WHEN** an organizer creates a gathering in the projects Weihnachtsoratorium and Passion and a member is in both line-ups
- **THEN** the gathering has one invitation for that member

#### Scenario: Existing gathering joins a project
- **WHEN** an organizer ticks the project Weihnachtsoratorium in the form of a gathering without invited members and saves, and no mail of a project named the gathering to a member of its line-up
- **THEN** every active member of the line-up of Weihnachtsoratorium has an invitation to the gathering, not notified yet

#### Scenario: Gathering joins a project after a mail of another project
- **WHEN** a mail of Weihnachtsoratorium named "Konzert" to Mia, who is in the line-up of Passion, and an organizer then ticks Passion in the form of "Konzert" and saves
- **THEN** Mia's invitation at "Konzert" is notified and has an active link

### Requirement: Line-up stands at the gatherings
A member of the line-up SHALL stand at every gathering of the project that is neither past nor cancelled, unless the member is taken out there. Standing at a gathering SHALL mean having an invitation there that is not taken out. A member who joins the line-up SHALL get an invitation at each such gathering where the member has none, not notified yet unless a mail of a project to the member named the gathering. A member who joins again SHALL stand again, not notified yet, at each such gathering where the member was taken out by leaving the line-up, unless a mail of a project to the member named the gathering. A past or cancelled gathering SHALL gain nobody. A gathering in two projects SHALL hold every member of both line-ups, with one invitation and one response per member.

#### Scenario: Adding creates invitations at open gatherings only
- **WHEN** a project has an upcoming gathering, a running gathering, a past gathering and a cancelled gathering and an organizer adds a member to its line-up
- **THEN** the member has an invitation, not notified yet, at the upcoming and at the running gathering, none at the past and none at the cancelled gathering, and the outbox of mails holds no new mail

#### Scenario: Member in two line-ups
- **WHEN** a gathering lies in the projects Weihnachtsoratorium and Passion and an organizer adds a member to both line-ups
- **THEN** the member has one invitation at that gathering

#### Scenario: Existing response stays
- **WHEN** a member accepted a gathering of the project Passion and an organizer adds the member to the line-up of Weihnachtsoratorium, in which that gathering lies too
- **THEN** the member keeps the one invitation with the acceptance

#### Scenario: Joining again
- **WHEN** an organizer took Clara out of the line-up of Weihnachtsoratorium and later adds her again, and no mail of the project ever went to her
- **THEN** Clara stands again at every upcoming gathering of the project, not notified yet, without a response and without a link

#### Scenario: Taken off by hand stays taken out
- **WHEN** an organizer took Clara off the gathering "Stimmprobe", then took her out of the line-up and later adds her again
- **THEN** Clara stands at the other upcoming gatherings of the project and stays taken out at "Stimmprobe"

### Requirement: Section "Line-up" on the page of a project
Below the section "Gatherings" the page of a project SHALL show the section "Line-up": the heading `h2` with the count, "Line-up (25)", in German "Mitwirkende (25)", counting inactive members, then, muted and only while the line-up has an inactive member, "one of them inactive", in German "davon eines inaktiv", or "2 of them inactive", in German "davon 2 inaktiv", then its actions: first "Invite members", in German "Mitglieder einladen", with the primary variant as "Action "Invite members" in the section "Line-up"" describes, then "Edit line-up", in German "Mitwirkende bearbeiten", with the variant `outline`, which opens the page "Edit line-up".

#### Scenario: Count with inactive members
- **WHEN** an organizer opens the page of a project whose line-up holds 25 members, 2 of them inactive
- **THEN** the section reads "Line-up (25)" as `h2`, "2 of them inactive" muted below it and offers "Invite members" and then "Edit line-up"

#### Scenario: One inactive member
- **WHEN** the line-up holds 5 members and one of them is inactive
- **THEN** the line below the heading reads "one of them inactive"

#### Scenario: No inactive member
- **WHEN** every member of the line-up is active
- **THEN** the section shows no line about inactive members
