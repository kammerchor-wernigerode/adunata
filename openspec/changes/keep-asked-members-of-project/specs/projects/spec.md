## ADDED Requirements

### Requirement: Section "Asked" on the page of a project
The page of a project SHALL show the section "Asked" directly after the section "Line-up" while the project has an asked member, and SHALL leave it out without one. The section SHALL be a `Collapsible` whose trigger is a `CollapsibleTrigger` reading "Asked ({count})", in German "Angefragt ({count})", with `aria-expanded` and `aria-controls`, where `{count}` counts every asked member, inactive ones included. The section SHALL be open when the page opens while the line-up is empty and folded when the page opens while the line-up has a member. Open, it SHALL show the sentence "Asked members receive no reminder.", in German "Angefragte bekommen keine Erinnerung.", then the button "Invite again", in German "Erneut einladen", with the variant `outline`, then the list of asked members. Without a gathering of the project that takes responses, or without an active asked member, the button "Invite again" SHALL be missing. When the asked members cannot load, the section SHALL show `error-unexpected` with a button "Try again" that loads them again, as the section "Line-up" does.

#### Scenario: Folded beside a line-up
- **WHEN** an organizer opens the page of a project whose line-up holds 5 members and which has 18 asked members
- **THEN** the section after "Line-up" shows the trigger "Asked (18)" with `aria-expanded="false"`, and pressing it shows "Asked members receive no reminder.", the button "Invite again" and 18 names

#### Scenario: Open with an empty line-up
- **WHEN** an organizer opens the page of a project with an empty line-up and one asked member
- **THEN** the trigger reads "Asked (1)" with `aria-expanded="true"` and the name of the asked member is visible

#### Scenario: No asked member
- **WHEN** an organizer opens the page of a project without an asked member
- **THEN** the page has no trigger "Asked" and no button "Invite again"

#### Scenario: No gathering takes responses
- **WHEN** an organizer opens the section "Asked" of a project whose only gatherings are cancelled, have begun or have a passed deadline
- **THEN** the section shows the sentence and the names and no button "Invite again"

#### Scenario: No active asked member
- **WHEN** an organizer opens the section "Asked" of a project with a gathering that takes responses, whose only asked member is inactive
- **THEN** the section shows the sentence and the name and no button "Invite again"

#### Scenario: Asked members fail to load
- **WHEN** the server answers the list of asked members with status 500 and then, after "Try again", with the asked member Mia Zander
- **THEN** the section first shows "Something went wrong. Try again." with the button "Try again" and then the name "Mia Zander"

### Requirement: Names in the section "Asked"
The section "Asked" SHALL list the asked members as one `ul` without groups, alphabetical by last name, then first name. Each `li` SHALL hold the name as a link to the page of the member in the project and, in muted text after it, what the member said, such as "declines 1 gathering", in German "sagt 1 Treffen ab", or "declines {count} gatherings", in German "sagt {count} Treffen ab", counting the stored declines of the member for this project at gatherings that still lie in it. Without a stored decline that text SHALL be missing. An inactive asked member SHALL show `member-inactive` after it, as an inactive member of the line-up does. When the newest mail of the project to the member failed, the `li` SHALL show the sign `TriangleAlert` in `text-warning` and `invitation-mail-failed` as `MailNotice.tsx` shows a failed mail.

#### Scenario: Names, declines and a failed mail
- **WHEN** the project has the asked members Mia Zander with 2 stored declines, Ben Adler without a decline and Clara Grün with 1 stored decline, whose newest mail of the project failed
- **THEN** the list reads, in this order, "Ben Adler", "Clara Grün" followed by "declines 1 gathering" and the sign with "mail failed", and "Mia Zander" followed by "declines 2 gatherings"

#### Scenario: Name opens the page of the member
- **WHEN** an organizer chooses "Mia Zander" in the section "Asked" of the project Weihnachtsoratorium
- **THEN** the page "Mia Zander in Weihnachtsoratorium" opens

#### Scenario: Sixty asked members
- **WHEN** the project has 60 asked members in several sections
- **THEN** the section shows one `ul` with 60 entries and no `h3`

#### Scenario: Decline at a gathering that left the project
- **WHEN** the asked member Mia Zander declined "Probe" and "Probe" then leaves the project
- **THEN** the entry of Mia shows no text about declines and the section "Gatherings" of her page reads "No declines yet."

### Requirement: Size of the section "Asked"
A name of 100 characters in the section "Asked" SHALL break inside its row through `min-w-0` and `wrap-anywhere` and never be cut. At 320 px and at 390 px with text at 200 %, folded and open, with 0, 1, 18 and 60 asked members, the page of the project SHALL scroll only vertically.

