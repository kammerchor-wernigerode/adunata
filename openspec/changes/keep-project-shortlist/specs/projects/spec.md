# Spec Delta

## ADDED Requirements

### Requirement: Shortlist of a project
A project SHALL have a shortlist of members, "Shortlisted", in German "Vorgemerkt". It SHALL hold each member at most once, and every organizer SHALL read and change the same one. A shortlisted member SHALL be neither asked nor in the line-up and SHALL stand at no gathering through the shortlist. A project without gatherings MAY have a shortlist.

#### Scenario: Shortlist without gatherings
- **WHEN** an organizer adds two active members to the shortlist of a project without gatherings and another organizer opens the page of the project
- **THEN** the other organizer sees both members on the shortlist

#### Scenario: Shortlisted member stands nowhere
- **WHEN** an organizer shortlists Mia for a project with two upcoming gatherings
- **THEN** Mia has no invitation at either gathering, is missing from `GET /api/projects/{id}/line-up` and `GET /api/projects/{id}/asked` and the outbox of mails holds no new mail

#### Scenario: New gathering in the project
- **WHEN** an organizer creates a gathering in a project that shortlists Mia
- **THEN** Mia has no invitation at the gathering and stays on the shortlist

### Requirement: Routes of the shortlist
`GET /api/projects/{id}/shortlist` SHALL list the members on the shortlist by last name, then first name, each with `memberId`, `firstName`, `lastName`, `sectionId` and `active`. `POST /api/projects/{id}/shortlist` SHALL take the added members as `memberIds` and the removed ones as `removedMemberIds` and answer with status 204. Both SHALL need an organizer session.

#### Scenario: Read the shortlist
- **WHEN** an organizer reads the shortlist of a project that holds the active Mia Zander and the inactive Ben Adler
- **THEN** the answer lists Ben with `"active": false` and then Mia with `"active": true`

#### Scenario: No organizer session
- **WHEN** a request without a valid organizer session reads or changes the shortlist, also one that carries the secret of a personal link
- **THEN** Adunata answers with status 401 and changes nothing

#### Scenario: Unknown project
- **WHEN** an organizer reads or changes the shortlist of a project id that no project has
- **THEN** Adunata answers with status 404 and changes nothing

### Requirement: Changing the shortlist
A change of the shortlist SHALL add the members in `memberIds` and take out those in `removedMemberIds` in one step and SHALL leave every other member as it is. It SHALL do neither with a member in both lists. A member already on the shortlist SHALL stay on it once, and taking out a member who is not on it SHALL change nothing. A change SHALL send no mail.

#### Scenario: Two organizers save one after the other
- **WHEN** two organizers open the page "Shortlist members" of a project that shortlists Anton, the first adds Pia and saves, and the second, whose page still shows the old list, takes Anton out, adds Theo and saves
- **THEN** the shortlist holds Pia and Theo

#### Scenario: Both add the same member
- **WHEN** two organizers add Pia at the same moment
- **THEN** both requests get status 204 and the shortlist holds Pia once

#### Scenario: Member in both lists
- **WHEN** a request names Anton, who is on the shortlist, and Pia, who is not, in `memberIds` and in `removedMemberIds`
- **THEN** Anton stays on the shortlist and Pia stays off it

### Requirement: Members who can be shortlisted
A change SHALL add only active members who are neither asked for the project nor in its line-up. It SHALL leave out every other member and every id that no member has without a refusal and SHALL store the rest of the change.

#### Scenario: Inactive member
- **WHEN** a request adds an active and an inactive member
- **THEN** only the active member is on the shortlist

#### Scenario: Member asked meanwhile
- **WHEN** an organizer ticks Mia and Pia on the page "Shortlist members", another organizer sends Mia the invitation to the project and the first one saves
- **THEN** the shortlist holds Pia and not Mia, and Mia stays asked

#### Scenario: Member of the line-up
- **WHEN** a request adds a member of the line-up of the project
- **THEN** the member stays in the line-up and is not on the shortlist

#### Scenario: Member taken out of the line-up
- **WHEN** an organizer takes Clara out of the line-up, or stops asking her, and then shortlists her
- **THEN** the shortlist holds Clara

