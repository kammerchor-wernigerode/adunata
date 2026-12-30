# invitations Specification

## Purpose
Lets organizers invite members to a gathering by mail and gives each invited member a personal link to answer without an account.

## Requirements

### Requirement: Invite active members
An organizer SHALL invite members to an open gathering by choosing them on a page of the gathering with the steps "Choice" and "Check", and SHALL send only from the step "Check". Opening the page and ticking SHALL send no mail. The step "Choice" SHALL list every active member sorted by last name with name and section and SHALL start with no tick. Members who are not active SHALL not appear. The client SHALL send the chosen members as `memberIds`.

#### Scenario: Choice starts empty
- **WHEN** an organizer opens the choice of an open gathering with 3 active members, one inactive member and nobody invited
- **THEN** the page shows the heading "Invite members", in German "Mitglieder einladen", 3 rows without a tick, no row of the inactive member and the status "0 of 3 active members selected", in German "0 von 3 aktiven Mitgliedern ausgewählt", and no mail is queued

#### Scenario: Continue without a tick
- **WHEN** an organizer presses "Continue", in German "Weiter", without a tick
- **THEN** the page stays on the step "Choice" and shows the error alert "Choose at least one member.", in German "Wähle mindestens ein Mitglied."

#### Scenario: Invite everyone
- **WHEN** an organizer applies "All active members" on a gathering without invitations, presses "Continue" and then "Send {count} invitations"
- **THEN** Adunata creates one invitation per active member and queues one mail per invitation

#### Scenario: Invite a subset
- **WHEN** an organizer ticks two active members and presses "Send 2 invitations" in the step "Check"
- **THEN** the client sends `POST /api/gatherings/{id}/invitations` with exactly those two `memberIds`, Adunata creates invitations and queues mail for those two members only, and the overview opens with the success alert "2 members invited.", in German "2 Mitglieder eingeladen.", which has the focus

#### Scenario: Sending fails
- **WHEN** the server answers the invitation with status 500
- **THEN** the step "Check" stays with every tick and shows the error alert "Adunata could not do this. If it happens again, tell the operator the error {id}.", in German "Adunata konnte das nicht ausführen. Passiert es wieder, nenne dem Betreiber den Fehler {id}."

#### Scenario: Gathering cancelled meanwhile
- **WHEN** another organizer cancelled the gathering after the step "Check" opened and an organizer presses "Send {count} invitations"
- **THEN** the step "Check" stays with every tick and shows the error alert "This gathering was cancelled in the meantime.", in German "Dieses Treffen wurde inzwischen abgesagt."

#### Scenario: Gathering joined a project meanwhile
- **WHEN** the server answers the invitation with status 422 and the code `inProject`
- **THEN** the step "Check" stays with every tick and shows "This gathering belongs to a project now. Invite members through the project.", in German "Dieses Treffen gehört jetzt zu einem Projekt. Lade Mitglieder über das Projekt ein."

### Requirement: Invited members in the choice
A member who is invited to the gathering already SHALL carry "invited", in German "eingeladen", and have no check box.

#### Scenario: Invited member has no check box
- **WHEN** an organizer opens the choice of a gathering to which one of 3 active members is invited
- **THEN** that member's row reads "invited", in German "eingeladen", and has no check box, and the other two rows have one

### Requirement: Options of the preselection
The combobox "Apply a preselection", in German "Vorauswahl übernehmen", SHALL offer the invitees of each upcoming gathering with at least one invitation by first day, then of each gathering of the last twelve months newest first, cancelled ones included and the own gathering excluded, each named with title, span and count of invitations, and after a separator "All active members ({count})", in German "Alle aktiven Mitglieder ({count})".

#### Scenario: Options of the preselection
- **WHEN** an organizer opens "Choose a preselection", in German "Wähle eine Vorauswahl", on a gathering while one upcoming gathering has invitations, one upcoming gathering has none, one gathering ended two months ago and one ended fourteen months ago
- **THEN** the group "Invitees of a gathering", in German "Eingeladene eines Treffens", lists the upcoming gathering with invitations and then the one that ended two months ago, each with title, span and count, without the own gathering, followed by "All active members ({count})"

### Requirement: Applying a preselection
Applying a preselection SHALL tick each active member of it who is not invited to this gathering and SHALL never remove a tick.

#### Scenario: Preselection adds ticks
- **WHEN** an organizer ticks member A by hand and applies the preselection of an earlier gathering whose invitees are members B and C, and C is invited to this gathering already
- **THEN** A and B are ticked, C stays without check box and the status line starts with "1 applied.", in German "1 übernommen."

#### Scenario: Preselection of all active members
- **WHEN** an organizer with one member ticked by hand applies "All active members (3)" on a gathering without invitations
- **THEN** all 3 active members are ticked and the status line starts with "3 applied, 1 of them were ticked already.", in German "3 übernommen, 1 davon waren schon angehakt."

### Requirement: Check step of the invitation
The step "Check" SHALL name the count and the names of the chosen members per section in the order of the sections, members without a section last under "No section", in German "Ohne Register". When the chosen members are every active member who is not invited yet, it SHALL say "These are all active members who are not invited yet.", in German "Das sind alle aktiven Mitglieder, die noch nicht eingeladen sind."

#### Scenario: Check names the chosen members
- **WHEN** an organizer ticks Miriam Çelik and Hannah Grünewald of the section "Alto" and presses "Continue"
- **THEN** the step "Check" shows "Check the invitation", in German "Einladung prüfen", "2 members receive an invitation to {title}.", "Alto: Miriam Çelik, Hannah Grünewald", "A sent mail cannot be called back.", in German "Eine verschickte Mail lässt sich nicht zurückholen.", and the button "Send 2 invitations", in German "2 Einladungen senden"

#### Scenario: Check covers everyone
- **WHEN** an organizer ticks every active member who is not invited yet and presses "Continue"
- **THEN** the step "Check" shows "These are all active members who are not invited yet."

### Requirement: Browser history of the invitation steps
Each step SHALL have its own entry in the browser history, and the Back key and a reload SHALL keep the step, every tick, the search and the view, also when the browser refuses to write to the session storage. A reload SHALL never bring back the choice that an entry started with once the organizer has changed it. The only exception are changes that the page may not write to the history under the requirement "Limit of history writes for changes of the choice".

#### Scenario: Back key keeps the ticks
- **WHEN** an organizer with two ticks opens the step "Check" and presses the Back key of the browser
- **THEN** the step "Choice" shows with both ticks

#### Scenario: Reload keeps the step
- **WHEN** an organizer reloads the page in the step "Check"
- **THEN** the step "Check" shows with the same members

#### Scenario: Reload keeps the choice
- **WHEN** an organizer ticks two members, enters a search, switches the view to "Selected" and reloads the page in the step "Choice"
- **THEN** the step "Choice" shows with both ticks, the search and the view "Selected"

#### Scenario: Reload keeps a removed tick without session storage
- **WHEN** the browser refuses to write to the session storage and an organizer opens the choice for a project through "Invite again" with Mia and Ben ticked, removes the tick of Ben and reloads the page
- **THEN** the step "Choice" shows with Mia ticked and Ben not ticked

#### Scenario: Reload keeps every change without session storage
- **WHEN** the browser refuses to write to the session storage and an organizer ticks two members for a gathering, enters a search, switches the view to "Selected" and reloads the page in the step "Choice"
- **THEN** the step "Choice" shows with both ticks, the search and the view "Selected"

#### Scenario: New invitation starts empty
- **WHEN** an organizer ticks a member, leaves the step "Choice" through "Cancel" and presses the button that opens the choice again
- **THEN** the step "Choice" shows without a tick, and going back in the history to the first step "Choice" shows it with the tick

#### Scenario: Back to a choice in the view "Selected"
- **WHEN** an organizer ticks a member, switches the view to "Selected", leaves through "Cancel", opens the choice again and goes back in the history to the first step "Choice"
- **THEN** the view "Selected" lists the ticked member and the text "Nobody is selected yet." does not show

#### Scenario: Check without a tick
- **WHEN** an organizer opens the address of the step "Check" without any tick
- **THEN** the page shows the step "Choice"

### Requirement: Limits of inviting members
Adunata SHALL invite each member at most once per gathering. Adunata SHALL refuse invitations and resends of an invitation for a gathering that is cancelled or has ended. Deactivating a member SHALL leave the member's existing invitations and links working.

#### Scenario: Closed gathering
- **WHEN** an organizer opens the address of the choice of a cancelled or ended gathering
- **THEN** the overview of the gathering opens

#### Scenario: Ended gathering
- **WHEN** an organizer tries to invite members to a gathering whose last day has passed
- **THEN** Adunata refuses and creates no invitation

#### Scenario: Member added later
- **WHEN** an organizer adds a member after the first round of invitations and applies "All active members" in the choice
- **THEN** only the new member gets a tick and only the new member is invited

