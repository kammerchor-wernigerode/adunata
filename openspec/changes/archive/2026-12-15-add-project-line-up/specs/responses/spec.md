## ADDED Requirements

### Requirement: Notify action on the overview
While an active member at a gathering is not notified yet and the gathering is neither cancelled nor ended, the summary of the overview SHALL offer next to the remind button "Notify 4 members", in German "4 Mitglieder benachrichtigen", or "Notify one member", in German "Ein Mitglied benachrichtigen", with the variant `primary`, counting these members. It SHALL be the one `primary` action of the overview.

#### Scenario: Button names the count
- **WHEN** an organizer opens the overview of an open gathering at which four active members and one inactive member are not notified yet
- **THEN** the summary shows the button "Notify 4 members" with the variant `primary`

#### Scenario: One member
- **WHEN** one active member at an open gathering is not notified yet
- **THEN** the summary shows "Notify one member"

#### Scenario: Everyone notified
- **WHEN** every active member at a gathering is notified
- **THEN** the overview shows no button to notify

#### Scenario: Closed gathering
- **WHEN** a gathering with members who are not notified yet is cancelled or has ended
- **THEN** the overview shows no button to notify

### Requirement: Dialog of "Notify members"
The button SHALL open a shadcn `Dialog` with the title "Notify members?", in German "Mitglieder benachrichtigen?", the text "4 members of the line-up receive the invitation to {title}.", in German "4 Mitwirkende bekommen die Einladung zu {title}.", and below it the names as text, joined as places are joined. With more than twelve names they SHALL stand behind "Show names", in German "Namen zeigen". It SHALL offer "Notify", in German "Benachrichtigen", and "Back", in German "Zurück".

#### Scenario: Dialog with four names
- **WHEN** an organizer chooses "Notify 4 members" on the overview of "Probe"
- **THEN** a dialog opens with "Notify members?", "4 members of the line-up receive the invitation to Probe.", the four names joined with "and", "Notify" and "Back", and no mail is queued

#### Scenario: Many names
- **WHEN** an organizer opens the dialog for 13 members
- **THEN** the names stand behind "Show names", and choosing it shows all 13

### Requirement: Focus in the dialog of "Notify members"
On opening the dialog of "Notify members" the focus SHALL lie on "Back", so that Enter sends nothing. The dialog SHALL trap Tab, close with Escape and return the focus to its trigger. Nothing SHALL be sent before "Notify".

#### Scenario: Focus on opening
- **WHEN** an organizer opens the dialog
- **THEN** the focus lies on "Back"

#### Scenario: Enter on opening sends nothing
- **WHEN** an organizer opens the dialog and presses Enter
- **THEN** the dialog closes and no mail is queued

#### Scenario: Escape
- **WHEN** an organizer opens the dialog and presses Escape
- **THEN** the dialog closes, the focus is on "Notify 4 members" and no mail is queued

### Requirement: Outcome of "Notify members"
After the server accepts, the dialog SHALL close, the overview SHALL reload and the success alert "4 members notified.", in German "4 Mitglieder benachrichtigt.", or "One member notified.", in German "Ein Mitglied benachrichtigt.", SHALL stand in the summary and take the focus. When the server refuses or fails, the dialog SHALL stay open and show the text of `error-unexpected` in a region with `role="alert"` inside it, and nothing SHALL be sent.

#### Scenario: Server accepts
- **WHEN** an organizer confirms with "Notify" and the server reports a count of 4
- **THEN** the dialog closes, the rows no longer read "not notified yet", the button to notify is gone and the focus is on "4 members notified."

#### Scenario: Server refuses
- **WHEN** an organizer confirms with "Notify" and the server answers with status 422 or 500
- **THEN** the dialog stays open and shows the text of `error-unexpected`

### Requirement: Row that is not notified
A row of an invitation that is not notified SHALL show its status, "Pending", in German "Offen", while nobody answered, and below it, muted, "not notified yet", in German "noch nicht benachrichtigt", without a sign and without colour. It SHALL show neither "link revoked" nor "Resend".

#### Scenario: Row of a member from the line-up
- **WHEN** an organizer opens the overview of a gathering at which a member stands who is not notified yet
- **THEN** the row of the member shows "Pending" and "not notified yet" and no sign of a warning, "link revoked" or "Resend"

#### Scenario: Answered by an organizer before the mail
- **WHEN** an organizer saved an acceptance for an active member who is not notified yet and opens the overview
- **THEN** the row shows "Accepted" and below it "not notified yet", and the button to notify counts the member

### Requirement: Inactive member in the overview of a gathering in a project
For a gathering in a project the row of an inactive member SHALL show "Inactive", in German "Inaktiv", as the member list does.

#### Scenario: Inactive row
- **WHEN** an organizer opens the overview of a gathering in a project at which the inactive member Ben stands
- **THEN** the row of Ben shows "Inactive"