### Requirement: End of the state "Shortlisted"
A member who becomes asked for the project or joins its line-up in any way SHALL leave the shortlist in the same step. The shortlists of other projects SHALL keep the member. Ending the asking or leaving the line-up SHALL not put the member back on the shortlist.

#### Scenario: Invitation to the project
- **WHEN** an organizer sends the invitation to a project that shortlists Mia and Ben to Mia
- **THEN** Mia is asked and off the shortlist, and Ben stays on it

#### Scenario: Invitation that skips a member
- **WHEN** an organizer invites the shortlisted Mia, whom an organizer took off by hand at every gathering the mail would name
- **THEN** Mia gets no mail, is not asked and stays on the shortlist

#### Scenario: "Set line-up"
- **WHEN** an organizer adds the shortlisted Mia through the page "Set line-up"
- **THEN** Mia is in the line-up and off the shortlist

#### Scenario: Gathering with invited members joins the project
- **WHEN** the project shortlists Clara, who declined "Adventssingen", Jakob, who never answered it, and Mia, who accepted it, no line-up holds them, and "Adventssingen" joins the project
- **THEN** Clara and Jakob are asked, Mia is in the line-up and the shortlist holds none of them

#### Scenario: Shortlist of another project
- **WHEN** Weihnachtsoratorium and Passion both shortlist Mia and she becomes asked for Weihnachtsoratorium
- **THEN** Mia stays on the shortlist of Passion

#### Scenario: Asking ends
- **WHEN** an organizer presses "Stop asking" for Mia, who was on the shortlist before she was asked
- **THEN** Mia is neither asked nor on the shortlist

#### Scenario: Save and invitation at the same moment
- **WHEN** one organizer saves Mia on the shortlist while another sends her the invitation to the project
- **THEN** in the end Mia is asked and not on the shortlist, whichever request came first

### Requirement: Inactive members of the shortlist
A shortlisted member who is deactivated SHALL stay on the shortlist, and an organizer SHALL be able to take the member out.

#### Scenario: Deactivated member
- **WHEN** an organizer deactivates the shortlisted Ben and then takes him out on the page "Shortlist members"
- **THEN** Ben is on the shortlist after the deactivation and off it after the save

### Requirement: Deleting a member and the shortlist
Deleting a member SHALL remove the member from every shortlist.

#### Scenario: Deleted member
- **WHEN** an organizer deletes a member whom two projects shortlist
- **THEN** the deletion succeeds and neither shortlist holds the member

### Requirement: Section "Shortlisted" on the page of a project
Between the section "Gatherings" and the section "Line-up" the page of a project SHALL show the section "Shortlisted". Its heading SHALL be an `h2` with the count, "Shortlisted (21)", in German "Vorgemerkt (21)", counting inactive members. Below it SHALL stand "Shortlist members", in German "Mitglieder vormerken", which opens the page `/projects/<id>/shortlist` and is never disabled.

#### Scenario: Order of the sections
- **WHEN** an organizer opens the page of a project with a gathering and an asked member
- **THEN** the sections "Gatherings", "Shortlisted", "Line-up" and "Asked" follow each other in this order

#### Scenario: Project without a gathering
- **WHEN** an organizer opens the page of a project without a gathering and chooses "Shortlist members"
- **THEN** the page `/projects/<id>/shortlist` opens

### Requirement: Primary button of the page of a project
"Shortlist members" SHALL be the only button of the page of a project with the variant `primary`, whatever the project holds. "Create gathering" and "Invite members" SHALL have the variant `outline`.

#### Scenario: Every state of the page
- **WHEN** an organizer opens the page of a project without a gathering, of one with an upcoming gathering and nobody shortlisted, of one with shortlisted members and of one whose gatherings are all past
- **THEN** on each of them "Shortlist members" is the only button with the variant `primary`

#### Scenario: Disabled "Invite members"
- **WHEN** an organizer opens the page of a project without a gathering that takes responses
- **THEN** "Invite members" has the variant `outline`, `aria-disabled="true"` and its reason below it

### Requirement: Members in the section "Shortlisted"
With shortlisted members the section SHALL show a box with the text "Not invited yet", in German "Noch nicht eingeladen", and below it the names in the groups, the headings and the order that "Members in the section "Line-up"" describes. A name SHALL be text and no link. An inactive member SHALL show "Inactive", in German "Inaktiv", after the name.