### Requirement: Invitation mail
The invitation mail SHALL name the gathering, its places joined as "Joined places" of `gatherings` describes, and its span and SHALL contain the member's personal link. For a gathering without a place it SHALL show the text of "Place that follows" of `gatherings` in place of the joined places. It SHALL be written in the member's language. It SHALL link the privacy notice and the imprint when the operator configured them, inside the surface after the content.

#### Scenario: Mail content
- **WHEN** Adunata sends an invitation to a member whose language is German
- **THEN** the mail is in German and contains the title, the joined places, span and personal link of the gathering

#### Scenario: Two places in the head
- **WHEN** Adunata invites a member whose language is German to a gathering at "Köln" and "Düsseldorf" in March 2027
- **THEN** both parts open with the place line "Köln and Düsseldorf, March 2027", in German "Köln und Düsseldorf, März 2027"

#### Scenario: No place yet
- **WHEN** Adunata invites or reminds a member about a gathering without a place in March 2027
- **THEN** both parts of the mail open with the place line "Place to follow, March 2027", in German "Ort folgt, März 2027", as "Place that follows" of `gatherings` says

### Requirement: Subject of the invitation mail
The subject of the invitation mail SHALL name the title and the span of a gathering without times, or the times of a gathering with times as "Times in the invitation mail and the reminder mail" says, separated by a comma.

#### Scenario: Subject names title and span
- **WHEN** Adunata sends an invitation for the gathering "Probenwochenende" without times from 12 to 14 March 2027 to a member whose language is German
- **THEN** the subject of the mail is `Invitation: Probenwochenende, March 12–14, 2027`, in German `Einladung: Probenwochenende, 12.–14. März 2027`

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

### Requirement: Project in the head of the invitation mail
For a gathering in one or more projects the head SHALL end below the full date with "Part of {names}", in German "Teil des Projekts {names}" for one project and "Teil der Projekte {names}" for several, as a muted paragraph with `class="muted"` in 14 px in the sans-serif typeface. The mail SHALL hold no link to a project and no description of a project, and its subject, its preheader and its calendar file SHALL stay as they are without a project.

#### Scenario: Head of a gathering in a project
- **WHEN** an organizer invites a member whose language is English to the gathering of the scenario "Head and button of the HTML part", which lies in the project "Weihnachtsoratorium 2027", or resends the invitation
- **THEN** the HTML part shows "Part of Weihnachtsoratorium 2027" directly after the full date and before the greeting, as a paragraph with `class="muted"` in 14 px that sets no font family of its own
- **AND** a member whose language is German gets the German text instead: "Part of Weihnachtsoratorium 2027", in German "Teil des Projekts Weihnachtsoratorium 2027"
- **AND** the mail holds no link to a page under `/projects`, its subject and preheader equal those of the same gathering without a project, and its calendar file names no project

#### Scenario: Two projects with long names in the head
- **WHEN** Adunata invites a member whose language is English to a gathering in two projects whose names have 100 characters each
- **THEN** the HTML part shows both full names by name ignoring case joined by " and ", in German " und ", after "Part of", in German "Teil der Projekte"

#### Scenario: Project name with markup
- **WHEN** a gathering lies in the project `<b>Passion</b>` and Adunata sends the invitation to a member whose language is English
- **THEN** the HTML part shows "Part of <b>Passion</b>" as written and holds no `<b>` element from it

#### Scenario: Head of a gathering without a project
- **WHEN** Adunata invites a member to a gathering that lies in no project
- **THEN** the HTML part holds no "Part of", in German "Teil des Projekts" or "Teil der Projekte", and the greeting follows the full date

### Requirement: Plain text part of the invitation mail
The plain text part of the invitation mail SHALL carry the same content in the same order, opening with the place line, the title and the full date, with the times of a gathering that has them, on their own lines and showing the full personal link where the HTML part shows the button.

#### Scenario: Plain text part
- **WHEN** Adunata queues the invitation mail of the scenario "Head and button of the HTML part"
- **THEN** the plain text part starts with the lines "Kloster Drübeck, March 2027", "Probenwochenende" and "Friday, March 12 to Sunday, March 14, 2027", in German "Kloster Drübeck, März 2027", "Probenwochenende" and "Freitag, 12. bis Sonntag, 14. März 2027", and holds the full personal link on a line of its own

### Requirement: Project line in the plain text part of the invitation mail
For a gathering in one or more projects the plain text part of the invitation mail SHALL hold the line "Part of {names}", in German "Teil des Projekts {names}" for one project and "Teil der Projekte {names}" for several, on a line of its own after the full date, before the empty line and the greeting.

#### Scenario: Plain text part of a gathering in a project
- **WHEN** Adunata invites the member Mehmet whose language is English to the gathering "Probenwochenende Frühjahr" at Kloster Drübeck from 12 to 14 March 2027, which lies in the project "Weihnachtsoratorium 2027"
- **THEN** the plain text part starts with the lines "Kloster Drübeck, March 2027", "Probenwochenende Frühjahr", "Friday, March 12 to Sunday, March 14, 2027" and "Part of Weihnachtsoratorium 2027", followed by an empty line and "Hello Mehmet,"
- **AND** a member whose language is German gets the German texts instead: the place line "Kloster Drübeck, March 2027", in German "Kloster Drübeck, März 2027", the full date "Friday, March 12 to Sunday, March 14, 2027", in German "Freitag, 12. bis Sonntag, 14. März 2027", the fourth line "Part of Weihnachtsoratorium 2027", in German "Teil des Projekts Weihnachtsoratorium 2027", and the greeting after the empty line "Hello Mehmet,", in German "Hallo Mehmet,"

#### Scenario: Plain text part of a gathering in two projects
- **WHEN** Adunata invites a member to a gathering in the projects "Weihnachtsoratorium 2027" and "Passion 2028"
- **THEN** the fourth line of the plain text part reads "Part of Passion 2028 and Weihnachtsoratorium 2027", in German "Teil der Projekte Passion 2028 und Weihnachtsoratorium 2027"

#### Scenario: Plain text part of a gathering without a project
- **WHEN** Adunata invites a member to a gathering that lies in no project
- **THEN** the plain text part holds no "Part of", in German "Teil des Projekts" or "Teil der Projekte", and the full date is followed by an empty line and the greeting

### Requirement: Personal link
Each notified invitation SHALL have its own link that identifies it through a random secret of at least 128 bits. An invitation that is not notified SHALL have no link. Adunata SHALL store only a hash of the secret.

#### Scenario: Open a valid link
- **WHEN** a member opens the personal link of an invitation
- **THEN** Adunata shows the response form for that invitation without asking for a sign-in

#### Scenario: Guessed link
- **WHEN** someone opens a link with a secret that matches neither an invitation nor a link to a project
- **THEN** Adunata shows a page that says the link is invalid and reveals no gathering or member

### Requirement: Scope of the personal link
The link SHALL grant access to that one invitation and nothing else. The one exception is the link of a member who leaves a gathering because it joins a project and becomes asked there. That link SHALL stop opening the gathering and SHALL open the project instead, as "Old link to a gathering in a project" of `projects` describes.

#### Scenario: Link of a member who became asked
- **WHEN** Clara declined the gathering "Adventssingen", it joins the project Weihnachtsoratorium and Clara opens her link to "Adventssingen"
- **THEN** `GET /api/invitation` with her secret answers with status 404 and the browser shows the page of Clara in Weihnachtsoratorium at `/project`

### Requirement: Contact on the page of an invalid link
When the operator set a contact mail address, the page of an invalid link SHALL show it after its text in one sentence, as a link that opens a new mail to that address.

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
An organizer SHALL be able to resend an invitation. The page of one invitation SHALL offer it as "Send invitation", in German "Einladung senden". Resending SHALL create a new link and revoke the old one. An organizer SHALL be able to revoke a link without sending a new one.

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
An organizer SHALL be able to remind every member of a gathering who has not answered. The recipients SHALL be every notified invitation of the gathering that has no response and whose link is active, including invitations whose mail failed for good. A member who is not notified yet SHALL not be reminded. A tentative answer SHALL count as an answer.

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

#### Scenario: Not notified member is skipped
- **WHEN** a gathering has one pending notified invitation and one pending invitation that is not notified and an organizer reminds the pending members
- **THEN** Adunata queues a reminder for the notified member only and reports a count of 1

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

### Requirement: Reminders of deactivated members
For a gathering without a project the recipients SHALL include invitations of deactivated members. For a gathering in a project they SHALL include only active members.

#### Scenario: Inactive member in a project is skipped
- **WHEN** a gathering in a project has pending notified invitations of one active and one inactive member and an organizer reminds the pending members
- **THEN** Adunata queues a reminder for the active member only

#### Scenario: Inactive member without a project
- **WHEN** a gathering without a project has a pending notified invitation of an inactive member and an organizer reminds the pending members
- **THEN** Adunata queues a reminder for that member