### Requirement: Section "At this gathering"
For a gathering in a project the section "Invitations" SHALL be named "At this gathering", in German "An diesem Treffen", SHALL offer no action to invite and SHALL keep "Cancel gathering". While the gathering is neither cancelled nor ended it SHALL offer "Add member", in German "Mitglied hinzufügen", with the variant `outline`, as its first action above "Cancel gathering", as a link in the look of a button that opens the page "Edit line-up" of the project with the overview as its origin.

#### Scenario: Gathering in one project
- **WHEN** an organizer opens the overview of an open gathering in the project Weihnachtsoratorium with members at it
- **THEN** the section reads "At this gathering", shows no link to invite, shows "Add member" above "Cancel gathering", and "Add member" opens "Line-up of Weihnachtsoratorium" with the sentence about the whole project

#### Scenario: Closed gathering
- **WHEN** an organizer opens the overview of a cancelled or ended gathering in a project
- **THEN** the section shows no "Add member"

#### Scenario: Gathering without a project
- **WHEN** an organizer opens the overview of an open gathering in no project with invitations
- **THEN** the section reads "Invitations" and offers the link to invite as before

### Requirement: Add member in two projects
For a gathering in two projects the section SHALL show one link per project in place of "Add member", each reading "Add member to {name}", in German "Mitglied zu {name} hinzufügen", and opening the page "Edit line-up" of that project. In a wide container the links SHALL stand side by side, in a narrow one below each other. A name of 100 characters SHALL break inside its link.

#### Scenario: Two projects
- **WHEN** an organizer opens the overview of an open gathering in the projects Weihnachtsoratorium and Passion
- **THEN** the section shows "Add member to Weihnachtsoratorium" and "Add member to Passion", and each opens the page "Edit line-up" of its project

#### Scenario: Long name at enlarged text
- **WHEN** one of the projects has a name of 100 characters without spaces and the overview is shown at 390 px with text at 200 %
- **THEN** the whole link text is visible inside the page and the page scrolls only vertically

### Requirement: Gathering in a project without members
An open gathering in a project without invitations SHALL show, in place of the summary and the list, the section "Nobody at this gathering yet", in German "Noch niemand an diesem Treffen", with "Whoever is in the line-up of {name} stands here.", in German "Wer in {name} mitwirkt, steht hier.", the link "To the project", in German "Zum Projekt", in the look of a `primary` button, and "Add member" with the variant `outline`, side by side in a wide container and below each other in a narrow one.

#### Scenario: One project
- **WHEN** an organizer opens the overview of an open gathering in the project Weihnachtsoratorium without invitations
- **THEN** the page shows "Nobody at this gathering yet", "Whoever is in the line-up of Weihnachtsoratorium stands here.", "To the project", which opens the page of the project, and "Add member", and no summary

### Requirement: Gathering in two projects without members
For an open gathering in two projects without any invitation `{name}` in the sentence of "Nobody at this gathering yet" SHALL join both names as places are joined, each project SHALL get a link of its own in place of "To the project" that reads its name, and "Add member" SHALL split into one link per project, as in "Add member in two projects".

#### Scenario: Two projects
- **WHEN** an organizer opens the overview of an open gathering in the projects Weihnachtsoratorium and Passion without invitations
- **THEN** the page reads "Whoever is in the line-up of Weihnachtsoratorium and Passion stands here." and shows the links "Weihnachtsoratorium", "Passion", "Add member to Weihnachtsoratorium" and "Add member to Passion"

### Requirement: Cancelling a gathering in a project
For a gathering in a project, for a gathering with an invitation that is not notified yet and while the invitations of the gathering are not known, because the overview has not loaded or failed to load, the question before a cancellation SHALL read "Cancel {title} and inform everyone who has a mail about it by mail?", in German "{title} absagen und alle, die eine Mail dazu haben, per Mail informieren?", in place of the question for a gathering without a project.

#### Scenario: Question in a project
- **WHEN** an organizer chooses "Cancel gathering" on the overview of the gathering "Probe" in a project
- **THEN** the section asks "Cancel Probe and inform everyone who has a mail about it by mail?"

#### Scenario: Question before the overview has loaded
- **WHEN** an organizer chooses "Cancel gathering" on the overview of the gathering "Probe" in no project before its invitations are known
- **THEN** the section asks "Cancel Probe and inform everyone who has a mail about it by mail?" and keeps that question when the invitations arrive

#### Scenario: Question after leaving the project
- **WHEN** an organizer chooses "Cancel gathering" on the overview of the gathering "Probe", which left its project and keeps an invitation that is not notified
- **THEN** the section asks "Cancel Probe and inform everyone who has a mail about it by mail?"

### Requirement: Page of an invitation that is not notified
For an invitation that is not notified the section "Personal link" on the page of one invitation SHALL show "not notified yet", in German "noch nicht benachrichtigt", in place of the state of the link and SHALL show no "Revoke link". "Resend" there SHALL send the invitation mail and make the member notified. The response form SHALL work as for any invitation.