#### Scenario: Names by section
- **WHEN** the shortlist holds 2 members of "Soprano", 1 of "Alto" and 1 without a section
- **THEN** the box shows "Not invited yet", then "Soprano (2)", "Alto (1)" and "No section (1)" as `h3` in the order of the sections, each followed by its names sorted by last name, and no name is a link

#### Scenario: Ensemble without sections
- **WHEN** the ensemble has no section and the shortlist holds 5 members
- **THEN** the box shows the 5 names as one list without `h3`

#### Scenario: Inactive member
- **WHEN** the shortlist holds the inactive Ben Adler
- **THEN** his entry reads "Ben Adler" followed by "Inactive"

### Requirement: Empty section "Shortlisted"
Without a shortlisted member the section SHALL read "Nobody shortlisted.", in German "Niemand vorgemerkt.", and SHALL show no box.

#### Scenario: Nobody shortlisted
- **WHEN** an organizer opens the page of a project without a shortlisted member
- **THEN** the section reads "Shortlisted (0)", offers "Shortlist members" and reads "Nobody shortlisted." without "Not invited yet"

### Requirement: Folded groups of the section "Shortlisted"
The groups of the section "Shortlisted" SHALL fold under the rule of "Folded groups of the section "Line-up"", with the number of shortlisted members in place of that of the line-up. A trigger SHALL read such as "Alto, 6 shortlisted", in German "Alt, 6 vorgemerkt", and "No section, 2 shortlisted", in German "Ohne Register, 2 vorgemerkt".

#### Scenario: Narrow container from 24 members on
- **WHEN** the page of a project that shortlists 24 members in two sections and has 5 members in the line-up is shown at 390 px without a remembered choice
- **THEN** the groups of the section "Shortlisted" show only their triggers, and the groups of the section "Line-up" show their names

#### Scenario: Below 24 members
- **WHEN** a project that shortlists 23 members in two sections is shown at 390 px
- **THEN** the groups of the section "Shortlisted" show their names without a trigger

#### Scenario: Wide container
- **WHEN** a project that shortlists 60 members in three sections is shown at 1280 px
- **THEN** the groups stand side by side with their names and without a trigger

### Requirement: Remembered fold in the section "Shortlisted"
The device SHALL remember the fold of each group of the shortlist as it does for the line-up, across projects and tabs, but apart from the choices of the line-up.

#### Scenario: Same section in both lists
- **WHEN** the shortlist and the line-up of a project hold 30 members each, both folded at 390 px, and an organizer opens "Alto" in the section "Shortlisted"
- **THEN** "Alto" stands open there and stays folded in the section "Line-up"

#### Scenario: Remembered after a reload
- **WHEN** the organizer then reloads the page
- **THEN** "Alto" stands open in the section "Shortlisted" and every other group is folded

### Requirement: Size of the section "Shortlisted"
A name of 100 characters in the section "Shortlisted" SHALL break and never be cut. At 320 px and at 390 px with text at 200 % the page SHALL scroll only vertically.

#### Scenario: Long name on a narrow screen
- **WHEN** a project that shortlists a member with a last name of 100 characters without spaces is shown at 390 px with text at 200 %
- **THEN** the whole name is visible and the page has no horizontal scrollbar

### Requirement: Failed load of the section "Shortlisted"
When the shortlist cannot load, the section SHALL keep its heading without a count and "Shortlist members" and SHALL show "Adunata did not answer. Try again in a moment." with "Try again", which loads the shortlist again. When only the sections of the ensemble cannot load, the section SHALL show the names as one list without groups and no failure, because the section "Line-up" shows it.

#### Scenario: Shortlist fails
- **WHEN** the server answers the shortlist with status 500 and then, after "Try again", with one member
- **THEN** the section first reads "Shortlisted" with "Shortlist members" and the failure, while the section "Line-up" shows its members, and then "Shortlisted (1)" with the name

#### Scenario: Sections of the ensemble fail
- **WHEN** the shortlist loads with 3 members and the server answers the sections with status 500
- **THEN** the section "Shortlisted" shows the 3 names as one list, and the page shows exactly one "Adunata did not answer. Try again in a moment.", in the section "Line-up"

