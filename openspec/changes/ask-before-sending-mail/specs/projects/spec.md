# Spec Delta

## ADDED Requirements

### Requirement: Question before "Invite again" for one member
"Invite again" on the page of an asked member SHALL open the question "Invite {name} again?", in German "{name} erneut einladen?", with the description "{name} gets a mail with the invitation to the project {project}.", in German "{name} bekommt eine Mail mit der Einladung zum Projekt {project}.". Only the confirming button SHALL send the mail.

#### Scenario: Question
- **WHEN** an organizer presses "Invite again" on the page of Mia Zander, whose link is revoked, in the project Weihnachtsoratorium
- **THEN** no request goes out and the question "Invite Mia Zander again?" shows "Mia Zander gets a mail with the invitation to the project Weihnachtsoratorium." and the buttons "Back" and "Invite again"

#### Scenario: Back
- **WHEN** the organizer presses "Back" in the question
- **THEN** no request goes out and the link of Mia stays as it is

### Requirement: Question before a reminder to one member of the line-up
"Send reminder" SHALL open the question "Send reminder to {name}?", in German "Erinnerung an {name} senden?", with the description "{name} gets a mail with the reminder of the project {project}.", in German "{name} bekommt eine Mail mit der Erinnerung zum Projekt {project}.". Only the confirming button SHALL send the mail.

#### Scenario: Question
- **WHEN** an organizer presses "Send reminder" on the page of Ben Adler, who never had a link to the project Weihnachtsoratorium
- **THEN** no request goes out and the question "Send reminder to Ben Adler?" shows "Ben Adler gets a mail with the reminder of the project Weihnachtsoratorium." and the buttons "Back" and "Send reminder"

#### Scenario: Back
- **WHEN** the organizer presses "Back" in the question
- **THEN** no request goes out and the outbox holds no new mail

### Requirement: Old link in the question before a mail of a project to one member
While the state of the link of the member to the project is `active`, the description of the question before "Invite again" and before "Send reminder" SHALL go on with "The mail holds a new link. The old link stops working then.", in German "Die Mail enthält einen neuen Link. Der alte Link funktioniert dann nicht mehr.". Otherwise it SHALL say nothing about a link.

#### Scenario: Link works
- **WHEN** an organizer presses "Send reminder" on the page of Clara Grün, whose link to the project Weihnachtsoratorium works
- **THEN** the description reads "Clara Grün gets a mail with the reminder of the project Weihnachtsoratorium. The mail holds a new link. The old link stops working then."

#### Scenario: Link revoked
- **WHEN** an organizer presses "Invite again" on the page of a member whose link is revoked
- **THEN** the description says nothing about a link

## RENAMED Requirements

- FROM: `### Requirement: "Resend" for one member of the line-up`
- TO: `### Requirement: "Send reminder" for one member of the line-up`

- FROM: `### Requirement: Members without "Resend"`
- TO: `### Requirement: Members without "Send reminder"`

- FROM: `### Requirement: Sending "Resend"`
- TO: `### Requirement: Sending the reminder to one member of the line-up`

- FROM: `### Requirement: "Resend" that reminds nobody`
- TO: `### Requirement: "Send reminder" that reminds nobody`

- FROM: `### Requirement: Reading the member again after "Resend"`
- TO: `### Requirement: Reading the member again after "Send reminder"`

## MODIFIED Requirements

### Requirement: Actions before "Revoke link" in the section "Link to the project"
For an active asked member, while a gathering of the project takes responses, the section "Link to the project" SHALL offer "Invite again", in German "Erneut einladen", before `invitation-revoke`. For a member of the line-up who is a recipient of the reminder of the project it SHALL offer "Send reminder" before it, as ""Send reminder" for one member of the line-up" describes.

#### Scenario: Asked member with a sent mail
- **WHEN** an organizer opens the page of the asked member Mia, whose link is active and whose newest mail of the project was sent
- **THEN** the section "Link to the project" reads "link works, mail sent" and offers "Invite again" and "Revoke link"

#### Scenario: Member of the line-up with an open gathering
- **WHEN** an organizer opens the page of Clara, whose link is active and who has no response at a gathering that takes responses
- **THEN** the section offers "Send reminder" and then "Revoke link"

### Requirement: Section "Link to the project" on the page of one member
For every member who is asked or in the line-up the page of the member SHALL show the section "Link to the project", in German "Link zum Projekt", with a heading `h2`. While the state of the link is `active` the section SHALL offer `invitation-revoke`. A revoked or expired link SHALL offer no `invitation-revoke`.

#### Scenario: Member of the line-up who joined through the link
- **WHEN** an organizer opens the page of Clara, who joined the line-up by answering Yes through her link, whose mail of the project was sent and who has answered every gathering that takes responses
- **THEN** the section reads "link works, mail sent", in German "Link gültig, Mail verschickt", and offers "Revoke link" and neither "Invite again" nor "Send reminder"

