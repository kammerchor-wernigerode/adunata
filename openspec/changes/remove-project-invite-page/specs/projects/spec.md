# Spec Delta

## ADDED Requirements

### Requirement: Old address of the page that invited members
The address `/projects/<id>/invite`, with or without `?step=check`, SHALL open the page of the project, whether or not a gathering takes responses. In the browser history the page of the project SHALL take the place of the old address.

#### Scenario: Old address
- **WHEN** an organizer opens `/projects/7/invite`, and another time `/projects/7/invite?step=check`, of an existing project
- **THEN** the page of the project shows and the address is `/projects/7`

#### Scenario: Back from the old address
- **WHEN** an organizer opens `/projects/7/invite` from the list of gatherings and goes back once in the browser
- **THEN** the list of gatherings shows

#### Scenario: Unknown project
- **WHEN** an organizer opens `/projects/99/invite` and no project has the id 99
- **THEN** the page reads "Perhaps the project was deleted.", as `/projects/99` does

### Requirement: Opening the dialog "Invite asked members again?"
"Invite again" in the section "Asked" SHALL open the dialog "Invite asked members again?" on the page of the project. Pressing it SHALL send no request and open no other page.

#### Scenario: Open the dialog
- **WHEN** an organizer presses "Invite again" in the section "Asked"
- **THEN** the dialog opens, the address stays `/projects/<id>` and no request goes out

### Requirement: Dialog "Invite asked members again?"
The dialog SHALL be a `Dialog` titled "Invite asked members again?", in German "Angefragte erneut einladen?". It SHALL offer "Back", in German "Zurück", and "Invite again", in German "Erneut einladen". Without a ticked member "Invite again" SHALL be disabled.

#### Scenario: Open dialog
- **WHEN** an organizer presses "Invite again" in the section "Asked" of a project with 6 active asked members
- **THEN** the dialog shows its title, its text, 6 ticked checkboxes, "Back" and "Invite again"

#### Scenario: No tick
- **WHEN** the organizer clears every tick
- **THEN** "Invite again" is disabled, and it is enabled again once one member is ticked

### Requirement: Text of the dialog "Invite asked members again?"
The dialog SHALL read "{count} members receive another invitation to the project {name} by mail. An old link stops working then.", in German "{count} Mitglieder bekommen per Mail noch einmal eine Einladung zum Projekt {name}. Ein alter Link funktioniert dann nicht mehr.". `{count}` SHALL be the number of ticked members at every moment.

#### Scenario: Number follows the ticks
- **WHEN** the dialog of Weihnachtsoratorium opens with 6 members and the organizer clears one tick
- **THEN** its text starts with "6 members receive another invitation to the project Weihnachtsoratorium by mail." and then with "5 members receive"

#### Scenario: One member
- **WHEN** one member is ticked
- **THEN** the text reads "One member receives another invitation to the project Weihnachtsoratorium by mail. An old link stops working then.", in German "Ein Mitglied bekommt per Mail noch einmal eine Einladung zum Projekt Weihnachtsoratorium. Ein alter Link funktioniert dann nicht mehr."

#### Scenario: No member
- **WHEN** no member is ticked
- **THEN** the text starts with "0 members receive", in German "0 Mitglieder bekommen"

### Requirement: Members in the dialog "Invite asked members again?"
The dialog SHALL list the active asked members in the order of the section "Asked", each with a checkbox. Every checkbox SHALL be ticked each time the dialog opens. A member with stored declines SHALL carry the text of the section, such as "declines 2 gatherings", in German "sagt 2 Treffen ab". While the dialog is open the list SHALL stay the one it opened with.

#### Scenario: Active and inactive members
- **WHEN** a project has the active asked members Ben Adler and Mia Zander, who declined 2 gatherings, and the inactive asked member Tom, and the dialog opens
- **THEN** it lists "Ben Adler" and then "Mia Zander" with "declines 2 gatherings", both ticked, and does not list Tom

#### Scenario: Press on the name
- **WHEN** an organizer presses the name of a member in the dialog
- **THEN** the tick of that member changes

#### Scenario: Opened again
- **WHEN** an organizer clears a tick, closes the dialog with "Back" and opens it again
- **THEN** every member is ticked

#### Scenario: Asked members change behind the dialog
- **WHEN** the page loads the asked members again with Pia added while the dialog lists Ben and Mia, with the tick of Mia cleared
- **THEN** the dialog still lists only Ben and Mia, and Mia stays without a tick