### Requirement: Page "Shortlist members"
The page SHALL live at `/projects/<id>/shortlist`. Its browser tab and its `h1` SHALL read "Shortlist members", in German "Mitglieder vormerken", and below the `h1`, muted, SHALL stand "for the project {name}", in German "für das Projekt {name}". It SHALL open for every project, also without a gathering. An unknown project SHALL show the page for a missing record, and a failed load the error of the route.

#### Scenario: Project without gatherings
- **WHEN** an organizer opens the page for Weihnachtsoratorium, which has no gathering
- **THEN** the page shows "Shortlist members" and "for the project Weihnachtsoratorium"

#### Scenario: Unknown project
- **WHEN** an organizer opens the page for an id that no project has
- **THEN** the page reads "Perhaps the project was deleted." and the address stays

#### Scenario: Failed load
- **WHEN** the server answers the shortlist with status 500 while the page loads
- **THEN** the page shows the error of the route

### Requirement: Parts of the page "Shortlist members"
From top the page SHALL show "Apply a preselection", the list with the `legend` "Members", in German "Mitglieder", the search field, the choice "Show" with "All" and "Shortlisted", in German "Alle" and "Vorgemerkte", the status line, the checkbox "Select all shown", the rows and the bar with "Save" as `primary` and "Cancel". Search and bar SHALL behave as on the page "Set line-up".

#### Scenario: Order of the parts
- **WHEN** an organizer opens the page of a project with active members
- **THEN** the parts follow each other in this order, "All" is chosen and "Save" and "Cancel" stand in the bar

#### Scenario: Search without a match
- **WHEN** an organizer enters "xyz", which no listed member has, and chooses "Reset search and filters"
- **THEN** the page first shows "No member matches the search “xyz”.", in German "Kein Mitglied passt auf die Suche „xyz“.", without "Select all shown", and then every row with the focus on the search field

### Requirement: Rows of the page "Shortlist members"
The page SHALL list every active member and every inactive shortlisted member by last name with name and section. Shortlisted members SHALL be ticked at first. A row SHALL say to the right, muted, "shortlisted", in German "vorgemerkt", for a shortlisted member with a tick, "is added", in German "kommt dazu", for a new tick and "is removed", in German "wird herausgenommen", for a cleared one. A shortlisted inactive member SHALL also show "Inactive".

#### Scenario: State of each row
- **WHEN** a project shortlists Anton and Theo, and an organizer opens the page, ticks Pia and clears the tick of Theo
- **THEN** the row of Anton is ticked and reads "shortlisted", that of Pia is ticked and reads "is added", that of Theo is not ticked and reads "is removed", and a row without a tick from the start shows no text

#### Scenario: Tick taken back
- **WHEN** the organizer then clears Pia and ticks Theo again
- **THEN** the row of Pia shows no text and that of Theo reads "shortlisted"

#### Scenario: Inactive members
- **WHEN** the inactive Ben is shortlisted and the inactive Dora is not
- **THEN** the row of Ben has a ticked checkbox and reads "shortlisted, Inactive", and Dora has no row

### Requirement: Members without a checkbox on the page "Shortlist members"
The row of an active member who is asked or in the line-up SHALL have no checkbox and SHALL read "asked", in German "angefragt", or "in the line-up", in German "wirkt mit". A changed tick of a member who becomes asked or joins the line-up while the page is open SHALL be dropped and SHALL not come back when that state ends. No preselection and no press on "Select all shown" SHALL tick such a member.

#### Scenario: Asked member and member of the line-up
- **WHEN** Hugo is asked for the project, Clara is in its line-up and an organizer applies "All active members ({count})"
- **THEN** the rows of Hugo and Clara have no checkbox and read "asked" and "in the line-up", and every other active member is ticked

#### Scenario: Member asked for a while
- **WHEN** an organizer ticks Pia, the page then shows her as "asked" after another organizer invited her, and later shows her with a checkbox again because the asking ended
- **THEN** Pia is not ticked and "Save" does not send her

### Requirement: Preselection on the page "Shortlist members"
"Apply a preselection", in German "Vorauswahl übernehmen", SHALL offer the options of the selection of members for a project, SHALL tick each member with a checkbox among the active members of the choice and SHALL never remove a tick. Its running load, its failed load and the failed load of the projects SHALL behave as in the step "Choice" of an invitation. While the members of a chosen preselection load, "Save" SHALL be locked too, so that no save leaves them out.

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