#### Scenario: Long name at enlarged text
- **WHEN** the section "Asked" is open with an asked member whose last name has 100 characters without spaces at 390 px with text at 200 %
- **THEN** the whole name is visible and the page has no horizontal scrollbar

#### Scenario: Sixty asked members on a narrow screen
- **WHEN** an organizer opens the page of a project with 60 asked members at 320 px, first with the section "Asked" folded and then open
- **THEN** in both states the page has no horizontal scrollbar

### Requirement: "Invite again" from the section "Asked"
"Invite again" in the section "Asked" SHALL open the selection of members for the project with every active asked member ticked, no other member ticked and the view "Selected", so the list shows only them.

#### Scenario: Open the selection with the asked members
- **WHEN** a project has the active asked members Mia and Ben and the inactive asked member Tom, and an organizer presses "Invite again"
- **THEN** the page `/projects/<id>/invite` opens with "Selected" chosen in "Show", the rows of Mia and Ben ticked and reading "invited again", and no other row

### Requirement: Asked members in the selection for a project
In the selection of members for a project an active asked member SHALL have a check box and carry "asked", in German "angefragt", and once ticked "invited again", in German "wird erneut eingeladen". Only a tick by hand and "Invite again" SHALL tick an asked member. A preselection SHALL never tick one, as "Preselection on the selection for a project" states.

#### Scenario: Tick an asked member by hand
- **WHEN** an organizer ticks the asked member Ben in the selection of a project
- **THEN** Ben's row reads "invited again" and the status line counts him as selected

#### Scenario: Shortcut leaves asked members unticked
- **WHEN** an organizer applies "All active members (5)" while 2 of the 5 are asked
- **THEN** neither asked member is ticked and the status line contains "2 asked members stay unticked."

### Requirement: Mail "Invite again"
An asked member whom an organizer invites again SHALL receive the mail "Invite again" in the language of the member. It SHALL name the gatherings that the first mail of the project would name at the moment of sending, as "Gatherings a mail of the project names" states, with the same lines of the deadline. Its subject SHALL read "Once more: {name}, {count} gatherings", in German "Noch einmal: {name}, {count} Treffen", and with one named gathering "Once more: {name}, one gathering", in German "Noch einmal: {name}, ein Treffen". Its preheader SHALL read "We are asking once more whether you take part.", in German "Wir fragen noch einmal, ob du mitwirkst." Its request SHALL read "we are asking once more whether you take part in {name}. Tell us for each gathering below whether you come.", in German "wir fragen dich noch einmal, ob du bei {name} mitwirkst. Sag uns zu jedem Treffen unten, ob du kommst." The sentence before the button SHALL be `project-mail-join` followed by the sentence that the reminder of a gathering chooses. The HTML part uses `reminder-mail-reply-button`, "Answer with the button. A reply to this mail does not reach Adunata.", and the plain text part uses `reminder-mail-reply-link`, "Answer through the link. A reply to this mail does not reach Adunata.", and their variants `-ensemble`, "Answer with the button. A reply to this mail does not arrive." and "Answer through the link. A reply to this mail does not arrive.", when the operator set the name of the ensemble. Everything else SHALL follow "HTML part of the mail of a project", "Plain text part of the mail of a project" and "Calendar file of the mail of a project", with no description, no place and no day strip in its head, one row per named gathering and one calendar file with one `VEVENT` per named gathering. The mail SHALL say "Maybe" and never "tentative".

#### Scenario: Subject with several gatherings
- **WHEN** Adunata sends the mail "Invite again" of Weihnachtsoratorium 2027 with two named gatherings to an English-speaking member
- **THEN** the subject is "Once more: Weihnachtsoratorium 2027, 2 gatherings", in German "Noch einmal: Weihnachtsoratorium 2027, 2 Treffen"

#### Scenario: Subject with one gathering
- **WHEN** Adunata sends the mail "Invite again" of Passion with one named gathering
- **THEN** the subject is "Once more: Passion, one gathering", in German "Noch einmal: Passion, ein Treffen"

#### Scenario: HTML part with the name of the ensemble
- **WHEN** Adunata sends the mail "Invite again" of Weihnachtsoratorium 2027 to an English-speaking member on an instance with the name of the ensemble
- **THEN** the HTML part holds the hidden preheader "We are asking once more whether you take part.", the name of the project in the only `h1`, the request "we are asking once more whether you take part in Weihnachtsoratorium 2027. Tell us for each gathering below whether you come.", the sentence "If you answer Yes or Maybe for a gathering, you join the line-up. If you do not take part, there is nothing to do. Answer with the button. A reply to this mail does not arrive.", the button "Answer now" with `/project#<secret>`, the personal note, an `hr`, the named gatherings and the sentence about the calendar file, and no description of the project