### Requirement: Language and subject of the reminder mail
The reminder mail SHALL be written in the member's language. Its subject SHALL start with `Reminder:`, in German `Erinnerung:`, and then name the title and the span of a gathering without times, or the times of a gathering with times, separated by a comma, as the invitation does.

#### Scenario: Subject of a German reminder
- **WHEN** Adunata reminds a member whose language is German for the gathering "Probenwochenende" from 12 to 14 March 2027
- **THEN** the subject of the mail is the German `Erinnerung: Probenwochenende, 12.–14. März 2027`

#### Scenario: Subject of an English reminder
- **WHEN** Adunata reminds a member whose language is English for the same gathering
- **THEN** the subject of the mail starts with `Reminder: Probenwochenende, `

### Requirement: Reminder mail
The body of the reminder mail SHALL follow the invitation mail, with the head of a mail about a gathering, the new personal link as the button "Answer now", in German "Jetzt antworten", and the links to the privacy notice and the imprint when the operator configured them. In place of the request to answer it SHALL say that no answer has arrived yet, with the last day to answer when there is one, and how to answer.

#### Scenario: Reminder content
- **WHEN** Adunata reminds a member and the operator configured a privacy notice and an imprint
- **THEN** the mail says that no answer has arrived yet and contains the title, location, span, the new personal link and both legal links

#### Scenario: Reminder without a deadline
- **WHEN** Adunata reminds a member whose language is German for a gathering without a deadline
- **THEN** the sentence after the greeting reads "we have no answer from you yet.", in German "von dir ist noch keine Antwort eingegangen."

### Requirement: Reply lines of the reminder mail
When the operator set neither the name of the ensemble nor a contact mail address, the reminder mail SHALL say that a reply to the mail does not reach Adunata. With a contact mail address, its reply lines SHALL follow the requirement on the reply lines with a contact mail address in the capability `mail-delivery`.

#### Scenario: Reply by mail
- **WHEN** Adunata reminds a member whose language is German and the operator set neither the name of the ensemble nor a contact mail address
- **THEN** the HTML part holds "Answer with the button. A reply to this mail does not reach Adunata.", in German "Antworte über den Button. Eine Antwort auf diese Mail kommt bei Adunata nicht an." and the plain text part holds "Answer through the link. A reply to this mail does not reach Adunata.", in German "Antworte über den Link. Eine Antwort auf diese Mail kommt bei Adunata nicht an."

#### Scenario: Reply by mail with a contact mail address
- **WHEN** Adunata reminds a member and the operator set a contact mail address
- **THEN** the HTML part holds "Answer with the button.", in German "Antworte über den Button.", the plain text part holds "Answer through the link.", in German "Antworte über den Link.", and neither part holds "A reply to this mail", in German "Eine Antwort auf diese Mail"

### Requirement: Project in the head of the reminder mail
For a gathering in one or more projects its head SHALL show "Part of {names}", in German "Teil des Projekts {names}" for one project and "Teil der Projekte {names}" for several, in both parts as the invitation mail does.

#### Scenario: Reminder of a gathering in a project
- **WHEN** Adunata reminds the member Mehmet whose language is English of the gathering "Probenwochenende Frühjahr" at Kloster Drübeck from 12 to 14 March 2027, which lies in the project "Weihnachtsoratorium 2027"
- **THEN** the plain text part starts with the lines "Kloster Drübeck, March 2027", "Probenwochenende Frühjahr", "Friday, March 12 to Sunday, March 14, 2027" and "Part of Weihnachtsoratorium 2027", followed by an empty line and "Hello Mehmet,"
- **AND** the HTML part shows "Part of Weihnachtsoratorium 2027" after the full date and before the greeting as a paragraph with `class="muted"` in 14 px
- **AND** a member whose language is German gets the German texts instead: the place line "Kloster Drübeck, March 2027", in German "Kloster Drübeck, März 2027", the full date "Friday, March 12 to Sunday, March 14, 2027", in German "Freitag, 12. bis Sonntag, 14. März 2027", the fourth line "Part of Weihnachtsoratorium 2027", in German "Teil des Projekts Weihnachtsoratorium 2027", and the greeting after the empty line "Hello Mehmet,", in German "Hallo Mehmet,", and the HTML part shows "Part of Weihnachtsoratorium 2027", in German "Teil des Projekts Weihnachtsoratorium 2027"

### Requirement: Reminder mail with the name of the ensemble
When the operator set the name of the ensemble and no contact mail address, the reply lines of the reminder mail SHALL follow the requirement on the reply lines of the reminder with the name in the capability `mail-delivery`.

#### Scenario: Reply by mail with the name
- **WHEN** Adunata reminds a member and the operator set the name of the ensemble and no contact mail address
- **THEN** the reply lines of the reminder hold no "Adunata"

### Requirement: Reminders end at the deadline
Adunata SHALL refuse to remind pending members once the deadline for responses of the gathering has passed, with status 422 and the error code `deadlinePassed` on the field `gathering`. It SHALL then change no link and queue no mail. A cancelled or ended gathering SHALL keep its error code, and a gathering that has begun SHALL keep the code `begun`. Inviting members and resending an invitation SHALL stay possible after the deadline until the gathering has ended.

#### Scenario: Remind after the deadline
- **WHEN** today is 8 March 2027, a gathering has the first day 14 March 2027 and a deadline of 7 days and an organizer reminds its pending members
- **THEN** Adunata answers with status 422 and `{"errors":[{"field":"gathering","code":"deadlinePassed"}]}`, changes no link and queues no mail

#### Scenario: Remind on the last day to answer
- **WHEN** today is 7 March 2027 for the same gathering and an organizer reminds its pending members
- **THEN** Adunata queues a reminder for each of them

#### Scenario: Invite and resend after the deadline
- **WHEN** the deadline of a gathering has passed, it has not begun and an organizer invites a member or resends an invitation
- **THEN** Adunata accepts and queues the mail

### Requirement: Last day to answer in mails
When the gathering has a deadline, the invitation and reminder mails SHALL name the last day to answer as one date in the member's language, the last day included. An invitation sent after the deadline SHALL instead say that it passed and that the member can still decline through the link. Without a deadline both mails SHALL name no last day. An invitation composed once the gathering has begun SHALL instead say that the member can no longer respond, which wins over a passed deadline.

#### Scenario: Invitation with a deadline
- **WHEN** Adunata invites a member whose language is German to a gathering with the first day 14 March 2027 and a deadline of 7 days before 8 March 2027
- **THEN** both parts of the mail read "Please answer by the end of March 7, 2027.", in German "Bitte antworte bis einschließlich 7. März 2027.", and no German part reads "bis zum"

#### Scenario: Reminder with a deadline
- **WHEN** Adunata reminds a member whose language is English for the same gathering
- **THEN** the mail names `March 7, 2027` as the last day to answer with "by the end of"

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

### Requirement: Not notified invitations
An invitation SHALL record whether its member was notified of its gathering, by a mail about it, by a mail of a project that named it or by an answer through a link to a project. An invitation that the line-up creates SHALL be "not notified yet", in German "noch nicht benachrichtigt", without a mail and without a personal link, unless a mail of a project to its member named its gathering and the gathering is neither cancelled nor ended. It SHALL be pending and SHALL not count as revoked.

#### Scenario: Line-up creates an invitation without a link
- **WHEN** a member to whom no mail of the project went joins the line-up of a project with an upcoming gathering
- **THEN** the invitation of the member at that gathering is pending and not notified, has no personal link and no mail is queued for it

#### Scenario: No secret opens a not notified invitation
- **WHEN** someone opens a personal link with any secret while the only invitation of a gathering is not notified
- **THEN** Adunata shows the page of an invalid link and reveals no gathering or member

#### Scenario: Revoking leaves it not notified
- **WHEN** an organizer sends a revocation for an invitation that is not notified
- **THEN** the invitation stays not notified and no mail is queued

#### Scenario: Response by an organizer
- **WHEN** an organizer saves a response for a member whose invitation is not notified
- **THEN** Adunata stores the response and the invitation stays not notified

### Requirement: Notified invitations
An invitation that the action to invite or a resend creates SHALL be notified from the start. An invitation SHALL count as notified once its mail is queued, also when that mail fails later. A resend SHALL make an invitation that is not notified notified. Every invitation that existed before the line-up came SHALL count as notified.

#### Scenario: Invitation through the action to invite
- **WHEN** an organizer invites an active member to an open gathering in no project
- **THEN** the invitation is notified

#### Scenario: Failed mail stays notified
- **WHEN** the invitation mail of a notified invitation fails for good
- **THEN** the invitation stays notified and its row reads "mail failed", not "not notified yet"

#### Scenario: Resend notifies
- **WHEN** an organizer resends an invitation that is not notified
- **THEN** Adunata queues the invitation mail with a new personal link and the invitation is notified

#### Scenario: Invitations before the update
- **WHEN** an instance is updated to the version with line-ups with invitations of earlier versions
- **THEN** every one of them is notified