### Requirement: Checkbox in the head of the page "Shortlist members"
While a row shows, "Select all shown", in German "Alle angezeigten auswählen", SHALL stand directly above the rows and behave as "State of the checkbox in the head" and "Press on the checkbox in the head" of `invitations` describe. A tick SHALL move neither the head nor a row.

#### Scenario: Search and head
- **WHEN** an organizer enters a search that shows only Pia, who is not shortlisted, and presses "Select all shown" and then empties the search
- **THEN** Pia reads "is added" and every other tick is as before

#### Scenario: Clear all
- **WHEN** every shown row with a checkbox is ticked, 2 of them shortlisted, and an organizer presses "Select all shown"
- **THEN** no shown row is ticked, the 2 shortlisted members read "is removed" and the head keeps its position on the page at 1280 px and at 390 px

### Requirement: View "Shortlisted" on the page "Shortlist members"
The view "Shortlisted" SHALL list the shortlisted members and the members ticked when the view was chosen or by a preselection since. A tick cleared in the view SHALL keep its row. Without such a member the place of the rows SHALL show "No member matches the filter." with "Reset search and filters", as "Empty list after filter or search" of `user-interface` asks.

#### Scenario: View with a new tick
- **WHEN** an organizer ticks Pia, clears the tick of the shortlisted Theo and chooses "Shortlisted"
- **THEN** the rows show the shortlisted members, Theo among them, and Pia, and no member who is asked or in the line-up

#### Scenario: Nobody shortlisted
- **WHEN** nobody is shortlisted or ticked and an organizer chooses "Shortlisted"
- **THEN** the page shows "No member matches the filter.", in German "Kein Mitglied passt auf den Filter.", and "Reset search and filters"

### Requirement: Status line of the page "Shortlist members"
The status line SHALL name the stored shortlist, the rows listed, the new ticks and the cleared ones, such as "4 of 58 shortlisted, one is added, one is removed", in German "4 von 58 vorgemerkt, eines kommt dazu, eines wird herausgenommen", with "2 are added", in German "2 kommen dazu", and "2 are removed", in German "2 werden herausgenommen". A part with 0 SHALL be left out. A screen reader SHALL hear it as on the page "Set line-up".

#### Scenario: Added and removed members
- **WHEN** the shortlist holds 4 members, the page lists 58 and an organizer ticks two members and clears one shortlisted member
- **THEN** the status line reads "4 of 58 shortlisted, 2 are added, one is removed"

#### Scenario: No change
- **WHEN** an organizer opens that page
- **THEN** the status line reads "4 of 58 shortlisted"

### Requirement: Saving the shortlist
"Save", in German "Speichern", SHALL send only the members whose tick the organizer changed and SHALL open the page of the project with the success alert "Shortlist saved.", in German "Vorgemerkte gespeichert.", which takes the focus. It SHALL do so without a changed tick too. "Cancel", in German "Abbrechen", SHALL open the page of the project, store nothing and show no alert.

#### Scenario: Save
- **WHEN** a project shortlists Anton and Theo and an organizer ticks Pia, clears Theo and presses "Save"
- **THEN** the request holds only Pia in `memberIds` and only Theo in `removedMemberIds`, and the page of the project opens with the focus on "Shortlist saved." and shows Anton and Pia under "Shortlisted (2)"

#### Scenario: Save without a change
- **WHEN** an organizer presses "Save" without a changed tick
- **THEN** the shortlist stays as it is and the page of the project opens with "Shortlist saved."

#### Scenario: Cancel
- **WHEN** an organizer ticks Pia and presses "Cancel"
- **THEN** no request to change the shortlist goes out and the page of the project opens without an alert and without Pia on the shortlist

### Requirement: Page left while the shortlist or the line-up saves
When an organizer leaves the page "Shortlist members" or "Set line-up" while its save runs, the save SHALL still take effect. After the answer the organizer SHALL stay on the page they opened, and no success alert SHALL show.

#### Scenario: Other page during the save
- **WHEN** an organizer presses "Save" on the page "Shortlist members" or "Set line-up", opens "Members" in the navigation and the server then answers that the change is stored
- **THEN** the list of members stays open and the change is stored