#### Scenario: Plain text part without the name of the ensemble
- **WHEN** Adunata sends the mail "Invite again" to a German-speaking member on an instance without the name of the ensemble
- **THEN** the plain text part holds the German form of the request "we are asking once more whether you take part in {name}. Tell us for each gathering below whether you come.", in German "wir fragen dich noch einmal, ob du bei {name} mitwirkst. Sag uns zu jedem Treffen unten, ob du kommst.", and the German forms of `project-mail-join` and `reminder-mail-reply-link`, the full link in place of the button, `---` in place of the rule and not the preheader

#### Scenario: Named gatherings
- **WHEN** a project has a past, a cancelled, a gathering with a passed deadline and an upcoming gathering and an organizer invites an asked member again
- **THEN** the mail names the gathering with the passed deadline with "The deadline has passed." and the upcoming gathering, names neither the past nor the cancelled one, and its calendar file holds two `VEVENT`

### Requirement: No reminder for an asked member
An asked member SHALL receive no reminder for being asked, neither of a gathering nor of the project. "Invite again" SHALL be the only mail to an asked member after the first. A reminder of a gathering SHALL reach an asked member only through an invitation the member holds there through the line-up of another project.

#### Scenario: Reminder of a gathering of the project
- **WHEN** Mia is asked for a project and stands at none of its gatherings, and an organizer sends the reminder of one of them
- **THEN** the outbox of mails holds no mail to Mia

### Requirement: Section "Link to the project" on the page of one member
For every member who is asked or in the line-up the page of the member SHALL show the section "Link to the project", in German "Link zum Projekt", with a heading `h2`. It SHALL show the state of the link as `invitation-link-active` or `invitation-link-revoked`, followed by the state of the newest mail of the project to this member as `invitation-mail-sent`, `invitation-mail-waiting` or `invitation-mail-failed`, joined as the page of one invitation joins them, such as "link works, mail sent", in German "Link gültig, Mail verschickt". A member without a mail of the project SHALL show only the state of the link. A member of the line-up who never had a link to the project SHALL show `notify-not-notified`, "not notified yet", in German "noch nicht benachrichtigt", in place of the state of the link, as the page of an invitation that is not notified does. While the link is active the section SHALL offer `invitation-revoke`. For an active asked member, while a gathering of the project takes responses, it SHALL offer "Invite again", in German "Erneut einladen", before it. A failed action SHALL show `error-unexpected` as an `Alert` of the kind error in a region with `role="alert"`.

#### Scenario: Asked member with a sent mail
- **WHEN** an organizer opens the page of the asked member Mia, whose link is active and whose newest mail of the project was sent
- **THEN** the section "Link to the project" reads "link works, mail sent" and offers "Invite again" and "Revoke link"

#### Scenario: Member of the line-up who joined through the link
- **WHEN** an organizer opens the page of Clara, who joined the line-up by answering Yes through her link and whose mail of the project was sent
- **THEN** the section reads "link works, mail sent" and offers "Revoke link" and no "Invite again"

#### Scenario: Member of the line-up added by hand
- **WHEN** an organizer opens the page of Ben, whom an organizer added to the line-up by hand and who never had a link to the project
- **THEN** the section "Link to the project" reads "not notified yet" and offers neither "Revoke link" nor "Invite again"

#### Scenario: Revoked link
- **WHEN** an organizer opens the page of an asked member whose link was revoked
- **THEN** the section reads "link revoked" followed by the state of the newest mail and offers "Invite again" and no "Revoke link"

### Requirement: "Invite again" for one member
"Invite again" on the page of an asked member SHALL send the mail "Invite again" to this member at once, with a new link that replaces the old one in the transaction of the mail. The page SHALL then show the state of the new link and mail and the notice "{name} invited again.", in German "{name} erneut eingeladen.", as an `Alert` of the kind success that takes the focus. When the server invites nobody, because the member left the asked state meanwhile or has no gathering left to name, the page SHALL show `error-unexpected` in its region with `role="alert"` and read the member again. A mail of the project that still waits in the outbox SHALL go out and carry the link that the new one replaced.

#### Scenario: Invite one member again
- **WHEN** an organizer presses "Invite again" on the page of the asked member Mia Zander
- **THEN** the outbox holds one mail "Invite again" to Mia, her old link opens the page of an invalid link, her new link opens the project and the page shows "Mia Zander invited again." with the focus

#### Scenario: Member joined meanwhile
- **WHEN** Mia answered Yes through her link after the organizer opened her page, and the organizer presses "Invite again"
- **THEN** the outbox holds no new mail, the page shows "Something went wrong. Try again." in its region with `role="alert"` and then the view of a member of the line-up