### Requirement: Notification by a mail of a project
A mail of a project that names the gathering of an invitation and goes to its member SHALL make the invitation notified when the mail is queued. It SHALL also make an invitation notified that a line-up creates later at that gathering while the gathering is neither cancelled nor ended.

#### Scenario: Mail of a project notifies
- **WHEN** a mail of a project named an upcoming gathering to a member who then joins the line-up of the project
- **THEN** the invitation of the member at that gathering is notified, its personal link is active and the overview of the gathering shows neither "not notified yet" nor "link revoked" for it

### Requirement: Link of an invitation notified by a project
An answer of its member through a link to a project SHALL make an invitation notified. An invitation that turns notified by a mail of a project or by such an answer SHALL get a personal link of its own when it was not notified before and has none, without a mail. A link that an organizer revoked SHALL stay revoked.

#### Scenario: Answer through a link to a project notifies
- **WHEN** a member of the line-up whose invitation is not notified answers its gathering through the link to the project
- **THEN** the invitation is notified, its personal link is active and no mail is queued

#### Scenario: Answer through a link to a project after a revocation
- **WHEN** an organizer revoked the link of a notified invitation and its member answers the gathering through the link to the project
- **THEN** Adunata stores the answer and the invitation stays notified with its link revoked

### Requirement: Notify the line-up at a gathering
"Notify line-up" on the page of a gathering, in German "Mitwirkende benachrichtigen", SHALL send the invitation mail, with its calendar file and a new personal link, to every active member at the gathering who is not notified yet, SHALL make each of these invitations notified and SHALL report their count. Inactive members SHALL stay not notified.

#### Scenario: Notify the line-up
- **WHEN** a gathering has three invitations that are not notified, two of active members and one of an inactive member, and one notified invitation, and an organizer notifies the members
- **THEN** Adunata queues the invitation mail with the calendar file `gathering.ics` for the two active members only, both invitations are notified, the inactive member stays not notified and Adunata reports a count of 2

#### Scenario: Nobody to notify
- **WHEN** every active member at a gathering is notified and an organizer notifies the members
- **THEN** Adunata queues no mail and reports a count of 0

#### Scenario: No organizer session
- **WHEN** a request to notify the members of a gathering comes without a valid organizer session
- **THEN** Adunata answers with status 401 and queues no mail

### Requirement: Gatherings whose line-up can be notified
Adunata SHALL refuse "Notify line-up" for a gathering that is cancelled or has ended, with the same errors as a resend, and SHALL accept it after the first day and after the deadline.

#### Scenario: Cancelled gathering
- **WHEN** an organizer notifies the members of a cancelled gathering
- **THEN** Adunata answers with status 422 and `{"errors":[{"field":"gathering","code":"cancelled"}]}` and queues no mail

#### Scenario: Ended gathering
- **WHEN** an organizer notifies the members of a gathering whose last day has passed
- **THEN** Adunata answers with status 422 and `{"errors":[{"field":"gathering","code":"ended"}]}` and queues no mail

#### Scenario: Gathering has begun
- **WHEN** a gathering has begun and has not ended and an organizer notifies its members
- **THEN** Adunata queues the mails

### Requirement: No plain invitation to a gathering in a project
A member SHALL reach a gathering of a project only through the line-up. Adunata SHALL refuse `POST /api/gatherings/{id}/invitations` for a gathering that lies in a project, with status 422 and the code `inProject` on the field `gathering`, and SHALL create no invitation and queue no mail.

#### Scenario: Invitation to a gathering in a project
- **WHEN** an organizer sends `POST /api/gatherings/{id}/invitations` with one active member for a gathering that lies in a project
- **THEN** Adunata answers with status 422 and `{"errors":[{"field":"gathering","code":"inProject"}]}`, creates no invitation and queues no mail

#### Scenario: Gathering without a project
- **WHEN** an organizer invites one active member to an open gathering that lies in no project
- **THEN** Adunata creates the invitation and queues its mail as before

### Requirement: Shortcut "Line-up of a project"
The combobox "Apply a preselection" SHALL offer the group "Line-up of a project", in German "Mitwirkende eines Projekts", as its first group. It SHALL list every project with at least one active member in its line-up, in the order of projects, current projects first and past projects with the latest last day first, each named "{name} ({count})" with the number of its active members, such as "Passion 2028 (31)".

#### Scenario: Options of the shortcut
- **WHEN** an organizer opens "Choose a preselection" while the current project Passion 2028 has 31 active and 2 inactive members in its line-up, the past project Sommer has 12 active members, the current project Herbst has only inactive members, the project Winter has no line-up and an upcoming gathering has invitations
- **THEN** the first group "Line-up of a project" lists "Passion 2028 (31)" and then "Sommer (12)", without Herbst and Winter, followed by the group "Invitees of a gathering"

#### Scenario: No project with a line-up
- **WHEN** no project has an active member in its line-up
- **THEN** the combobox shows no group "Line-up of a project"

### Requirement: Applying the line-up of a project
Choosing a project SHALL tick each active member of its line-up who is not invited to the gathering, in addition to the ticks already set. It SHALL never remove a tick and never tick a member who is invited to the gathering already. The status line SHALL report the result as for the other options. A failed load of the line-up SHALL show the text of `error-unexpected` as for an earlier gathering and SHALL keep every tick.

#### Scenario: Line-up adds ticks
- **WHEN** an organizer ticks member A by hand and chooses a project whose line-up holds the active members B and C and the inactive member D, while C is invited to this gathering already
- **THEN** A and B are ticked, C stays without a check box, D has no row and the status line starts with "1 applied.", in German "1 übernommen."

#### Scenario: Member ticked already
- **WHEN** an organizer ticked member B by hand and chooses a project whose line-up holds the active members B and E
- **THEN** B and E are ticked and the status line starts with "2 applied, 1 of them were ticked already.", in German "2 übernommen, 1 davon waren schon angehakt."

#### Scenario: Failed load of the line-up
- **WHEN** the server answers the line-up of the chosen project with status 500
- **THEN** the bar shows the text of `error-unexpected` and every tick stays

### Requirement: Search of the preselection
The search field of "Apply a preselection" SHALL read "Search project or gathering", in German "Projekt oder Treffen suchen", and SHALL filter the group "Line-up of a project" as it filters the other groups. A project name of 100 characters SHALL break in the button and in the options and never be cut, and at 320 px and at 390 px with text at 200 % the page SHALL scroll only vertically while the options stand open.

#### Scenario: Search finds a project
- **WHEN** an organizer enters "Passion" in the search field of the combobox
- **THEN** the group "Line-up of a project" shows "Passion 2028 (31)" and no other project

#### Scenario: Long project name
- **WHEN** the combobox stands open at 390 px with text at 200 % and lists a project with a name of 100 characters without spaces
- **THEN** the whole name is visible in its option and the page has no horizontal scrollbar

### Requirement: Choice of a gathering in a project
The address `/gatherings/<id>/invite`, with or without the step "Check", SHALL open the overview of the gathering when the gathering lies in a project, because such a gathering draws its members from the line-up.

#### Scenario: Gathering in a project
- **WHEN** an organizer opens `/gatherings/<id>/invite` for an upcoming gathering that lies in the project Weihnachtsoratorium
- **THEN** the overview of the gathering opens

#### Scenario: Gathering without a project
- **WHEN** an organizer opens `/gatherings/<id>/invite` for an upcoming gathering without a project
- **THEN** the step "Choice" opens

### Requirement: Invitation to a gathering names its members
`POST /api/gatherings/{id}/invitations` SHALL name at least one member in `memberIds`. Adunata SHALL refuse a request without `memberIds` or with an empty list with status 422 and the code `required` on the field `memberIds`, whichever gathering it addresses, and SHALL create no invitation and queue no mail. A request without a valid organizer session SHALL still get status 401.

#### Scenario: Request without members
- **WHEN** an organizer sends `POST /api/gatherings/{id}/invitations` with the body `{}` for an open gathering while two active members are not invited
- **THEN** Adunata answers with status 422 and `{"errors":[{"field":"memberIds","code":"required"}]}`, creates no invitation and queues no mail

#### Scenario: Request with an empty list
- **WHEN** an organizer sends `POST /api/gatherings/{id}/invitations` with the body `{"memberIds":[]}` for an open gathering while two active members are not invited
- **THEN** Adunata answers with status 422 and `{"errors":[{"field":"memberIds","code":"required"}]}`, creates no invitation and queues no mail

### Requirement: Changes of the choice and the browser history
In the step "Choice" a tick, an edit of the search, a switch of the view and an applied preselection SHALL take effect without a write to the browser history while the browser accepts writes to the session storage. While it accepts them, only the first change at an address that names the step "Check" without a tick SHALL write once, to turn the address into that of the step "Choice".

#### Scenario: Many ticks in a row
- **WHEN** an organizer ticks 150 members in a row in the step "Choice"
- **THEN** all 150 members are ticked, the status line counts 150 selected members and the client has neither added nor replaced an entry of the history since the first tick