### Requirement: Failed save of the shortlist
A failed save of the shortlist SHALL behave as "Failed save of the line-up" describes.

#### Scenario: Server fails
- **WHEN** the server answers "Save" with status 500
- **THEN** the bar shows "Adunata could not do this. If it happens again, tell the operator the error {id}.", every tick stays and the next change of a tick hides the error

#### Scenario: Project deleted meanwhile
- **WHEN** the server answers "Save" with status 404
- **THEN** every tick stays and the bar shows "This project no longer exists." with the link "To the gatherings"

## MODIFIED Requirements

### Requirement: Deleting a project
Deleting a project SHALL delete its shortlist, its line-up, its asked members with their stored declines, every link to it and every mail of the project, and keep every invitation. It SHALL delete all of them and the project in one action or nothing at all. After the confirmation of the question Adunata SHALL delete the project and open the gathering list with its notice.

#### Scenario: Delete
- **WHEN** an organizer presses "Delete project" in the form of the project Weihnachtsoratorium and confirms the question
- **THEN** the project is deleted and the gathering list opens with "Weihnachtsoratorium was deleted."

#### Scenario: Deleting keeps the invitations
- **WHEN** an organizer deletes a project whose line-up stands at a gathering
- **THEN** the line-up is gone, every invitation of the gathering stays and the outbox of mails holds no new mail

#### Scenario: Deleting removes asked members and links
- **WHEN** an organizer deletes a project with an asked member who declined one of its gatherings
- **THEN** the asked member, the stored decline and the link to the project are gone and the outbox of mails holds no new mail

#### Scenario: Deleting removes the shortlist
- **WHEN** an organizer deletes a project that shortlists two members
- **THEN** the project and its shortlist are gone and both members stay

#### Scenario: Deleting removes the mails of the project
- **WHEN** an organizer deletes a project with a sent mail and a waiting mail of the project
- **THEN** both mails are gone and the gatherings of the project stay

#### Scenario: Database fails in the middle of a deletion
- **WHEN** an organizer deletes a project and the database fails after the line-up is removed
- **THEN** Adunata answers with status 500, and the project, its shortlist, its line-up, its asked members, its links and its mails are all still there

### Requirement: Sentence of consequence of deleting a project
The section "Delete project", in German "Projekt löschen", SHALL show one sentence of consequence below its heading. It SHALL start with "This also removes the shortlist, the line-up, the asked members and the links to the project.", in German "Das entfernt auch Vorgemerkte, Mitwirkende, Angefragte und die Links zum Projekt.".

#### Scenario: Sentence without a gathering
- **WHEN** an organizer opens the form of a project without a gathering
- **THEN** the section "Delete project" reads "This also removes the shortlist, the line-up, the asked members and the links to the project."

### Requirement: Gatherings in the sentence of consequence
For a project with several gatherings the sentence of consequence SHALL then read "The 4 gatherings stay with everyone who stands at them.", in German "Die 4 Treffen bleiben mit allen, die daran stehen.", with the number of gatherings. For a project with one gathering the sentence of consequence SHALL then read "The gathering stays with everyone who stands at it.", in German "Das Treffen bleibt mit allen, die daran stehen.".

#### Scenario: Sentence of consequence
- **WHEN** an organizer opens the form of a project with 4 gatherings, then of a project with one gathering and then of a project without a gathering
- **THEN** the section "Delete project" reads "This also removes the shortlist, the line-up, the asked members and the links to the project. The 4 gatherings stay with everyone who stands at them.", then "This also removes the shortlist, the line-up, the asked members and the links to the project. The gathering stays with everyone who stands at it." and then "This also removes the shortlist, the line-up, the asked members and the links to the project."

### Requirement: Question before deleting a project
The section's button "Delete project", in German "Projekt löschen", SHALL open the question "Delete {name}?", in German "{name} löschen?", as "Question before a destructive action" of `user-interface` describes, with the sentence of consequence of the section as its description. The button SHALL keep the variant `outline`.

#### Scenario: Question
- **WHEN** an organizer presses "Delete project" in the form of the project Weihnachtsoratorium, which has no gathering
- **THEN** no request to delete goes out and the question "Delete Weihnachtsoratorium?", in German "Weihnachtsoratorium löschen?", shows "This also removes the shortlist, the line-up, the asked members and the links to the project." and the buttons "Back", in German "Zurück", and "Delete project"