#### Scenario: State of the link
- **WHEN** an organizer opens the page of an invitation that is not notified
- **THEN** the section "Personal link" reads "not notified yet", offers "Resend" and no "Revoke link"

#### Scenario: Resend from the page
- **WHEN** the organizer chooses "Resend" there
- **THEN** the invitation mail is queued and the section shows the state of an active link

#### Scenario: Answer for the member
- **WHEN** the organizer saves an acceptance in the response form of that page
- **THEN** the acceptance is stored and the section still reads "not notified yet"

## MODIFIED Requirements

### Requirement: Remind action on the overview
While the first day of a gathering has not begun in the time zone of the instance, the gathering is not cancelled and at least one notified invitation is pending with an active link, of an active member when the gathering lies in a project, the summary of the overview SHALL offer a button that names the number of these members, "Remind N members", in German "N Mitglieder erinnern". The overview SHALL take whether the gathering has begun from the server, not from the clock of the browser.

#### Scenario: Button names the count
- **WHEN** an organizer opens the overview of an open gathering with three pending invitations, one of them with a revoked link
- **THEN** the summary shows the button "Remind 2 members"

#### Scenario: Not notified and inactive members are not counted
- **WHEN** an organizer opens the overview of an open gathering in a project with four pending invitations, one of them not notified and one of an inactive member
- **THEN** the summary shows the button "Remind 2 members"

#### Scenario: Go back
- **WHEN** an organizer clicks the button and then goes back in the dialog
- **THEN** the dialog closes and Adunata queues no mail

#### Scenario: Confirm
- **WHEN** an organizer clicks the button and confirms in the dialog
- **THEN** the dialog closes, the overview reloads and the page shows a success alert that 2 reminders were sent

#### Scenario: Server refuses
- **WHEN** an organizer confirms and the server refuses or fails
- **THEN** the dialog stays open and shows an error alert

#### Scenario: Nobody to remind
- **WHEN** no invitation of the gathering is pending with an active link
- **THEN** the overview shows no remind button

#### Scenario: Closed gathering
- **WHEN** the gathering is cancelled or has ended
- **THEN** the overview shows no remind button

#### Scenario: Gathering has begun
- **WHEN** the server reports that the gathering has begun and one invitation is pending with an active link
- **THEN** the overview shows no remind button

### Requirement: Notice in a row of the overview
For a notified invitation whose mail failed or whose link is revoked, the row SHALL show the notice "mail failed", in German "Mail gescheitert", or "link revoked", in German "Link widerrufen", after the sign of a warning, with no alert box, and, while the gathering is neither cancelled nor ended, the button "Resend", in German "Neu senden". When the row lacks the space, the button SHALL move below the notice. A row that is not notified SHALL show no such notice.

#### Scenario: Revoked link
- **WHEN** the link of a member is revoked and the gathering is open
- **THEN** the row shows the sign of a warning and "link revoked", in German "Link widerrufen", and the button "Resend", in German "Neu senden"

#### Scenario: Not notified
- **WHEN** an invitation is not notified and the gathering is open
- **THEN** the row shows neither the sign of a warning nor "link revoked" nor "Resend"

### Requirement: Gathering without invitations
An overview of an open gathering in no project without invitations SHALL show, instead of summary, search, filters and list, a section "Nobody invited yet", in German "Noch niemand eingeladen", that says each member receives a mail with a personal link and offers the link "Invite members", in German "Mitglieder einladen", in the primary look, which opens the choice of members. An open gathering in no project with invitations SHALL offer the link "Invite more members", in German "Weitere Mitglieder einladen", in the look `outline`, as long as an active member is not invited, and otherwise "Every active member is invited.", in German "Alle aktiven Mitglieder sind eingeladen.", and no link. A cancelled or ended gathering and a gathering in a project SHALL offer no link to invite. The overview SHALL offer no button that invites members directly.

#### Scenario: No invitations
- **WHEN** an organizer opens the overview of an open gathering in no project without invitations and 97 active members
- **THEN** the page shows "Nobody invited yet", in German "Noch niemand eingeladen", the link "Invite members" in the primary look, no button that invites members and no summary

#### Scenario: Some invitations
- **WHEN** an organizer opens the overview of an open gathering in no project to which 2 of 3 active members are invited
- **THEN** the section "Invitations" shows the link "Invite more members" in the look `outline`

#### Scenario: Everyone invited
- **WHEN** an organizer opens the overview of an open gathering in no project to which every active member is invited
- **THEN** the section "Invitations" shows "Every active member is invited." and no link to the choice

#### Scenario: Gathering in a project
- **WHEN** an organizer opens the overview of an open gathering in a project
- **THEN** the page shows no link "Invite members" and no link "Invite more members"