### Requirement: Size of the dialog "Invite asked members again?"
A list that does not fit SHALL scroll inside the dialog, so that text and buttons stay in view. Only where text and buttons leave no room for the list, for example with enlarged text, MAY the whole dialog scroll. The dialog SHALL never scroll sideways or cut a name.

#### Scenario: Sixty members
- **WHEN** the dialog opens with 60 members at 1280 × 800 px and at 390 × 844 px
- **THEN** "Back" and "Invite again" are visible without scrolling, before and after the list is scrolled to its last member

#### Scenario: Keyboard
- **WHEN** an organizer moves the focus with Tab to the last of 60 checkboxes
- **THEN** the list has scrolled, and the checkbox and its focus mark are visible as a whole

#### Scenario: Long names
- **WHEN** a member has a last name of 100 characters without spaces and the project a name of the same length, at 320 px and at 390 px with text at 200 %
- **THEN** both names are visible as a whole, every control can be reached and nothing scrolls sideways

### Requirement: Focus and closing of the dialog "Invite asked members again?"
The dialog SHALL place the focus and close as "Focus and closing of the dialog "Send invitations?"" describes, with "Invite again" in the section "Asked" as the button that opened it. While the send runs the checkboxes SHALL be disabled too, and "Invite again" in the section SHALL stay locked when the organizer leaves the page and comes back.

#### Scenario: Closing without a send
- **WHEN** an organizer opens the dialog and presses Enter, another time Escape and another time clicks outside it
- **THEN** the focus first lies on "Back", each time the dialog closes, the focus returns to "Invite again" in the section and no request goes out

#### Scenario: During the send
- **WHEN** an organizer presses "Invite again" in the dialog and then Escape before the server answers
- **THEN** the dialog stays open, and "Back", "Invite again" and every checkbox are disabled

#### Scenario: Page left during the send
- **WHEN** an organizer presses "Invite again" in the dialog, goes back and then forward in the browser before the server answers and presses "Invite again" in the section
- **THEN** no dialog opens and no second request goes out, and after the answer "Invite again" in the section is enabled

#### Scenario: Button gone
- **WHEN** the page no longer offers "Invite again" in the section, because it read its data again after a failed send, and the organizer presses "Back"
- **THEN** the dialog closes and the main heading has the focus

### Requirement: Notice after inviting asked members again
"Invite again" in the dialog SHALL send `POST /api/projects/{id}/invitations` with exactly the ticked members. After a successful send the dialog SHALL close, the page SHALL read its data again, and the alert `invitations-sent` with the count of the server SHALL show and take the focus as "Notice after a send from the shortlist" describes. With the count 0 the alert SHALL read "No invitation went out.", in German "Es ging keine Einladung hinaus.", in place of the text of `invitations-sent`.

#### Scenario: Sent without one member
- **WHEN** the dialog lists Ben, Mia and Pia, and an organizer clears the tick of Pia and presses "Invite again"
- **THEN** one request goes out that names only Ben and Mia, the dialog closes, "2 members invited.", in German "2 Mitglieder eingeladen.", holds the focus, and the outbox holds one mail "Invite again" for each of the two and none for Pia

#### Scenario: Link of a member without a tick
- **WHEN** that send has succeeded
- **THEN** the old links of Ben and Mia no longer work, and the link of Pia still works

#### Scenario: Member who joined meanwhile
- **WHEN** Mia joined the line-up after the dialog opened and the organizer sends to Ben and Mia
- **THEN** Mia gets no mail and the notice reads "One member invited."

#### Scenario: Only member joined meanwhile
- **WHEN** the dialog lists only Mia, she joins the line-up after it opened and the organizer presses "Invite again"
- **THEN** Mia gets no mail, the dialog closes and the notice "No invitation went out." holds the focus

### Requirement: Failed send of the dialog "Invite asked members again?"
When the send fails, the dialog SHALL stay open with its ticks and show the text that "Text of a failed action" of `user-interface` gives in a region with `role="alert"`. An unknown project SHALL give "This project no longer exists.". A send that Adunata refuses or that fails before it is stored SHALL change nothing.

#### Scenario: Server fails
- **WHEN** the tick of Pia is cleared and the server answers the send with status 500 and an identifier
- **THEN** the dialog stays open, Pia is still without a tick, and it shows "Adunata could not do this. If it happens again, tell the operator the error {id}."