#### Scenario: Back
- **WHEN** the organizer presses "Back" in the question
- **THEN** no request to delete goes out and the project stays

### Requirement: Page of a project without a gathering
Without a gathering the section SHALL show "No gatherings yet. Create one or tick this project in the form of an existing gathering.", in German "Noch keine Treffen. Lege eines an oder hake dieses Projekt im Formular eines vorhandenen Treffens an.", and "Create gathering" SHALL have the variant `outline`, because "Shortlist members" is the primary button of the page.

#### Scenario: No gathering
- **WHEN** an organizer opens the page of a project without a gathering
- **THEN** the section "Gatherings" shows "No gatherings yet. Create one or tick this project in the form of an existing gathering." and "Create gathering" with the variant `outline`

### Requirement: Section "Line-up" on the page of a project
Below the section "Shortlisted" the page of a project SHALL show the section "Line-up". Its heading SHALL be an `h2` with the count, "Line-up (25)", in German "Mitwirkende (25)", counting inactive members. Below the heading, muted and only while the line-up has an inactive member, the section SHALL read "one of them inactive", in German "davon eines inaktiv", or "2 of them inactive", in German "davon 2 inaktiv".

#### Scenario: Count with inactive members
- **WHEN** an organizer opens the page of a project whose line-up holds 25 members, 2 of them inactive
- **THEN** the section reads "Line-up (25)" as `h2`, "2 of them inactive" muted below it and offers "Invite members" and then "Set line-up"

#### Scenario: One inactive member
- **WHEN** the line-up holds 5 members and one of them is inactive
- **THEN** the line below the heading reads "one of them inactive"

#### Scenario: No inactive member
- **WHEN** every member of the line-up is active
- **THEN** the section shows no line about inactive members

### Requirement: Actions of the section "Line-up"
After its heading and the line about inactive members the section "Line-up" SHALL show its actions. First SHALL stand "Invite members", in German "Mitglieder einladen", with the variant `outline` as "Action "Invite members" in the section "Line-up"" describes. Last SHALL stand "Set line-up", in German "Mitwirkende festlegen", with the variant `outline`, which opens the page "Set line-up".

#### Scenario: Order of the actions
- **WHEN** an organizer opens the page of a project without a recipient of the notification or of the reminder
- **THEN** the section "Line-up" offers "Invite members" and then "Set line-up", which opens the page "Set line-up", both with the variant `outline`

### Requirement: Action "Invite members" in the section "Line-up"
The section "Line-up" of the page of a project SHALL offer "Invite members", in German "Mitglieder einladen", as its first action, as a button with the variant `outline` that opens the selection of members for this project at `/projects/<id>/invite`.

#### Scenario: Button opens the selection
- **WHEN** an organizer opens the page of a project with an upcoming gathering whose deadline has not passed and chooses "Invite members"
- **THEN** the page `/projects/<id>/invite` opens

### Requirement: Place of "Notify line-up" among the actions of the section "Line-up"
"Notify line-up ({count})" SHALL stand right after "Invite members", before "Remind line-up ({count})" and "Set line-up". No action of the section SHALL have the variant `primary`.

#### Scenario: Order with all four actions
- **WHEN** an organizer opens the page of a project with 3 recipients of the notification and 2 recipients of the reminder
- **THEN** the section offers "Invite members", "Notify line-up (3)", "Remind line-up (2)" and "Set line-up" in this order, and none of them has the variant `primary`

### Requirement: Expiry of the line-up of a project
Once the last day of the last gathering of a project, counting cancelled gatherings, lies further back than the retention period for whole responses, the retention SHALL delete the shortlist and the line-up of the project, its asked members with their stored declines, every link to the project and the record of every mail of the project. The project SHALL stay with its name, its description and its gatherings. A project without a gathering SHALL keep all of it. Adunata SHALL send no mail.

#### Scenario: Project past the period
- **WHEN** the operator configured the default periods, the last gathering of Weihnachtsoratorium ended 366 days ago, Clara is in its line-up, Mia is asked with a link to the project and the retention runs
- **THEN** the line-up of Weihnachtsoratorium and its asked members are empty, Mia's link to the project opens the page of an invalid link, the project keeps its name, its description and its gatherings and the outbox of mails holds no new mail