### Requirement: Revoking the link of one member
"Revoke link" on the page of one member SHALL make the link of this member to the project invalid and SHALL send no mail. The member SHALL stay asked or stay in the line-up, and stored declines SHALL stay. The page SHALL then show `invitation-link-revoked` and the notice `invitation-revoked`, such as "Link of Mia Zander revoked.", as an `Alert` of the kind success that takes the focus. A mail of the project that still waits in the outbox SHALL go out and carry the link that no longer works.

#### Scenario: Revoke the link of an asked member
- **WHEN** an organizer presses "Revoke link" on the page of the asked member Mia Zander
- **THEN** her link opens the page of an invalid link, Mia is still asked with her declines, the outbox holds no new mail and the page shows "Link of Mia Zander revoked." with the focus

#### Scenario: Revoke the link of a member of the line-up
- **WHEN** an organizer revokes the link of Clara, who is in the line-up
- **THEN** Clara stays in the line-up with her responses and her link opens the page of an invalid link

### Requirement: Section "Gatherings" for an asked member
For an asked member the section "Gatherings" of the page of the member SHALL list only the gatherings that still lie in the project and that the member declined as an asked member of it, by first day, each with its title without a link, its days, the response "No" as the badge of the overview shows it and its comment below as the overview of a gathering shows the comment of a response. Without a stored decline the section SHALL read "No declines yet.", in German "Noch keine Absagen."

#### Scenario: Declines with a comment
- **WHEN** an organizer opens the page of the asked member Mia, who declined "Probe" with the comment "Bin im Urlaub" and "Konzert" without a comment
- **THEN** the section lists "Probe" and "Konzert" by first day, each with its days and "No", and "Bin im Urlaub" stands below "Probe"

#### Scenario: No decline
- **WHEN** an organizer opens the page of an asked member without a stored decline
- **THEN** the section "Gatherings" reads "No declines yet."

### Requirement: Section "Line-up" for an asked member
For an asked member the section "Line-up", in German "Mitwirkung", SHALL hold "Add to the line-up", in German "Von Hand eintragen", with the sentence "Added by hand, {firstName} stands at every gathering.", in German "Von Hand eingetragen steht {firstName} an jedem Treffen.", and "Stop asking", in German "Nicht mehr anfragen", with the variant `outline` and the sentence "The link to the project stops working then.", in German "Der Link zum Projekt gilt danach nicht mehr." "Add to the line-up" SHALL add the member to the line-up as "Saving the line-up" does, without a mail, keeping the link, turning each stored decline at a gathering that is neither past nor cancelled into the response No and notifying the member at each gathering a mail of the project named. The page SHALL then stay, show the view of a member of the line-up and the notice "{name} is in the line-up now.", in German "{name} wirkt jetzt mit.", as an `Alert` of the kind success that takes the focus. For an inactive asked member "Add to the line-up" and its sentence SHALL be missing. A failed action SHALL show `error-unexpected` in a region with `role="alert"`. When the member does not stand in the line-up afterwards, such as a member who became inactive meanwhile, the action counts as failed.

#### Scenario: Add an asked member by hand
- **WHEN** an organizer presses "Add to the line-up" on the page of the asked member Mia Zander, who declined "Probe" and whose mail of the project named "Probe" and "Konzert"
- **THEN** Mia is in the line-up and no longer asked, "Probe" holds No, "Konzert" holds a notified invitation without a response, her link still opens the project, the outbox holds no new mail and the page reads "in the line-up" below the heading and "Mia Zander is in the line-up now." with the focus

#### Scenario: Inactive asked member
- **WHEN** an organizer opens the page of an inactive asked member
- **THEN** the section "Line-up" offers "Stop asking" and no "Add to the line-up"

#### Scenario: Member turned inactive meanwhile
- **WHEN** an organizer presses "Add to the line-up" on the page of Mia Zander, who turned inactive after the page opened
- **THEN** the page shows "Something went wrong. Try again." in its region with `role="alert"` and no notice "Mia Zander is in the line-up now."

### Requirement: Withdraw period of "Stop asking"
"Stop asking" SHALL never ask. It SHALL turn into "Withdraw stop asking", in German "Nicht mehr anfragen widerrufen", with the seconds left for ten seconds behind `aria-hidden`, keep the variant `outline` and the focus, and offer "Pause the time", as "Withdraw instead of confirm" of `user-interface` describes. While the period runs a region with `role="status"` SHALL read "{name} will no longer be asked shortly. Press the button again to withdraw it. The page of the project opens afterwards.", in German "{name} ist gleich nicht mehr angefragt. Drücke den Knopf noch einmal, um das zu widerrufen. Danach geht es zur Seite des Projekts." While the time stands its first sentence SHALL read "{name} stays asked while the time stands still.", in German "{name} bleibt angefragt, solange die Zeit steht.", and the other sentences SHALL stay. A withdrawal SHALL read "{name} stays asked.", in German "{name} bleibt angefragt."