#### Scenario: Search, view and preselection
- **WHEN** an organizer edits the search, switches the view to "Selected" and back and applies a preselection in the step "Choice"
- **THEN** each change shows and the client has neither added nor replaced an entry of the history

#### Scenario: First tick at the address of the step "Check"
- **WHEN** an organizer opens the address of the step "Check" without any tick and ticks two members one after the other
- **THEN** the page stays on the step "Choice" with both ticks, the address no longer names the step "Check" and the client replaced one entry of the history

### Requirement: Changes of the choice while the session storage refuses writes
While the browser refuses writes to the session storage, each tick, edit of the search, switch of the view and applied preselection in the step "Choice" SHALL update the state of the current entry and SHALL add no entry.

#### Scenario: Ticks while the session storage refuses writes
- **WHEN** the browser refuses to write to the session storage and an organizer ticks two members one after the other in the step "Choice"
- **THEN** both members are ticked, the address and the number of entries of the history stay the same and the Back key leads to the page before the step "Choice"

### Requirement: Limit of history writes for changes of the choice
While the browser refuses writes to the session storage, the page SHALL write at most 50 changes of the step "Choice" within 30 seconds, so that the limit of the browser on writes to the history leaves room for the steps. A change beyond that SHALL still take effect on the page, and the next change it may write SHALL store the whole choice.

#### Scenario: Many changes while the session storage refuses writes
- **WHEN** the browser refuses to write to the session storage and an organizer makes 61 changes within 30 seconds in the step "Choice" and one more change after that time
- **THEN** every change shows, the page writes 50 of the first 61 changes to the history and the state of the entry holds the whole choice after the last change

### Requirement: Choice stored by "Continue"
While the browser refuses writes to the session storage, "Continue" SHALL store the choice in the entry of the step "Choice" outside of the limit of history writes when it leads to the step "Check". "Continue" without a tick stays in the step "Choice" and SHALL store nothing.

#### Scenario: Tick removed beyond the limit before "Continue"
- **WHEN** the browser refuses to write to the session storage, an organizer makes 50 changes within 30 seconds, removes a tick right after them, presses "Continue", reloads the page and goes back in the history
- **THEN** the step "Choice" shows without the removed tick and with every other tick

### Requirement: Empty list of the step "Choice"
When the step "Choice" has no active member to list, it SHALL show "No active members yet.", in German "Noch keine aktiven Mitglieder.", in place of the rows, whatever the search and the view are. Otherwise, when the view "Selected" holds nobody, it SHALL show "Nobody is selected yet.", in German "Noch niemand ausgewählt.", in place of the rows, whatever the search is. Both SHALL be muted text without a button. The view "Selected" SHALL list only members who have a check box.

#### Scenario: No active member
- **WHEN** an organizer opens the step "Choice" while no member is active
- **THEN** the place of the rows shows "No active members yet." without a button

#### Scenario: Nobody selected
- **WHEN** an organizer without a tick switches the view to "Selected"
- **THEN** the place of the rows shows "Nobody is selected yet." without a button

#### Scenario: Nobody selected with a search
- **WHEN** an organizer without a tick enters "xyz" in the search and switches the view to "Selected"
- **THEN** the place of the rows shows "Nobody is selected yet." and neither the text about the search nor "Reset search and filters"

#### Scenario: Last tick removed in the view "Selected"
- **WHEN** an organizer with one ticked member removes that tick in the view "Selected"
- **THEN** the row of the member stays without a tick and the text "Nobody is selected yet." does not show

#### Scenario: Selected member was invited meanwhile
- **WHEN** an organizer ticks one member for a gathering, switches the view to "Selected", sends the invitation and goes back in the history to the step "Choice"
- **THEN** the view "Selected" shows no row, the place of the rows shows "Nobody is selected yet." without a button and the status line counts 0 selected members

#### Scenario: One of two selected members was invited meanwhile
- **WHEN** the history shows a step "Choice" in the view "Selected" with the ticks of two members, of whom one has been invited to the gathering since
- **THEN** the view "Selected" lists only the other member, with a tick, and the status line counts one selected member

### Requirement: Search without a hit in the step "Choice"
When "Empty list of the step "Choice"" names no other text and the search leaves no row, alone or together with the view "Selected", the step "Choice" SHALL offer "Reset search and filters", in German "Suche und Filter zurücksetzen", which empties the search, chooses the view "All" and moves the focus to the search field.

#### Scenario: Search without a hit
- **WHEN** an organizer enters "xyz" in the search of the view "All" and no active member matches
- **THEN** the place of the rows shows "No member matches the search “xyz”." with the button "Reset search and filters"

#### Scenario: Search without a hit in the view "Selected"
- **WHEN** an organizer with one ticked member chooses the view "Selected", enters "xyz" in the search and then presses "Reset search and filters"
- **THEN** the place of the rows first shows "No member matches the search “xyz” and the filter.", then every active member stands under the view "All", the tick is still set and the search field has the focus

### Requirement: Notices of the step "Choice"
The sentence about an applied preselection, the alert about a preselection that failed to load and the alert "Choose at least one member." SHALL show only above the ticks they belong to. When the history moves to another entry that shows the step "Choice", they SHALL be gone. A preselection still loading at that moment SHALL change no tick and show no notice.

#### Scenario: Applied preselection and the Back key
- **WHEN** an organizer sends an invitation to a gathering, goes back in the history to the entry of the step "Check", which shows the step "Choice", applies a preselection there and goes back once more
- **THEN** the status line shows only the count of the ticks of the entry now shown and no sentence about an applied preselection

#### Scenario: Alert about a missing tick and the Back key
- **WHEN** an organizer sends an invitation to a gathering, goes back in the history to the entry of the step "Check", which shows the step "Choice", presses "Continue" without a tick and goes back once more
- **THEN** the alert "Choose at least one member." does not show

#### Scenario: Failed preselection and the Back key
- **WHEN** a preselection fails to load in the step "Choice" at the entry of the step "Check" and the organizer goes back in the history to the entry of the step "Choice"
- **THEN** the page shows no error alert

#### Scenario: Preselection still loading when the history moves
- **WHEN** an organizer chooses a preselection in the step "Choice", goes back in the history to another entry that shows the step "Choice" and the preselection finishes loading afterwards
- **THEN** the ticks of the entry now shown stay as they were and no notice shows

#### Scenario: Preselection still loading when the history moves back and forth
- **WHEN** an organizer chooses a preselection in the step "Choice", goes back in the history to another entry that shows the step "Choice", goes forward again and the preselection finishes loading afterwards
- **THEN** no tick changes and no notice shows

#### Scenario: Preselection applied at the address of the step "Check"
- **WHEN** an organizer opens the address of the step "Check" without any tick and applies "All active members (3)" as the first change
- **THEN** the address turns into that of the step "Choice", the status line starts with "3 applied." and the focus stays where it was after the option was chosen

### Requirement: Own state of each invitation
The steps "Choice" and "Check" of an invitation SHALL show only the ticks, the search, the view and the notices of that invitation. This holds between invitations to gatherings and to projects in both directions and from each step.

#### Scenario: Failed send and a jump to another invitation
- **WHEN** sending the invitation to a gathering fails and the organizer jumps in the history to the step "Check" of the invitation to another gathering
- **THEN** the alert about the failed send does not show there once the other page has loaded

#### Scenario: Jump to a sent invitation of another project
- **WHEN** an organizer jumps in the history from the invitation to one project to an entry of a sent invitation to another project
- **THEN** the step "Choice" of the other project shows without ticks and the address names the other project

### Requirement: Steps while the history moves to another page
While the history moves from an invitation to another page that is still loading, the page still shown SHALL offer no enabled control of either step. A page left from the step "Choice" SHALL hide the step, and a page left from the step "Check" SHALL keep it on display as the requirement "Step "Check" while the next page loads" describes. This holds between invitations to gatherings and to projects in both directions and from each step.

#### Scenario: Jump to the step "Check" of another invitation
- **WHEN** an organizer jumps in the history from the step "Choice" or "Check" of the invitation to one gathering or project to the step "Check" of the invitation to another one, whose page is still loading
- **THEN** no enabled button "Send invitation" shows until the other page has loaded, no member ticked for the other invitation shows until then, and "Send invitation" then invites the members ticked there to the other gathering or project

#### Scenario: Jump to the step "Choice" of another invitation
- **WHEN** an organizer jumps in the history from the step "Choice" or "Check" of the invitation to one gathering or project to the step "Choice" of the invitation to another one, whose page is still loading
- **THEN** no check box and no button "Continue" shows until the other page has loaded, and the step "Choice" then shows the ticks of the other invitation

#### Scenario: Leaving the entry of a sent invitation to a gathering
- **WHEN** an organizer goes back in the history to the step "Check" of an invitation to a gathering whose members are all invited, so that the step "Choice" shows, and opens another page that is still loading
- **THEN** neither the heading "Check the invitation" nor the names of the invited members show until the other page shows