#### Scenario: No gathering takes responses any more
- **WHEN** the server answers the send with status 422 and the code `noOpenGathering`
- **THEN** the dialog stays open with its ticks and shows "No gathering of this project takes responses at the moment.", in German "Zurzeit nimmt kein Treffen dieses Projekts Antworten an."

#### Scenario: Project deleted meanwhile
- **WHEN** the server answers the send with status 404
- **THEN** the dialog stays open and shows "This project no longer exists."

### Requirement: Reading the page again after a failed "Invite again" from the section "Asked"
After a failed send, unless the project is gone or the session ended, the page SHALL read its data again. The dialog SHALL stay open with its ticks and its error, also when the page then shows no section "Asked" or no button "Invite again".

#### Scenario: Lost answer
- **WHEN** the server invites Ben and Mia again, the answer is lost and the page has read its data again
- **THEN** the dialog still lists both with their ticks and shows "Adunata did not answer. Try again in a moment."

#### Scenario: Section gone behind the dialog
- **WHEN** the send fails with status 500 and the page then reads that nobody is asked any more
- **THEN** the page shows no section "Asked", and the dialog stays open with its error

### Requirement: "Notify line-up" as the first action of the section "Line-up"
"Notify line-up ({count})" SHALL stand first, before "Remind line-up ({count})" and "Set line-up". No action of the section SHALL have the variant `primary`.

#### Scenario: Order with all three actions
- **WHEN** an organizer opens the page of a project with 3 recipients of the notification and 2 recipients of the reminder
- **THEN** the section offers "Notify line-up (3)", "Remind line-up (2)" and "Set line-up" in this order, and none of them has the variant `primary`

### Requirement: Only primary button of the page of a project
"Shortlist members" SHALL be the only button of the page of a project with the variant `primary`, whatever the project holds. "Create gathering" SHALL have the variant `outline`.

#### Scenario: Every state of the page
- **WHEN** an organizer opens the page of a project without a gathering, of one with an upcoming gathering and nobody shortlisted, of one with shortlisted members and of one whose gatherings are all past
- **THEN** on each of them "Shortlist members" is the only button with the variant `primary`

## MODIFIED Requirements

### Requirement: Section "Line-up" on the page of a project
Below the section "Shortlisted" the page of a project SHALL show the section "Line-up". Its heading SHALL be an `h2` with the count, "Line-up (25)", in German "Mitwirkende (25)", counting inactive members. Below the heading, muted and only while the line-up has an inactive member, the section SHALL read "one of them inactive", in German "davon eines inaktiv", or "2 of them inactive", in German "davon 2 inaktiv".

#### Scenario: Count with inactive members
- **WHEN** an organizer opens the page of a project whose line-up holds 25 members, 2 of them inactive
- **THEN** the section reads "Line-up (25)" as `h2`, "2 of them inactive" muted below it and offers "Set line-up"

#### Scenario: One inactive member
- **WHEN** the line-up holds 5 members and one of them is inactive
- **THEN** the line below the heading reads "one of them inactive"

#### Scenario: No inactive member
- **WHEN** every member of the line-up is active
- **THEN** the section shows no line about inactive members

### Requirement: Actions of the section "Line-up"
After its heading and the line about inactive members the section "Line-up" SHALL show its actions. Last SHALL stand "Set line-up", in German "Mitwirkende festlegen", with the variant `outline`, which opens the page "Set line-up". The section SHALL offer no action that invites members, because the section "Shortlisted" does.

#### Scenario: Order of the actions
- **WHEN** an organizer opens the page of a project without a recipient of the notification or of the reminder
- **THEN** the section "Line-up" offers only "Set line-up", which opens the page "Set line-up", with the variant `outline`

#### Scenario: No gathering takes responses
- **WHEN** an organizer opens the page of a project without a gathering and with nobody shortlisted
- **THEN** the page shows neither "Invite members" nor "Create an upcoming gathering first."

### Requirement: Place of "Remind line-up" among the actions of the section "Line-up"
While the project has a recipient of the reminder, "Remind line-up ({count})" SHALL stand before "Set line-up" with the variant `outline`, as "Action "Remind line-up" in the section "Line-up"" describes.

#### Scenario: Order with a recipient of the reminder
- **WHEN** an organizer opens the page of a project with 3 recipients of the reminder
- **THEN** the section "Line-up" offers "Remind line-up (3)" and then "Set line-up"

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
- **THEN** "Notify line-up (1)" is enabled and opens its dialog