#### Scenario: Start the period
- **WHEN** an organizer presses "Stop asking" on the page of Mia Zander
- **THEN** the button reads "Withdraw stop asking" with the seconds behind `aria-hidden`, "Pause the time" stands next to it, the region reads "Mia Zander will no longer be asked shortly. Press the button again to withdraw it. The page of the project opens afterwards." and no request goes out

#### Scenario: Time stands
- **WHEN** the organizer then presses "Pause the time"
- **THEN** the region reads "Mia Zander stays asked while the time stands still. Press the button again to withdraw it. The page of the project opens afterwards."

#### Scenario: Withdraw
- **WHEN** the organizer presses "Withdraw stop asking" within ten seconds
- **THEN** no request goes out, Mia stays asked and the region reads "Mia Zander stays asked."

### Requirement: Outcome of "Stop asking"
When the period ends, Adunata SHALL end the asked state of the member, make the link to the project invalid, delete the declines the member stored as an asked member of this project and send no mail. A mail of the project that still waits in the outbox SHALL go out and carry the link that no longer works. The page of the project SHALL open with "{name} is no longer asked.", in German "{name} ist nicht mehr angefragt.", as an `Alert` of the kind success with `data-arrival-focus`. The member SHALL then be neither asked nor in the line-up and MAY be invited again through the selection. A failed action SHALL show `error-unexpected` as an `Alert` of the kind error in a region of its own with `role="alert"`, and the member SHALL stay asked. After a failure the page SHALL read the member again, so a member who joined the line-up meanwhile shows the view of a member of the line-up.

#### Scenario: Period ends
- **WHEN** an organizer presses "Stop asking" on the page of Mia Zander, who declined one gathering, and waits ten seconds
- **THEN** Mia is not asked, her link opens the page of an invalid link, her decline is gone, the outbox holds no new mail and the page of the project opens with the focus on "Mia Zander is no longer asked."

#### Scenario: Invite after stop asking
- **WHEN** an organizer stopped asking Mia and then ticks her in the selection of the project and sends
- **THEN** Mia gets the first mail of the project with a new link and is asked again

#### Scenario: Stop asking fails
- **WHEN** the server answers "Stop asking" with status 500
- **THEN** the page stays, shows "Something went wrong. Try again." in its region with `role="alert"` and Mia stays asked

#### Scenario: Member joined the line-up meanwhile
- **WHEN** Mia joins the line-up through her link while the period of "Stop asking" runs, so the server answers with status 404
- **THEN** the page shows the view of a member of the line-up with "Remove from the line-up" and "in the line-up" below the heading

### Requirement: Routes of the link of one member
`POST /api/projects/{id}/members/{memberId}/revocation` SHALL revoke the link of a member who is asked or in the line-up and has a link to the project, and SHALL answer 204. `DELETE /api/projects/{id}/asked/{memberId}` SHALL stop asking an asked member and SHALL answer 204. Both SHALL need an organizer session and SHALL answer 401 without one. Both SHALL answer 404 and change nothing for an unknown project and for a member they do not apply to. Neither SHALL send a mail.

#### Scenario: No organizer session
- **WHEN** a request to revoke the link of a member or to stop asking a member comes without a valid organizer session
- **THEN** Adunata answers with status 401 and the link still works

#### Scenario: Stop asking a member of the line-up
- **WHEN** an organizer sends `DELETE /api/projects/{id}/asked/{memberId}` for a member of the line-up
- **THEN** Adunata answers with status 404 and the member stays in the line-up with a working link

## MODIFIED Requirements

### Requirement: Asked members of a project
An asked member SHALL be a member who was asked for a project and is not in its line-up. Adunata SHALL store an asked member per project together with the link of the member to that project. The first mail of the project to a member SHALL make the member asked and give the member a link to the project. Asking a member SHALL create no invitation, so an asked member stands at a gathering of the project only through another project. A member in the line-up of a project SHALL never be asked for it. A member SHALL stop being asked by joining the line-up, through "Stop asking" and when an organizer takes the member out of the line-up. The selection of members for a project, the section "Asked" of the page of the project and the page of one member in the project SHALL show asked members.

#### Scenario: Asked member stands nowhere
- **WHEN** an organizer invites a member who stands at no gathering to a project with two upcoming gatherings
- **THEN** the member is asked, has no invitation at either gathering, is not in the line-up of the project and the outbox of mails holds one mail of the project to the member

#### Scenario: Member of the line-up is not asked
- **WHEN** a member of the line-up of a project gets a link to that project
- **THEN** the member stays in the line-up and is not asked

#### Scenario: Asked members listed
- **WHEN** an organizer reads `GET /api/projects/{id}/asked` after Mia Zander was invited to the project and declined one gathering
- **THEN** the list holds one entry for Mia with her id, her first and last name, that she is active, the count 1 of her declines and the state of her mail of the project