### Requirement: Running send of an invitation
While a send of invitations to a gathering or a project runs, the step "Check" of the invitation to that gathering or project SHALL show "Send {count} invitations", in German "{count} Einladungen senden", disabled, also after the organizer has left the page and come back without a reload. No second request SHALL go out during that time. A running send SHALL not disable the button for another gathering or project. The button SHALL not wait for lists that load again after a successful send.

#### Scenario: Jump away and back during a send to a project
- **WHEN** an organizer presses "Send invitation" in the step "Check" for one project, jumps in the history to the invitation to another project, waits until it has loaded and jumps back before the server has answered
- **THEN** the step "Check" shows "Send invitation" disabled, a press on it sends nothing and the server has received exactly one `POST /api/projects/{id}/invitations`

#### Scenario: Jump away and back during a send to a gathering
- **WHEN** an organizer does the same with the invitations to two gatherings
- **THEN** the step "Check" shows "Send invitation" disabled, a press on it sends nothing and the server has received exactly one `POST /api/gatherings/{id}/invitations`

#### Scenario: Another invitation during a send
- **WHEN** an organizer presses "Send invitation" for one gathering or project and jumps in the history to the step "Check" of the invitation to another one before the server has answered
- **THEN** "Send invitation" is enabled there once the page has loaded, and a press on it sends the invitation to that other gathering or project

#### Scenario: Success after a jump away and back
- **WHEN** an organizer jumps away and back during a send and the server then answers with status 201 for one member
- **THEN** the page of the project or the overview of the gathering opens with "One member invited.", in German "Ein Mitglied eingeladen."

### Requirement: Members just invited to a gathering
The invitation to a gathering SHALL treat the members of a successful send as invited, also while the list of invitations still loads again.

#### Scenario: Return after a send while the invitations load again
- **WHEN** a send to a gathering has succeeded and the organizer goes back in the history to the step "Check" while the list of invitations still loads again
- **THEN** the page shows the step "Choice" with the invited member without a check box, and no "Send invitation"

### Requirement: Failed send of an invitation after a jump
When a send of invitations fails, the step "Check" of the invitation to that gathering or project SHALL show the text that "Text of a failed action" of `user-interface` gives as an error alert, or "The invitations were not sent. Try again." without a usable answer, and "Send {count} invitations" enabled while its ticks are those of the failed send or those that the organizer changed them to while it ran, also when another page was open at the moment the server answered.

#### Scenario: Failure after coming back
- **WHEN** an organizer jumps from the step "Check" to another invitation and back during a send and the server then answers with status 500
- **THEN** the step "Check" shows "Adunata could not do this. If it happens again, tell the operator the error {id}." and "Send invitation" enabled

#### Scenario: Failure while another page is open
- **WHEN** an organizer jumps from the step "Check" to another invitation during a send, the server answers with status 500 and the organizer then jumps back
- **THEN** the other invitation shows no alert, and the step "Check" of the first one shows "Adunata could not do this. If it happens again, tell the operator the error {id}." and "Send invitation" enabled

#### Scenario: Changed ticks during a send that fails
- **WHEN** an organizer goes back with the browser during a send to a gathering or a project, ticks one more member and presses "Continue", and the server then answers with status 500
- **THEN** the step "Check" shows "Adunata could not do this. If it happens again, tell the operator the error {id}." and the button to send enabled

#### Scenario: Selection begun anew during a send that fails
- **WHEN** an organizer goes back with the browser during a send to a gathering or a project, removes every tick, leaves the page, opens the invitation again, ticks another member and presses "Continue", and the server then answers with status 500
- **THEN** the step "Check" shows "Send invitation" enabled and no error alert

### Requirement: End of the alert about a failed send
The alert about a failed send of invitations SHALL be gone once the organizer has changed the ticks after the failure or started another send for that gathering or project. A reload MAY drop it.

#### Scenario: Changed ticks after a failure
- **WHEN** sending the invitation to a gathering or a project fails and the organizer presses "Back to the choice", removes a tick, sets it again and presses "Continue"
- **THEN** the step "Check" shows no error alert

### Requirement: Step "Check" while the next page loads
When an organizer leaves the step "Check" for another page, the page SHALL keep the heading "Check the invitation", in German "Einladung prüfen", and the names of the chosen members until the next page shows. This holds for every way of leaving, also after a successful send. The heading and the subtitle of the step "Choice" SHALL not appear in between.

#### Scenario: Leaving the step "Check"
- **WHEN** an organizer in the step "Check" for a gathering or a project opens another page that is still loading
- **THEN** the page shows the heading "Check the invitation", the names of the chosen members and "Send invitation" and "Back to the choice" disabled, until the other page shows

#### Scenario: Successful send to a gathering
- **WHEN** the server answers a send from the step "Check" for a gathering with status 201 and the overview of the gathering is still loading
- **THEN** the page shows the heading "Check the invitation" and the names of the chosen members until the overview shows, and at no moment the heading "Invite members"

#### Scenario: Successful send to a project
- **WHEN** the server answers a send from the step "Check" for a project, reached through "Continue", with status 201 and the page of the project is still loading
- **THEN** the page shows the heading "Check the invitation" and the names of the chosen members until the page of the project shows, and at no moment the heading "Invite members", although the page goes back in the history in between

### Requirement: Buttons of the step "Check" while the next page loads
While the step "Check" stays on display for a page that is still loading, "Send {count} invitations" and "Back to the choice" SHALL be disabled. When the organizer returns to the step "Check" before the next page has opened, both buttons SHALL be enabled again unless a send runs.

#### Scenario: Return before the next page has opened
- **WHEN** an organizer leaves the step "Check" for a page that is still loading and goes back in the history to the step "Check" before that page has opened
- **THEN** the step "Check" shows the same members and "Send invitation" enabled

### Requirement: Resend a cancellation
An organizer SHALL be able to send the cancellation of a gathering again to the member of a notified invitation through `POST /api/invitations/{id}/cancellation-mail`, also to an inactive member. Adunata SHALL build the mail from the current data of the gathering and the member, with the subject, texts and calendar file of a cancellation mail. The mail SHALL carry the reference to the invitation.

#### Scenario: Cancellation goes out again
- **WHEN** the cancellation mail to Clara for the cancelled gathering "Probenwochenende" failed for good and an organizer sends `POST /api/invitations/{id}/cancellation-mail` for her invitation
- **THEN** the answer has status 204 and the outbox holds one new waiting mail for Clara with the reference of her invitation, the subject "Cancelled: Probenwochenende, <span>", in German "Abgesagt: Probenwochenende, <span>", the content of a cancellation mail and a calendar file with the `UID` of the gathering and `STATUS:CANCELLED`

#### Scenario: State of the newest mail
- **WHEN** an organizer has resent a failed cancellation and requests the overview of the gathering
- **THEN** the row of the member carries the state of the resent mail, which is waiting at first and failed once that mail fails for good

#### Scenario: Inactive member
- **WHEN** the member of a notified invitation was deactivated and an organizer resends the cancellation
- **THEN** the outbox holds one new cancellation mail for that member

#### Scenario: Failed mail stays without content
- **WHEN** an organizer resends a failed cancellation
- **THEN** the row of the failed mail in the outbox still holds no recipient, subject, body or calendar file

### Requirement: Waiting mail before a resent cancellation
When an organizer resends a cancellation, Adunata SHALL delete every mail to that member about the same invitation that still waits in the outbox, in the transaction that queues the new mail.

#### Scenario: Second resend while the first one waits
- **WHEN** an organizer resends a failed cancellation twice before Adunata delivers the first resent mail
- **THEN** the outbox holds exactly one waiting mail about that invitation, the cancellation of the second resend, and still holds the entry of the failed mail

### Requirement: Link after a resent cancellation
Resending a cancellation SHALL create no personal link and SHALL revoke none. The mail SHALL contain no personal link.

#### Scenario: Active link stays
- **WHEN** an organizer resends the cancellation to a member whose personal link works
- **THEN** the same link still opens the page of the cancelled gathering and the new mail contains no personal link

#### Scenario: Revoked link stays revoked
- **WHEN** an organizer resends the cancellation to a member whose link is revoked
- **THEN** the link stays revoked and the outbox holds one new cancellation mail for the member

### Requirement: Limits of resending a cancellation
Adunata SHALL refuse to resend a cancellation with status 422 and an error at the field `gathering` while the gathering is not cancelled or once it has ended. The code SHALL be `ended` for every gathering that has ended and `notCancelled` for any other gathering that is not cancelled. An invitation that does not exist, is not notified or belongs to a member taken out at the gathering SHALL answer 404. A refusal SHALL queue no mail.

#### Scenario: Gathering that is not cancelled
- **WHEN** an organizer sends the request for a notified invitation to a gathering that is neither cancelled nor ended
- **THEN** the answer has status 422 with the code `notCancelled` at the field `gathering` and the outbox holds no new mail