#### Scenario: Asked member of a past project
- **WHEN** an organizer opens the page of the asked member Mia, whose link was never revoked and whose mail of the project was sent, the day after the last day of the last gathering of the project
- **THEN** the section reads "link expired, mail sent" and offers neither "Revoke link" nor "Invite again" nor "Send reminder"

### Requirement: Member of the line-up without a link to the project in the section "Link to the project"
A member of the line-up who never had a link to the project SHALL show `notify-not-notified`, "not notified yet", in German "noch nicht benachrichtigt", in place of the state of the link, as the page of an invitation that is not notified does.

#### Scenario: Member of the line-up added by hand
- **WHEN** an organizer opens the page of Ben, whom an organizer added to the line-up by hand, who never had a link to the project and who stands at no gathering that takes responses
- **THEN** the section "Link to the project" reads "not notified yet" and offers neither "Revoke link" nor "Invite again" nor "Send reminder"

#### Scenario: Member added by hand with an open gathering
- **WHEN** Ben, added by hand and without a link to the project, has no response at a gathering that takes responses
- **THEN** the section reads "not notified yet" and offers "Send reminder" and no "Revoke link"

### Requirement: "Invite again" for one member
"Invite again" on the page of an asked member SHALL send the mail "Invite again" to this member once the organizer has confirmed the question, with a new link that replaces the old one in the transaction of the mail. The question SHALL then close and the page SHALL show the state of the new link and mail and the notice "{name} invited again.", in German "{name} erneut eingeladen.", as an `Alert` of the kind success that takes the focus.

#### Scenario: Invite one member again
- **WHEN** an organizer confirms "Invite again" on the page of the asked member Mia Zander
- **THEN** the outbox holds one mail "Invite again" to Mia, her old link opens the page of an invalid link, her new link opens the project and the page shows "Mia Zander invited again." with the focus

### Requirement: Waiting mail before "Invite again" for one member
When an organizer confirms "Invite again" on the page of an asked member, a mail of the project to this member that still waits in the outbox SHALL be withdrawn in the transaction that queues the new mail and SHALL not go out.

#### Scenario: Earlier mail still waits
- **WHEN** the first mail of the project to Mia and one to Ben still wait in the outbox and an organizer confirms "Invite again" on the page of Mia
- **THEN** the outbox no longer holds the first mail to Mia, holds the mail "Invite again" to her and still holds the mail to Ben

### Requirement: Failed "Invite again" for one member
When the server invites nobody, because the member left the asked state meanwhile or has no gathering left to name, the question SHALL stay open and show "No invitation went out, because {name} is inactive, in the line-up already or taken off every gathering.", in German "Es ging keine Einladung hinaus, weil {name} inaktiv ist, schon mitwirkt oder von jedem Treffen genommen ist.", in its region with `role="alert"`, and the page SHALL read the member again behind it.

#### Scenario: Member joined meanwhile
- **WHEN** Mia answered Yes through her link after the organizer opened her page, and the organizer confirms "Invite again"
- **THEN** the outbox holds no new mail, the question shows "No invitation went out, because Mia Zander is inactive, in the line-up already or taken off every gathering." in its region with `role="alert"`, and after "Back" the page shows the view of a member of the line-up with the focus on the main heading

### Requirement: "Send reminder" for one member of the line-up
While an active member of the line-up is a recipient of the reminder of the project, the section "Link to the project" of the page of the member SHALL offer "Send reminder", in German "Erinnerung senden", with the variant `outline` before "Revoke link", also when the member never got a mail of the project. No sentence SHALL explain the button.

#### Scenario: Recipient of the reminder
- **WHEN** an organizer opens the page of an active member of the line-up who is a recipient of the reminder of the project
- **THEN** the section "Link to the project" shows "Send reminder" before "Revoke link" and no sentence that explains it

### Requirement: Members without "Send reminder"
For an asked member, an inactive member and a member without an open gathering the section "Link to the project" SHALL show no "Send reminder".

#### Scenario: Inactive member
- **WHEN** an organizer opens the page of an inactive member of the line-up who has no response at a gathering that takes responses
- **THEN** the section "Link to the project" shows no "Send reminder"

#### Scenario: No open gathering
- **WHEN** an organizer opens the page of a member of the line-up who answered every gathering that takes responses
- **THEN** the section "Link to the project" shows no "Send reminder"

### Requirement: Sending the reminder to one member of the line-up
"Send reminder" SHALL send the reminder of the project to this member alone once the organizer has confirmed the question. When the server reminded the member, the question SHALL close and the page SHALL show the state of the new link and mail and the notice "Reminder sent to {name}.", in German "Erinnerung an {name} gesendet.", as an `Alert` of the kind success that takes the focus.