### Requirement: Selection of members for a project
The page at `/projects/<id>/invite` SHALL be the selection of members of a gathering with its steps "Choice" and "Check", the preselection, the search, the view, the status line and the history of the steps as "Invite active members" in `invitations` describes them, with the differences this requirement names. Below the heading "Invite members", in German "Mitglieder einladen", the step "Choice" SHALL say in muted text "to {name} with {count} upcoming gatherings", in German "zu {name} mit {count} kommenden Treffen", and for one gathering "to {name} with one upcoming gathering", in German "zu {name} mit einem kommenden Treffen", where `{count}` counts the gatherings of the project that have neither ended nor been cancelled. A member of the line-up SHALL have no check box and carry "in the line-up", in German "wirkt mit". An asked member SHALL have a check box and carry "asked", in German "angefragt", as "Asked members in the selection for a project" describes. Inactive members SHALL be missing. The preselection "Line-up of a project" SHALL not offer the own project. Opening the page while no gathering of the project takes responses SHALL lead to the page of the project.

#### Scenario: Rows of the choice
- **WHEN** an organizer opens the selection of Weihnachtsoratorium with 3 upcoming gatherings while Clara is in its line-up, Ben is asked, Mia is active and neither and Tom is inactive
- **THEN** the page shows "Invite members", "to Weihnachtsoratorium with 3 upcoming gatherings" muted below it, Clara's row reads "in the line-up" without a check box, Ben's row has an unticked check box and reads "asked", Mia's row has a check box and Tom has no row

#### Scenario: No gathering takes responses
- **WHEN** an organizer opens `/projects/<id>/invite` for a project whose only upcoming gathering has a passed deadline
- **THEN** the page of the project opens

### Requirement: Step "Check" of the selection for a project
The step "Check the invitation", in German "Einladung prüfen", SHALL read "{count} members receive an invitation to {name}. The mail names these {gatherings} gatherings.", in German "{count} Mitglieder bekommen eine Einladung zu {name}. Die Mail nennt diese {gatherings} Treffen.", and for one member "One member receives an invitation to {name}. The mail names these {gatherings} gatherings.", in German "Ein Mitglied bekommt eine Einladung zu {name}. Die Mail nennt diese {gatherings} Treffen." With one gathering the second sentence SHALL read "The mail names this gathering.", in German "Die Mail nennt dieses Treffen." When asked members are ticked, the step SHALL add "{count} of them are asked already and receive a new link.", in German "{count} davon sind schon angefragt und bekommen einen neuen Link.", and for one "One of them is asked already and receives a new link.", in German "Eines davon ist schon angefragt und bekommt einen neuen Link." A list of the gatherings that have neither ended nor been cancelled SHALL follow, each with title and days, by first day. The names per section, the warning, the button "Send {count} invitations", "Back to the choice" and the error alert SHALL stay as the selection of a gathering has them. The sentence "These are all active members who are not invited yet." SHALL not appear.

#### Scenario: Two members and three gatherings
- **WHEN** an organizer ticks two members on the selection of Weihnachtsoratorium with 3 upcoming gatherings and presses "Continue"
- **THEN** the step reads "2 members receive an invitation to Weihnachtsoratorium. The mail names these 3 gatherings.", lists the 3 gatherings with title and days by first day and offers "Send 2 invitations"

#### Scenario: One member and one gathering
- **WHEN** an organizer ticks one member on the selection of a project with one upcoming gathering and presses "Continue"
- **THEN** the step reads "One member receives an invitation to {name}. The mail names this gathering."

#### Scenario: Asked members among the chosen
- **WHEN** an organizer ticks three members, two of them asked, and presses "Continue"
- **THEN** the step contains "2 of them are asked already and receive a new link."

### Requirement: Route that invites members to a project
`POST /api/projects/{id}/invitations` SHALL take `memberIds` and invite the chosen members in one transaction. It SHALL answer 401 without an organizer session, 404 for an unknown project and 422 with the field `project` and the code `noOpenGathering` when no gathering of the project takes responses, and SHALL then create nothing. It SHALL skip a member who is inactive or in the line-up, and a member for whom the mail would name no gathering. For each other chosen member it SHALL store the hash of a new secret of the link to the project in place of an old one, record each gathering the mail names for the member and queue one mail. A member who is asked SHALL get the mail "Invite again", and every other member SHALL get the first mail of the project, which makes the member asked. A member named twice SHALL get one mail. Without `memberIds` it SHALL invite every active member who is neither asked nor in the line-up and SHALL invite no asked member again. It SHALL answer 201 with the count of invited members of both kinds. `GET /api/projects/{id}/asked` SHALL list the asked members of the project for an organizer, each with id, first and last name, whether the member is active, the count of stored declines at gatherings that still lie in the project and the state of the newest mail of the project to the member.