#### Scenario: Gathering that has ended
- **WHEN** an organizer sends the request for a notified invitation to a gathering whose last day lies in the past, whether it is cancelled or not
- **THEN** the answer has status 422 with the code `ended` at the field `gathering` and the outbox holds no new mail

#### Scenario: Last day of a cancelled gathering
- **WHEN** an organizer sends the request on the last day of a cancelled gathering
- **THEN** the answer has status 204 and the outbox holds one new cancellation mail

#### Scenario: Unknown or taken out
- **WHEN** an organizer sends the request for an id that no invitation has and for the invitation of a member who is taken out at the cancelled gathering
- **THEN** both answers have status 404 and the outbox holds no new mail

#### Scenario: Not notified
- **WHEN** an organizer sends the request for an invitation to a cancelled gathering that is not notified
- **THEN** the answer has status 404, the outbox holds no new mail and the invitation stays not notified

#### Scenario: No longer notified while the request waits
- **WHEN** an invitation stops being notified while the request to resend its cancellation waits for the gathering
- **THEN** the answer has status 404 and the outbox holds no new mail

#### Scenario: Without a session
- **WHEN** a request without an organizer session goes to `POST /api/invitations/{id}/cancellation-mail`
- **THEN** the answer has status 401 and the outbox holds no new mail

#### Scenario: Resend of the invitation stays refused
- **WHEN** an organizer sends `POST /api/invitations/{id}/resend` for an invitation to a cancelled gathering
- **THEN** the answer has status 422 with the code `cancelled` at the field `gathering`, the link stays as it is and the outbox holds no new mail

### Requirement: Personal link after a change of the mail address
A change of the mail address of a member SHALL stop every personal link to a gathering whose mail was sent or failed, as a revocation does. This SHALL hold for a gathering that is open, has ended or is cancelled and for an invitation that is taken out. The invitation SHALL stay notified and keep its response.

#### Scenario: Link in the old mailbox
- **WHEN** an invitation mail reached the old address, an organizer changes the address without sending new links and somebody opens the link
- **THEN** the page of an invalid link opens, a response through the link is refused and the overview still shows the earlier response of the member

#### Scenario: Ended gathering
- **WHEN** the gathering of a mailed link ended last week and the address of its member changes
- **THEN** the link opens the page of an invalid link

#### Scenario: Another member
- **WHEN** the address of Anna changes and Ben has a link to the same gathering
- **THEN** the link of Ben still works

### Requirement: Personal link that did not go to the old address
A change of the mail address SHALL keep a personal link whose mail still waits, because that mail goes to the new address, and a personal link that no mail carried. Neither SHALL count as a link that stops and neither SHALL cause a new mail. When a delivery of the mail is in progress, the change SHALL wait until that attempt ends and then decide. A cancellation mail SHALL not count as a mail that carried a link. While it waits, it SHALL keep no link.

#### Scenario: Invitation mail waits
- **WHEN** the mail server is unreachable, the invitation mail to a member waits and an organizer changes the address of the member
- **THEN** no dialog opens, the outbox holds that one mail with the new address and its link opens the response form

#### Scenario: Delivery in progress
- **WHEN** the mail server accepts the invitation mail while the change of the address waits for that delivery
- **THEN** the link of that mail counts as a link that stops

#### Scenario: Link without a mail
- **WHEN** the mail of a project notified a member at three gatherings, no mail about a single gathering went to the member and the address changes
- **THEN** of these links only the link to the project counts and stops

#### Scenario: Cancellation of a gathering without a mail about its link
- **WHEN** only the mail of a project notified a member at a gathering, the gathering is cancelled, the cancellation mail was sent and the address changes
- **THEN** the link of the member to the gathering does not count

#### Scenario: Cancellation that waited for the sender
- **WHEN** the cancellation of a gathering waits for an action that sends an invitation mail, that mail reaches the old address and the address changes
- **THEN** the link of that mail counts and stops working

#### Scenario: Cancellation waits
- **WHEN** an invitation mail reached the old address, the gathering was cancelled, the cancellation mail waits and the address changes
- **THEN** the link of the invitation mail stops working

### Requirement: New personal link after a change of the mail address
When the organizer chose to send new links, Adunata SHALL send for each personal link to a gathering that stopped the mail that "Send invitation" sends, with a new link, to the new address. It SHALL send none for a gathering that is cancelled or has ended, for a taken out invitation and for an inactive member. Those links SHALL stop all the same.

#### Scenario: New link
- **WHEN** an organizer changes the address of a member with a mailed link to an upcoming gathering and chooses "Save and send new links"
- **THEN** the outbox holds one invitation mail to the new address, its link opens the response form with the earlier response and the old link opens the page of an invalid link

#### Scenario: Cancelled gathering
- **WHEN** the same change concerns a member whose only mailed link belongs to a cancelled gathering
- **THEN** the link stops working and the outbox holds no new mail

#### Scenario: Inactive member
- **WHEN** an organizer changes the address of a member and unticks "Active" in the same save and chooses "Save and send new links"
- **THEN** the links stop working and the outbox holds no new mail

#### Scenario: Revoked link
- **WHEN** the link of an invitation was revoked before the change
- **THEN** it stays revoked and no mail about that invitation goes out

### Requirement: Times in the invitation mail and the reminder mail
The invitation mail and the reminder mail of a gathering with times SHALL name the times in the subject in the short form of `user-interface` in place of the span of days. Below the day strip they SHALL name them in the full form, in the HTML part and in the text part. The day strip SHALL stay as it is. The mail of a gathering without times SHALL read as it does without this requirement.

#### Scenario: Subject of the invitation
- **WHEN** an organizer invites a member to "Spring rehearsal weekend" from 12 March 2027 at 18:00 to 14 March 2027 at 15:00
- **THEN** the subject reads "Invitation: Spring rehearsal weekend, Fri, March 12, 18:00 – Sun, March 14, 2027, 15:00", in German "Einladung: Probenwochenende Frühjahr, Fr., 12. März, 18:00 – So., 14. März 2027, 15:00"

#### Scenario: Subject of the reminder
- **WHEN** an organizer reminds a member of "Sectional rehearsal" on 19 June 2027 from 10:00 to 17:00
- **THEN** the subject reads "Reminder: Sectional rehearsal, Sat, June 19, 2027, 10:00–17:00", in German "Erinnerung: Stimmprobe, Sa., 19. Juni 2027, 10:00–17:00"

#### Scenario: Head of the mail
- **WHEN** a member reads the invitation to that weekend in German
- **THEN** the line below the day strip reads "Friday, March 12, 18:00 to Sunday, March 14, 2027, 15:00", in German "Freitag, 12. März, 18:00 bis Sonntag, 14. März 2027, 15:00", and the text part holds the same line

#### Scenario: Time zone in the mail
- **WHEN** both times of the gathering lie in Europe/Helsinki and the instance has the time zone Europe/Berlin
- **THEN** subject and line end with "(both Helsinki time)", in German "(beides Ortszeit Helsinki)"

#### Scenario: Gathering without times
- **WHEN** an organizer invites a member to a gathering without times
- **THEN** subject and head name the days as before

### Requirement: Stored choice ends with the session
When the session of the organizer ends, by signing out or because it expired, the client SHALL remove the ticks, the search and the view that it stored for every step "Choice", from memory and from the session storage. It SHALL do so in the tab of the sign-out and in every other tab once a request there shows that the session has ended. This limits the requirement "Browser history of the invitation steps". Copies in the browser history are not part of this requirement.

#### Scenario: Reload after the session expired
- **WHEN** an organizer ticks two members for a gathering, the session expires unnoticed and the organizer reloads the page
- **THEN** the sign-in page opens and the session storage holds neither the ticked members nor the search

#### Scenario: Refused save shows that the session expired
- **WHEN** an organizer ticks two members for a gathering, opens the form for a new member, the session expires and the server answers "Save", in German "Speichern", with status 401
- **THEN** the sign-in page opens and the session storage holds neither the ticked members nor the search

#### Scenario: Refused save while the session cannot be checked
- **WHEN** an organizer ticks two members for a gathering, opens the form for a new member, and the server answers "Save", in German "Speichern", with status 401 and every check of the session with status 500
- **THEN** the sign-in page opens and the session storage holds neither the ticked members nor the search

#### Scenario: Organizer left the form before the refused save
- **WHEN** an organizer ticks two members for a gathering, saves a change of a gathering, opens another page before the answer, and the server then answers the save with status 401
- **THEN** the sign-in page opens and the session storage holds neither the ticked members nor the search

#### Scenario: Preselection shows that the session expired
- **WHEN** an organizer ticks two members for a gathering, the session expires and the server answers the request of a preselection with status 401
- **THEN** the sign-in page opens and the session storage does not hold the ticked members

#### Scenario: Failed sign-out
- **WHEN** an organizer ticks two members for a gathering, presses "Sign out", in German "Abmelden", and the server answers with status 500
- **THEN** the step "Choice" still shows both ticks