### Requirement: Preselection on the page "Shortlist members"
"Apply a preselection", in German "Vorauswahl übernehmen", SHALL offer what the choice of members for a gathering offers, without the line-up of the own project. It SHALL tick each member with a checkbox among the active members of the choice and SHALL never remove a tick. Its running load, its failed load and the failed load of the projects SHALL behave as in the step "Choice" of an invitation. While the members of a chosen preselection load, "Save" SHALL be locked too, so that no save leaves them out.

#### Scenario: Line-up of another project
- **WHEN** an organizer applies the line-up of Passion, which holds Anton, who is shortlisted, Pia, who is not, and Hugo, who is asked for this project
- **THEN** Anton reads "shortlisted", Pia reads "is added", Hugo has no checkbox and the status line starts with "2 applied, 1 of them were ticked already.", in German "2 übernommen, 1 davon waren schon angehakt."

#### Scenario: Inactive member in the choice
- **WHEN** an organizer clears the tick of Ben, who is inactive and shortlisted, and applies a gathering that invited Ben and Pia
- **THEN** Pia reads "is added", Ben keeps the cleared tick and the status line starts with "1 applied."

#### Scenario: Save while a preselection loads
- **WHEN** an organizer applies the line-up of Passion and the server has not answered yet
- **THEN** "Save" is locked, ticking a member by hand still works, and "Save" is free once the members of Passion are ticked

#### Scenario: Own project not offered
- **WHEN** an organizer opens "Choose a preselection" on the page of Weihnachtsoratorium
- **THEN** the group "Line-up of a project" does not offer Weihnachtsoratorium

#### Scenario: Failed load of a preselection
- **WHEN** the server answers the line-up of the chosen project with status 500
- **THEN** the bar shows the error alert of the step "Choice" and every tick stays

### Requirement: Ending the asking and listing asked members
A member SHALL stop being asked by joining the line-up, through "Stop asking" and when an organizer takes the member out of the line-up. The page "Shortlist members", the section "Asked" of the page of the project and the page of one member in the project SHALL show asked members.

#### Scenario: Asked members listed
- **WHEN** an organizer reads `GET /api/projects/{id}/asked` after Mia Zander was invited to the project and declined one gathering
- **THEN** the list holds one entry for Mia with her id, her first and last name, that she is active, the count 1 of her declines and the state of her mail of the project

### Requirement: Invitation after "Stop asking"
After "Stop asking" the member SHALL be neither asked nor in the line-up and MAY be invited again through the shortlist.

#### Scenario: Invite after stop asking
- **WHEN** an organizer stopped asking Mia and then shortlists her and sends the invitations from the shortlist
- **THEN** Mia gets the first mail of the project with a new link and is asked again

## REMOVED Requirements

### Requirement: Action "Invite members" in the section "Line-up"
**Reason**: The page that invites members to a project is gone, so that a project has one way to invite.
**Migration**: Organizers put members on the shortlist and send the invitations from there, as "Dialog "Send invitations?"" describes.

### Requirement: Button "Invite members" without an open gathering
**Reason**: The page that invites members to a project is gone, so that a project has one way to invite.
**Migration**: Organizers put members on the shortlist and send the invitations from there, as "Dialog "Send invitations?"" describes.

### Requirement: Selection of members for a project
**Reason**: The page that invites members to a project is gone, so that a project has one way to invite.
**Migration**: Organizers put members on the shortlist and send the invitations from there, as "Dialog "Send invitations?"" describes.

### Requirement: Heading line of the selection of members for a project
**Reason**: The page that invites members to a project is gone, so that a project has one way to invite.
**Migration**: Organizers put members on the shortlist and send the invitations from there, as "Dialog "Send invitations?"" describes.

### Requirement: Rows of members in the selection for a project
**Reason**: The page that invites members to a project is gone, so that a project has one way to invite.
**Migration**: Organizers put members on the shortlist and send the invitations from there, as "Dialog "Send invitations?"" describes.

### Requirement: Preselection of the selection for a project
**Reason**: The page that invites members to a project is gone, so that a project has one way to invite.
**Migration**: The requirement "Preselection on the page "Shortlist members"" holds the preselection for a project.

### Requirement: Preselection on the selection for a project
**Reason**: The page that invites members to a project is gone, so that a project has one way to invite.
**Migration**: The requirement "Preselection on the page "Shortlist members"" holds the preselection for a project.