#### Scenario: Second press invites again
- **WHEN** an organizer invites Mia and Ben to a project and then sends the same request again
- **THEN** the first answer counts 2 and queues 2 first mails, the second answer counts 2 and queues 2 mails "Invite again", and the links of the first mails open the page of an invalid link

#### Scenario: One send with both kinds
- **WHEN** an organizer sends the asked member Ben and Mia, who was not asked, with Ben named twice
- **THEN** the answer counts 2, Ben gets one mail "Invite again" and Mia gets the first mail of the project

#### Scenario: Refused without a gathering that takes responses
- **WHEN** an organizer invites a member to a project whose only gatherings are cancelled or have begun
- **THEN** Adunata answers with status 422 and the code `noOpenGathering`, the member is not asked and the outbox of mails holds no new mail

#### Scenario: Members skipped
- **WHEN** an organizer invites an inactive member, a member of the line-up and Mia
- **THEN** the answer counts 1 and only Mia gets a mail and is asked

#### Scenario: Send without a choice
- **WHEN** an organizer sends the invitation without `memberIds` while Ben is asked and Mia is active and neither asked nor in the line-up
- **THEN** only Mia gets a mail

#### Scenario: Member who left the line-up
- **WHEN** an organizer took Clara out of the line-up of the project and then invites her to it
- **THEN** Clara is asked and gets a mail with a new link to the project

### Requirement: Taking a member out of the line-up
When an organizer takes a member out of the line-up of a project, alone on the page of the member or through "Edit line-up", the member SHALL leave the line-up and SHALL be taken out at every gathering of the project that has not ended, cancelled ones included, and the responses there SHALL be deleted. A gathering that has ended SHALL keep the member and the response. In the same transaction the member SHALL stop being asked and the link of the member to the project SHALL stop working, so adding the member again later does not make the old link work. Taking out SHALL send no mail and SHALL drop every mail about these invitations that waits in the outbox, except at a cancelled gathering, whose waiting mail tells of the cancellation. A mail of the project that still waits in the outbox SHALL go out and carry the link that no longer works.

#### Scenario: Gatherings that have not ended
- **WHEN** Clara accepted an upcoming gathering and a running gathering of the project Weihnachtsoratorium and an organizer takes her out of its line-up
- **THEN** Clara is no longer in the line-up, is taken out at both gatherings, both responses are deleted and the outbox of mails holds no new mail

#### Scenario: Ended gathering is a record
- **WHEN** Clara accepted a gathering of the project that has ended and an organizer takes her out of the line-up
- **THEN** Clara still stands at the ended gathering with her acceptance

#### Scenario: Waiting mail is dropped
- **WHEN** an organizer notified Clara a minute ago, her invitation mail still waits in the outbox, and the organizer takes her out of the line-up
- **THEN** the outbox no longer holds that mail and no mail goes out to Clara

#### Scenario: Waiting cancellation mail stays
- **WHEN** Clara accepted "Stimmprobe", an organizer cancels it, the cancellation mail to Clara still waits in the outbox, and the organizer takes her out of the line-up
- **THEN** Clara is taken out at "Stimmprobe" without a response, and the cancellation mail to her stays

#### Scenario: Member outside the line-up
- **WHEN** an organizer asks to take out a member who is not in the line-up of the project
- **THEN** Adunata changes nothing

#### Scenario: Link stops working on the page of the member
- **WHEN** Clara joined the line-up through her link to the project and an organizer takes her out on her page
- **THEN** her link opens the page of an invalid link and the outbox of mails holds no new mail

#### Scenario: Link stops working through "Edit line-up"
- **WHEN** Clara joined the line-up through her link, an organizer takes her out through "Edit line-up" and later adds her again by hand
- **THEN** her old link opens the page of an invalid link and Clara is not asked

### Requirement: Page of one member in a project
The page SHALL live at `/projects/<id>/members/<memberId>` in listing width. Its heading `h1` and its browser tab SHALL read "{name} in {project}", in German "{name} in {project}". Below the heading it SHALL show, muted, "in the line-up", in German "wirkt mit", or for an inactive member "in the line-up, inactive", in German "wirkt mit, inaktiv", and for an asked member "asked", in German "angefragt", or for an inactive asked member "asked, inactive", in German "angefragt, inaktiv". The sections "Gatherings", "Link to the project" and "Line-up" SHALL follow in this order.

#### Scenario: Open the page
- **WHEN** an organizer opens the page of the active member Clara Grün in the project Weihnachtsoratorium
- **THEN** the `h1` and the browser tab read "Clara Grün in Weihnachtsoratorium", the line below reads "in the line-up", and the sections "Gatherings", "Link to the project" and "Line-up" follow