#### Scenario: Resend to one member
- **WHEN** an organizer confirms "Send reminder" on the page of Clara Grün, who has an open gathering
- **THEN** the outbox holds one reminder of the project to Clara, her old link opens the page of an invalid link and the page shows "Reminder sent to Clara Grün." with the focus

### Requirement: "Send reminder" that reminds nobody
When the server reminds nobody after "Send reminder", the question SHALL stay open and show "No reminder went out, because {name} is inactive, no longer in the line-up or has no open gathering left to answer.", in German "Es ging keine Erinnerung hinaus, weil {name} inaktiv ist, nicht mehr mitwirkt oder kein offenes Treffen mehr zu beantworten hat.", in its region with `role="alert"`.

#### Scenario: Member answered meanwhile
- **WHEN** Clara answered her last open gathering after the organizer opened her page, and the organizer confirms "Send reminder"
- **THEN** the outbox holds no new mail and the question shows "No reminder went out, because Clara Grün is inactive, no longer in the line-up or has no open gathering left to answer." in its region with `role="alert"`

### Requirement: Reading the member again after "Send reminder"
After a "Send reminder" that reminds nobody and after every failed one the section "Link to the project" SHALL read the member again, apart from a status 404, whose text SHALL stay in the question.

#### Scenario: Resend fails
- **WHEN** the server answers "Send reminder" on the page of Clara Grün with status 500
- **THEN** the question stays open with "Adunata could not do this. If it happens again, tell the operator the error {id}." and the section reads Clara again

### Requirement: Asked members in the step "Check" of the selection for a project
When asked members are ticked, the step SHALL add "{count} of them are asked already and receive a new link. Their old link stops working then.", in German "{count} davon sind schon angefragt und bekommen einen neuen Link. Ihr alter Link funktioniert dann nicht mehr.", and for one "One of them is asked already and receives a new link. Their old link stops working then.", in German "Eines davon ist schon angefragt und bekommt einen neuen Link. Sein alter Link funktioniert dann nicht mehr."

#### Scenario: Asked members among the chosen
- **WHEN** an organizer ticks three members, two of them asked, and presses "Continue"
- **THEN** the step contains "2 of them are asked already and receive a new link. Their old link stops working then."

### Requirement: Dialog "Remind the line-up?"
"Remind line-up" SHALL open a `Dialog` with a focus trap. The title SHALL read "Remind the line-up?", in German "Mitwirkende erinnern?". The buttons SHALL be `overview-remind-back` and `overview-remind-send`. When sending fails the dialog SHALL stay open and show the text that "Text of a failed action" of `user-interface` gives in its region with `role="alert"`.

#### Scenario: One recipient
- **WHEN** an organizer presses "Remind line-up (1)" with the recipient Ben Adler
- **THEN** the dialog shows "Remind the line-up?", "One member of the line-up receives a reminder by mail with a new link to the project. Their old link stops working then.", "Ben Adler", and "Back" holds the focus

#### Scenario: Failed send
- **WHEN** the server answers the reminder with status 500
- **THEN** the dialog stays open and shows "Adunata could not do this. If it happens again, tell the operator the error {id}." in its region with `role="alert"`

### Requirement: Text and names of the dialog "Remind the line-up?"
The text SHALL read "{count} members of the line-up receive a reminder by mail with a new link to the project. Their old link stops working then.", in German "{count} Mitwirkende bekommen per Mail eine Erinnerung mit einem neuen Link zum Projekt. Ihr alter Link funktioniert dann nicht mehr.", and with one recipient "One member of the line-up receives a reminder by mail with a new link to the project. Their old link stops working then.", in German "Ein Mitwirkender bekommt per Mail eine Erinnerung mit einem neuen Link zum Projekt. Sein alter Link funktioniert dann nicht mehr.".

#### Scenario: Eleven recipients
- **WHEN** the dialog opens with 11 recipients
- **THEN** its text reads "11 members of the line-up receive a reminder by mail with a new link to the project. Their old link stops working then."

### Requirement: One rule for the reminder of a project
A recipient SHALL count whether or not the invitation is notified, whether the link to the project is active, revoked or missing and whether a mail of the project ever reached the member. The button "Remind line-up", its dialog, the notice after sending, "Send reminder" and the mail SHALL all follow the rule of "Recipients of the reminder of a project".

#### Scenario: Same count everywhere
- **WHEN** a project has the recipients Ben, who is not notified yet, and Clara, whose link is revoked, besides an inactive and an asked member, and an organizer sends the reminder from the dialog
- **THEN** the button reads "Remind line-up (2)", the dialog names Ben and Clara, the outbox holds two new mails, to Ben and Clara, and the notice reads "2 reminders sent."