### Requirement: Count of asked members that a preselection skips
**Reason**: The page that invites members to a project is gone, so that a project has one way to invite.
**Migration**: The requirement "Preselection on the page "Shortlist members"" holds the preselection for a project.

### Requirement: Step "Check" of the selection for a project
**Reason**: The page that invites members to a project is gone, so that a project has one way to invite.
**Migration**: Organizers put members on the shortlist and send the invitations from there, as "Dialog "Send invitations?"" describes.

### Requirement: Step "Check" for one member of the selection for a project
**Reason**: The page that invites members to a project is gone, so that a project has one way to invite.
**Migration**: Organizers put members on the shortlist and send the invitations from there, as "Dialog "Send invitations?"" describes.

### Requirement: Second sentence of the step "Check" with one gathering
**Reason**: The page that invites members to a project is gone, so that a project has one way to invite.
**Migration**: Organizers put members on the shortlist and send the invitations from there, as "Dialog "Send invitations?"" describes.

### Requirement: List of gatherings in the step "Check" of the selection for a project
**Reason**: The page that invites members to a project is gone, so that a project has one way to invite.
**Migration**: Organizers put members on the shortlist and send the invitations from there, as "Dialog "Send invitations?"" describes.

### Requirement: Parts of the step "Check" that stay as in the selection of a gathering
**Reason**: The page that invites members to a project is gone, so that a project has one way to invite.
**Migration**: Organizers put members on the shortlist and send the invitations from there, as "Dialog "Send invitations?"" describes.

### Requirement: Asked members in the step "Check" of the selection for a project
**Reason**: The page that invites members to a project is gone, so that a project has one way to invite.
**Migration**: The dialog "Invite asked members again?" invites asked members again.

### Requirement: Sending the invitation to a project
**Reason**: The page that invites members to a project is gone, so that a project has one way to invite.
**Migration**: "Notice after a send from the shortlist" and "Notice after inviting asked members again" describe the notice.

### Requirement: Failed send of the invitation to a project
**Reason**: The page that invites members to a project is gone, so that a project has one way to invite.
**Migration**: "Failed send from the shortlist" and "Failed send of the dialog "Invite asked members again?"" describe a failure.

### Requirement: Asked members in the selection for a project
**Reason**: The page that invites members to a project is gone, so that a project has one way to invite.
**Migration**: The dialog "Invite asked members again?" invites asked members again.

### Requirement: "Invite again" from the section "Asked"
**Reason**: The page that invites members to a project is gone, so that a project has one way to invite.
**Migration**: The requirement "Opening the dialog "Invite asked members again?"" replaces it.

### Requirement: Back after sending the invitation to a project
**Reason**: The page that invites members to a project is gone, so that a project has one way to invite.
**Migration**: The dialog of the project page adds no entry to the history. Nothing replaces this requirement.

### Requirement: History after sending the invitation to a project
**Reason**: The page that invites members to a project is gone, so that a project has one way to invite.
**Migration**: The dialog of the project page adds no entry to the history. Nothing replaces this requirement.

### Requirement: Steps of a sent invitation to a project in the history
**Reason**: The page that invites members to a project is gone, so that a project has one way to invite.
**Migration**: The dialog of the project page adds no entry to the history. Nothing replaces this requirement.

### Requirement: Ticks of an entry that the send could not replace
**Reason**: The page that invites members to a project is gone, so that a project has one way to invite.
**Migration**: The dialog of the project page adds no entry to the history. Nothing replaces this requirement.

### Requirement: Step "Check" of an entry that the send could not replace
**Reason**: The page that invites members to a project is gone, so that a project has one way to invite.
**Migration**: The dialog of the project page adds no entry to the history. Nothing replaces this requirement.

### Requirement: Outcome of the cleanup after sending the invitation to a project
**Reason**: The page that invites members to a project is gone, so that a project has one way to invite.
**Migration**: The dialog of the project page adds no entry to the history. Nothing replaces this requirement.

### Requirement: Place of "Notify line-up" among the actions of the section "Line-up"
**Reason**: The page that invites members to a project is gone.
**Migration**: The requirement ""Notify line-up" as the first action of the section "Line-up"" replaces it.

### Requirement: Primary button of the page of a project
**Reason**: The page that invites members to a project is gone.
**Migration**: The requirement "Only primary button of the page of a project" replaces it.