#### Scenario: Inactive member
- **WHEN** an organizer opens the page of an inactive member of the line-up
- **THEN** the line below the heading reads "in the line-up, inactive"

#### Scenario: Asked member
- **WHEN** an organizer opens the page of the asked member Mia Zander in Weihnachtsoratorium
- **THEN** the `h1` reads "Mia Zander in Weihnachtsoratorium", the line below reads "asked", and the sections "Gatherings", "Link to the project" and "Line-up" follow in this order

#### Scenario: Width on a wide screen
- **WHEN** an organizer opens the page of Clara Grün in Weihnachtsoratorium on a screen 1280 px wide
- **THEN** the content and the header share the listing width

### Requirement: Access to the page of one member
A member who is neither in the line-up of the project nor asked for it SHALL redirect to the page of the project. A deleted or unknown project SHALL redirect to the gathering list. A failed load SHALL show the error of the route. Every route the page reads or writes SHALL need an organizer session and SHALL answer with status 401 without one.

#### Scenario: Member outside the line-up
- **WHEN** an organizer opens `/projects/<id>/members/<memberId>` for a member who is neither in the line-up of that project nor asked for it
- **THEN** the page of the project opens

#### Scenario: Asked member
- **WHEN** an organizer opens `/projects/<id>/members/<memberId>` for a member asked for that project
- **THEN** the page of the member opens

#### Scenario: Unknown project
- **WHEN** an organizer opens the page for a project id that no project has
- **THEN** the gathering list opens

#### Scenario: Failed load
- **WHEN** the server answers the load of the page with status 500
- **THEN** the page shows the error of the route

#### Scenario: No organizer session
- **WHEN** a request for the data of a member in a project comes without a valid organizer session
- **THEN** Adunata answers with status 401

### Requirement: Section "Line-up" of the page of one member
The section "Line-up", in German "Mitwirkung", SHALL hold a sentence of consequence and the button "Remove from the line-up", in German "Aus den Mitwirkenden nehmen", with the variant `outline`. The sentence SHALL read "{name} then stands at no upcoming gathering of the project. 3 acceptances lapse.", in German "{name} steht danach an keinem kommenden Treffen des Projekts. 3 Zusagen verfallen.", and SHALL leave out the second sentence without an acceptance that lapses. While the member has an active link to the project, "The link to the project stops working then.", in German "Der Link zum Projekt gilt danach nicht mehr.", SHALL follow the sentences about acceptances and come before the sentences of "Gathering in a second project on the page of one member". This requirement covers a member of the line-up. An asked member gets the section as "Section "Line-up" for an asked member" describes.

#### Scenario: Three acceptances lapse
- **WHEN** Clara accepted two gatherings and tentatively accepted one gathering of the project that are neither cancelled nor ended and lie in no other project of her line-up, and has no link to the project
- **THEN** the section reads "Clara Grün then stands at no upcoming gathering of the project. 3 acceptances lapse." and offers "Remove from the line-up"

#### Scenario: One acceptance lapses
- **WHEN** one acceptance would lapse
- **THEN** the second sentence reads "One acceptance lapses.", in German "Eine Zusage verfällt."

#### Scenario: Nothing lapses
- **WHEN** Clara has no accepted or tentative response at a gathering of the project that is neither cancelled nor ended, or only at an ended or a cancelled one, and has no link to the project
- **THEN** the section reads only "Clara Grün then stands at no upcoming gathering of the project."

#### Scenario: Member with an active link
- **WHEN** Clara joined the line-up through her link to the project, which still works, and one acceptance would lapse
- **THEN** the section reads "Clara Grün then stands at no upcoming gathering of the project. One acceptance lapses. The link to the project stops working then."

### Requirement: Taken out member and the link to a project
A gathering where a member of the line-up is taken out SHALL be closed to the member's link to the project: the page behind the link SHALL not list it, and an answer to it and its calendar file SHALL answer with status 404 and store nothing. The other gatherings of the project SHALL stay open to the link as before. A gathering where an organizer took the member off by hand SHALL be closed alike to the link of an asked member, and a decline the asked member stored for it SHALL not be handed over when the member joins the line-up.

#### Scenario: Asked member taken off by hand
- **WHEN** Clara was taken off "Stimmprobe" by hand, then taken out of the line-up, then invited to the project again, and opens the link of her new mail as an asked member
- **THEN** the page lists "Probe" and not "Stimmprobe", an answer to "Stimmprobe" answers with status 404, and her Yes at "Probe" leaves her taken out at "Stimmprobe" without a response

#### Scenario: Taken off one gathering
- **WHEN** Clara of the line-up of Weihnachtsoratorium was taken off "Stimmprobe" and opens her link to the project
- **THEN** the page lists "Probe" and not "Stimmprobe", and an answer to "Stimmprobe" or a request for its calendar file through the link answers with status 404