#### Scenario: Project with only a shortlist past the period
- **WHEN** the operator configured the default periods, the last gathering of Sommer ended 366 days ago, Sommer shortlists Ben, has no line-up, no asked member and no mail and the retention runs
- **THEN** the shortlist of Sommer is empty

#### Scenario: Shortlist within the period or without a gathering
- **WHEN** the operator configured the default periods, a project whose last gathering ended 365 days ago and a project without a gathering shortlist Ben and the retention runs
- **THEN** Ben stays on both shortlists

#### Scenario: Project within the period
- **WHEN** the operator configured the default periods, the last gathering of Weihnachtsoratorium ended 365 days ago and the retention runs
- **THEN** Clara stays in its line-up and Mia stays asked

#### Scenario: Cancelled last gathering counts
- **WHEN** the operator configured the default periods, a gathering of Weihnachtsoratorium ended 400 days ago, its last gathering is cancelled and ended 300 days ago and the retention runs
- **THEN** Clara stays in its line-up and Mia stays asked

#### Scenario: Project without a gathering
- **WHEN** the operator configured the default periods, the project Sommer was created two years ago, has no gathering or lost every gathering by deletion, holds Clara in its line-up and Mia as asked and the retention runs
- **THEN** Clara stays in its line-up and Mia stays asked with her link to the project

#### Scenario: New gathering before the period ends
- **WHEN** the operator configured the default periods, a gathering of Weihnachtsoratorium ended 400 days ago, an organizer added a gathering that ends next month and the retention runs
- **THEN** Clara stays in its line-up and Mia stays asked

#### Scenario: Deleted gathering moves the last day back
- **WHEN** the operator configured the default periods, the gatherings of Weihnachtsoratorium ended 400 and 100 days ago, an organizer deletes the one that ended 100 days ago and the retention runs
- **THEN** the line-up of Weihnachtsoratorium and its asked members are empty

#### Scenario: Keep everything
- **WHEN** the operator set the period for whole responses to `never`, the last gathering of Weihnachtsoratorium ended two years ago and the retention runs
- **THEN** Clara stays in its line-up and Mia stays asked with her link to the project

#### Scenario: Page of a project after its line-up expired
- **WHEN** an organizer opens the page of Weihnachtsoratorium after the retention deleted its line-up and its asked members
- **THEN** the page shows the project with its gatherings, the section reads "Line-up (0)" and "Nobody is in the line-up yet.", in German "Noch niemand wirkt mit.", the page has no trigger "Asked" and shows no error

### Requirement: Two groups on the page of a project
From a window of 108rem the page of a project SHALL show the section "Gatherings" at the left and the sections "Shortlisted", "Line-up" and "Asked" below each other at the right, 2rem apart, as "Pages with two groups" of `user-interface` describes. Notice and description SHALL stay above both groups. The right group SHALL reach beyond the frame of the organizer area, and the heading row and the footer SHALL end at its right edge.

#### Scenario: Both sides of the threshold
- **WHEN** an organizer opens the page of a project at 1728 px and at 1727 px, in a browser whose scroll bar takes no room
- **THEN** at 1728 px "Shortlisted" stands right of "Gatherings" with its heading at the same height
- **AND** at 1727 px "Shortlisted" stands below "Gatherings" and the footer is 62rem wide

#### Scenario: Place on a wide screen
- **WHEN** an organizer opens the page of a project at 1920 px and at 2560 px, in the same browser
- **THEN** the content reaches from 592 px to 1808 px and from 912 px to 2128 px, and the right edges of "Edit project", in German "Projekt bearbeiten", of the right group and of the footer are the same, each within 1 px
- **AND** the page does not scroll sideways

#### Scenario: Forms of the lists
- **WHEN** an organizer opens the page of a project with an upcoming gathering and a line-up of 41 members in two sections at 1728 px
- **THEN** the counts of the gathering stand in a column at the right of its row, and the two groups of the line-up stand side by side without a fold

#### Scenario: Project without content
- **WHEN** an organizer opens the page of a project without a gathering, a shortlist and a line-up at 1920 px
- **THEN** the text about no gatherings stands at the left and the sections "Shortlisted" and "Line-up" with their texts and their actions at the right