### Requirement: Preselection that loads while the session ends
A preselection that is still loading when the client removes the stored choices because the session ended SHALL tick nobody.

#### Scenario: Preselection still loads when the choice is removed
- **WHEN** an organizer applies a preselection in the step "Choice" and the client removes the stored choices before the members of the preselection have loaded
- **THEN** the preselection ticks nobody once its members have loaded

### Requirement: Step "Choice" after a new sign-in
An entry of the step "Choice" shown again after a new sign-in SHALL show the choice that the entry started with. This limits the requirement "Browser history of the invitation steps". While the browser refuses to write to the session storage, the entry holds the latest choice in the browser history, so it MAY show that choice again after a new sign-in.

#### Scenario: Another organizer after signing out
- **WHEN** an organizer ticks two members for a gathering, enters a search and signs out, and another organizer signs in in the same tab without a reload and goes back in the history to the step "Choice"
- **THEN** the step "Choice" shows without a tick and without a search, and the session storage holds neither the ticked members nor the search

#### Scenario: Session expires in the step "Choice"
- **WHEN** an organizer ticks two members for a gathering and enters a search, a request then shows that the session has expired, and the organizer signs in again in the same tab without a reload and goes back in the history to the step "Choice"
- **THEN** the step "Choice" shows without a tick and without a search, and the session storage holds neither the ticked members nor the search

### Requirement: Running preselection
While the members of a chosen preselection load, the button of "Apply a preselection", in German "Vorauswahl übernehmen", SHALL be locked, keep the focus, open no list and show the sign that "Sign of a running request" of `user-interface` describes. The rest of the step "Choice" SHALL stay usable. When the history moves to another entry, the button there SHALL not be locked, and it SHALL not be locked after a return either, because the answer then changes nothing.

#### Scenario: Slow line-up
- **WHEN** an organizer chooses the line-up of a project as preselection and the server holds the answer for more than 1 second
- **THEN** a spinner stands in place of the icon of the button, a press on the button opens no list, and ticking a member by hand still works

#### Scenario: Return while the preselection loads
- **WHEN** a chosen preselection still loads and the organizer jumps in the history to another entry with the step "Choice" and back
- **THEN** the button is not locked, and the answer changes no tick

#### Scenario: All active members
- **WHEN** an organizer chooses "All active members ({count})", in German "Alle aktiven Mitglieder ({count})"
- **THEN** the ticks appear at once and the button is not locked

### Requirement: Sign of a running send after a return
When an organizer returns to the step "Check" of an invitation whose send still runs, "Send {count} invitations", in German "{count} Einladungen senden", SHALL be locked and show the sign that "Sign of a running request" of `user-interface` describes, counted from the press.

#### Scenario: Return after more than a second
- **WHEN** an organizer presses "Send {count} invitations", jumps in the history to another invitation and returns more than 1 second after the press, before the server answers
- **THEN** the button shows the spinner at once and a press on it sends nothing

### Requirement: Projects that fail to load for the preselection
When the list of projects fails to load, the choice of members to invite SHALL stay usable and SHALL show the name "Line-up of a project", in German "Mitwirkende eines Projekts", with "Adunata did not answer. Try again in a moment." and "Try again" above "Apply a preselection". "Try again" SHALL load only the list. Once it has loaded, the notice SHALL go and "Apply a preselection" SHALL have the focus.

#### Scenario: List of projects fails once
- **WHEN** an organizer opens the page to invite members to a gathering, the list of projects fails, the organizer presses "Try again" and the list loads
- **THEN** "Apply a preselection" has the focus and offers the group "Line-up of a project"

### Requirement: Head of the list in the step "Choice"
While the step "Choice" shows at least one row, a head SHALL stand directly above the rows with the checkbox "Select all shown", in German "Alle angezeigten auswählen", whether or not a member is ticked. The text SHALL be visible and be the label of the checkbox. A tick, on a row or through the checkbox in the head, SHALL move neither the head nor a row, also when the sentence about an applied preselection goes with it. The step SHALL offer no button "Clear all ticks".

#### Scenario: First tick moves nothing
- **WHEN** an organizer ticks the first member on the invite page of a gathering, and once more on that of a project, at 1280 px and at 390 px
- **THEN** the head and every row keep their position on the page and no button "Clear all ticks" shows

#### Scenario: Tick after a preselection
- **WHEN** an organizer applies a preselection at 390 px, so that the status line takes more than one line, and then ticks or clears a member
- **THEN** the sentence about the applied preselection is gone and the head and every row keep their position on the page

#### Scenario: No row
- **WHEN** the step "Choice" shows a text in place of the rows, because no member is active, nobody is selected in the view "Selected" or the search matches nobody
- **THEN** the page shows no checkbox "Select all shown"

### Requirement: State of the checkbox in the head
The checkbox in the head SHALL count the rows that the search and the view show and that have a check box. It SHALL be empty while none of them is ticked, mixed while some are and ticked while all are. A screen reader SHALL get the same state. While no shown row has a check box, it SHALL be disabled and empty.

#### Scenario: From empty to ticked
- **WHEN** an organizer ticks the 3 members of the list one after the other
- **THEN** the checkbox in the head is empty before the first tick, mixed after the first and the second and ticked after the third

#### Scenario: State follows the search
- **WHEN** an organizer ticks Ada, enters a search that shows only Ada and then a search that shows only Hannah, who has no tick
- **THEN** the checkbox in the head is ticked at the first search and empty at the second

#### Scenario: Row without a check box
- **WHEN** one of 3 active members is invited to the gathering already and an organizer ticks the other two
- **THEN** the checkbox in the head is ticked

#### Scenario: Only rows without a check box
- **WHEN** every active member is invited to the gathering already
- **THEN** the checkbox in the head shows disabled and without a tick

### Requirement: Press on the checkbox in the head
A press on the empty or mixed checkbox in the head SHALL tick every row it counts. A press on the ticked one SHALL clear the tick of every row it counts. The focus SHALL stay on the checkbox. For the status line, the notices and the stored choice a press SHALL count as one change by hand, as a single tick does.

#### Scenario: Tick all and clear all
- **WHEN** an organizer with one of 3 members ticked presses the checkbox in the head twice
- **THEN** after the first press all 3 are ticked and the status line reads "3 of 3 active members selected", after the second none is ticked and it reads "0 of 3 active members selected", and the focus is on the checkbox after both

#### Scenario: Clear in the view "Selected"
- **WHEN** an organizer with two ticked members chooses the view "Selected" and presses the checkbox in the head
- **THEN** both rows stay without a tick, the checkbox in the head is empty and another press ticks both again

#### Scenario: Notices
- **WHEN** an organizer presses "Continue" without a tick and then the checkbox in the head, and once more applies a preselection and then presses the checkbox
- **THEN** the alert "Choose at least one member." is gone after the first press and the sentence about the applied preselection after the second

### Requirement: Ticks that the checkbox in the head does not count
At a press on the checkbox in the head, the tick of every member who has a check box and whose row the search or the view hides SHALL stay as it is. A press that clears SHALL also drop the tick of every member who has lost the check box since the tick, whether or not the row shows, so that the tick does not come back with the check box.

#### Scenario: Hidden tick stays
- **WHEN** an organizer ticks Ada, enters a search that shows only Hannah, presses the checkbox in the head twice and empties the search
- **THEN** Hannah was ticked after the first press, and at the end Ada is ticked and Hannah is not

#### Scenario: Tick of a member invited meanwhile
- **WHEN** an organizer ticks Hannah, another organizer invites her, the list loads again, the organizer clears the list with the checkbox in the head and Hannah can be ticked again while the choice is open
- **THEN** Hannah is not ticked

### Requirement: Marks in the invitation mail and the reminder mail
The invitation mail and the reminder mail SHALL show the mark of the days in the subject and in the full date below the day strip, and the mark of the places in the place line, in the HTML part and in the text part.

#### Scenario: Invitation with both marks
- **WHEN** Adunata invites a member to "Probenwochenende" at "Harz" from 12 to 14 March 2027 without times and with both marks
- **THEN** the subject reads "Invitation: Probenwochenende, probably March 12–14, 2027", in German "Einladung: Probenwochenende, voraussichtlich 12.–14. März 2027"
- **AND** both parts hold "March 2027, probably Harz" and "Probably Friday, March 12 to Sunday, March 14, 2027", in German "März 2027, voraussichtlich Harz" and "Voraussichtlich Freitag, 12. bis Sonntag, 14. März 2027"

#### Scenario: Reminder with marked days and times
- **WHEN** an organizer reminds a member of "Sectional rehearsal" on 19 June 2027 from 10:00 to 17:00 with marked days
- **THEN** the subject reads "Reminder: Sectional rehearsal, probably Sat, June 19, 2027, 10:00–17:00", in German "Erinnerung: Stimmprobe, voraussichtlich Sa., 19. Juni 2027, 10:00–17:00"
