# Spec Delta

## ADDED Requirements

### Requirement: Edit action in a row
A row of a gathering that is neither cancelled nor ended SHALL offer a link that opens the form of that gathering, in the gathering list by date and by project and on the page of a project. It SHALL show only an icon, have no visible edge and carry the accessible name "Edit {title}", in German "{title} bearbeiten". A row of a cancelled or ended gathering SHALL offer no such link.

#### Scenario: Gathering list in both orders
- **WHEN** an organizer opens the gathering list with the upcoming gathering "Rehearsal weekend" in a current project, by project and then by date
- **THEN** its row offers the link "Edit Rehearsal weekend", in German "Rehearsal weekend bearbeiten", in both orders, and the link opens the form of that gathering

#### Scenario: Page of a project
- **WHEN** an organizer opens the page of a project with five upcoming gatherings and opens "More upcoming gatherings (2)"
- **THEN** each of the five rows offers the link to edit its gathering

#### Scenario: Gathering that runs today
- **WHEN** the first day of a gathering has begun, its last day has not passed and it is not cancelled
- **THEN** its row offers the link to edit it

#### Scenario: Cancelled or ended gathering
- **WHEN** the gathering list or the page of a project shows the row of a cancelled gathering, also one whose first day still lies ahead, or of an ended gathering
- **THEN** the row offers no link to edit it

### Requirement: Place of the edit action in a row
The edit action SHALL stand at the end of the row, on a narrow and on a wide screen. Where the row is too narrow for the title to stand beside it, it SHALL stand at the right below the state of the responses. In a list whose rows stand in columns, the states of the responses SHALL share one right edge, also when only some rows offer the action.

#### Scenario: Phone
- **WHEN** a row with the edit action is shown at 320 px and at 390 px
- **THEN** the action stands to the right of the title inside the row, is at least 44 px wide and high, and the page has no horizontal scrollbar

#### Scenario: Enlarged text
- **WHEN** a row with the edit action is shown at 390 px with text at 150 %, at 170 % and at 200 %
- **THEN** the action stands inside the row below the state of the responses and the page has no horizontal scrollbar

#### Scenario: Cancelled gathering between others
- **WHEN** the gathering list at 1280 px shows a cancelled and an upcoming gathering in the group of one project
- **THEN** the states of the responses of both rows end at the same right edge, and the action stands to the right of it in the row of the upcoming gathering

### Requirement: Notice after saving from the gathering list
After a save returned to the gathering list, the list SHALL show the notice "{title}, {span} saved.", in German "{title}, {span} gespeichert.", as a success alert below its head and SHALL move the focus to it. The title SHALL travel in the state of the navigation, never in the address of the page. Opening the gathering list any other way SHALL show no such notice.

#### Scenario: Return after saving
- **WHEN** an organizer opens the form of "Probe" on 5 December 2026 from the gathering list, changes the title to "Generalprobe" and saves
- **THEN** the gathering list shows "Generalprobe, Sat, December 5, 2026 saved." with the focus on it and lists the gathering with its new title

#### Scenario: Back to the list
- **WHEN** the gathering list shows the notice, the organizer opens a gathering and goes back with the Back button of the browser
- **THEN** the gathering list shows no notice

### Requirement: Destination of Save in the form of a stored gathering
"Save" in the form that changes a stored gathering SHALL go where "Cancel in the form of a stored gathering" leads, also when the gathering no longer lies in the project whose page opened the form.

#### Scenario: Save returns to the gathering list
- **WHEN** an organizer opens the form that changes a gathering from a row of the gathering list and saves
- **THEN** the gathering list opens in the order it was shown in

#### Scenario: Save returns to the page of a project
- **WHEN** an organizer opens the form that changes a gathering from a row on the page of the project Sommer and saves
- **THEN** the page of the project Sommer opens

#### Scenario: Tick of the project removed
- **WHEN** an organizer opens the form that changes a gathering from a row on the page of the project Sommer, removes the tick of Sommer and saves
- **THEN** the page of the project Sommer opens, names the saved gathering in its notice and no longer lists it

#### Scenario: Save after the question about the mail
- **WHEN** an organizer opens the form from a row of the gathering list, changes the first day of a gathering with a member to tell, saves and answers the question about the mail
- **THEN** the gathering list opens with the notice that names the saved gathering

#### Scenario: Save after the project was refused as deleted
- **WHEN** an organizer opens the form that changes a gathering from a row on the page of the project Sommer, the server answers "Save" that Sommer no longer exists and the organizer saves again
- **THEN** the gathering list opens with the notice that names the saved gathering

### Requirement: Deleted project whose page opened the form of a stored gathering
Once the server refused the project whose page opened the form of a stored gathering as deleted, or when the first list of projects does not hold it, the gathering list SHALL take the place of the page of the project for "Cancel" and "Save".

#### Scenario: Project refused as deleted
- **WHEN** an organizer opens the form from a row on the page of the project Sommer, the server answers "Save" that Sommer no longer exists and the organizer presses "Cancel"
- **THEN** the gathering list opens

#### Scenario: Project deleted meanwhile
- **WHEN** an organizer opens the form from a row on the page of a project, another organizer deletes the project and the organizer presses "Cancel" once the data of the project is out of date
- **THEN** the page for a missing record of `user-interface` shows and reads "Perhaps the project was deleted."

## MODIFIED Requirements

### Requirement: Cancel in the form of a stored gathering
"Cancel", in German "Abbrechen", in the form that changes a stored gathering SHALL store nothing and return to the view whose row opened the form, which is the gathering list or the page of a project. Without such a view it SHALL open the page of the gathering. The target SHALL NOT depend on the history of the browser and SHALL stay the same after a reload of the form.

#### Scenario: Cancel returns to the gathering
- **WHEN** an organizer chooses "Edit gathering" on the page of the gathering with the id 1, changes the title and presses "Cancel"
- **THEN** the address `/gatherings/1` opens and the gathering keeps its stored title

#### Scenario: Cancel after opening the address of the form
- **WHEN** an organizer opens the address `/gatherings/1/edit` directly and presses "Cancel"
- **THEN** the address `/gatherings/1` opens

#### Scenario: Cancel returns to the gathering list
- **WHEN** an organizer chose "By date", opens the form from a row of the gathering list, changes the title and presses "Cancel"
- **THEN** the gathering list opens by date and the gathering keeps its stored title

#### Scenario: Cancel returns to the page of a project
- **WHEN** an organizer opens the form from a row on the page of the project with the id 7 and presses "Cancel"
- **THEN** the address `/projects/7` opens

#### Scenario: Cancel after a reload
- **WHEN** an organizer opens the form from a row of the gathering list, reloads the page and presses "Cancel"
- **THEN** the gathering list opens

### Requirement: Destination of Save in the form of a gathering
"Save" in the form of a new gathering SHALL open the page of the project when the form was opened from there and the stored gathering lies in that project, as "Page opened after saving from a project" of `projects` describes, otherwise the page of the gathering. When the server refuses the project the form of a new gathering was opened from as deleted, "Save" SHALL open the page of the gathering.

#### Scenario: Deleted project of origin
- **WHEN** an organizer opens the form of a new gathering from the page of the project Sommer, the server answers on "Save" that Sommer no longer exists and the organizer saves again
- **THEN** Adunata opens the page of the new gathering

#### Scenario: Save from the page of a project
- **WHEN** an organizer chooses "Create gathering" on the page of the project Sommer and saves
- **THEN** Adunata opens the page of the project Sommer

#### Scenario: Save without a project of origin
- **WHEN** an organizer saves the form of a new gathering that was not opened from the page of a project, or a form that changes a gathering and was opened from its page or through its address
- **THEN** Adunata opens the page of the gathering

### Requirement: Counts in the notice after a save
After a successful save of a new gathering that returns to the page of a project the form SHALL read the counts of the saved gathering and build the notice of the save from them. When that read fails, the save SHALL count as done and the notice SHALL show only its first sentence. After a save, a cancellation and a change of invitations, the client SHALL read the counts of the gathering again where it shows them.

#### Scenario: New gathering in a project with a line-up
- **WHEN** an organizer creates a gathering from the page of a project whose line-up has three active members
- **THEN** the page of the project shows "3 members of the line-up stand at it, not notified yet." in the notice, in German "3 Mitwirkende stehen daran, noch nicht benachrichtigt."

#### Scenario: Counts fail after the save
- **WHEN** the gathering is saved and the read of its counts fails
- **THEN** the page of the project opens with the notice of `gathering-saved` and without a second sentence

### Requirement: Save and add another gathering
The form for a new gathering SHALL offer a second button "Save & add another", in German "Speichern & Weiter", after the button "Save". The form that changes a gathering SHALL NOT offer it. In the form for a new gathering "Save" SHALL stay the button that the Enter key triggers and SHALL open the page of the stored gathering, unless that form was opened from the page of a project, as "Page opened after saving from a project" of `projects` says.

#### Scenario: Second button only for a new gathering
- **WHEN** an organizer opens the form for a new gathering and then the form that changes a gathering
- **THEN** the first form shows "Save" followed by "Save & add another" and the second form shows "Save" without "Save & add another"

#### Scenario: Save and add another
- **WHEN** an organizer fills the form for a new gathering with title "Probenwochenende", the place "Wernigerode", a description and the days 12 to 14 March 2027 and chooses "Save & add another"
- **THEN** Adunata stores the gathering, the form stays open with title, places and description unchanged, first and last day are empty, the focus is on the title and an element with `role="status"` reads the title and "Fri, March 12 – Sun, March 14, 2027" with a link to the page of the stored gathering

#### Scenario: Next save replaces the line
- **WHEN** an organizer stores a gathering with "Save & add another" and then another one with different days the same way
- **THEN** the line names only the second gathering

#### Scenario: Refusal replaces the line
- **WHEN** an organizer stores a gathering with "Save & add another" and the next save with "Save & add another" is refused because the first day lies in the past
- **THEN** the line disappears, the form keeps every value, marks the first day and moves the focus to it

#### Scenario: Enter saves and opens the page
- **WHEN** an organizer fills the form for a new gathering and presses Enter in the title
- **THEN** Adunata stores the gathering and opens its page

#### Scenario: No double save
- **WHEN** a save runs after an organizer chose "Save & add another"
- **THEN** both "Save" and "Save & add another" are disabled until the save finishes

#### Scenario: List shows the stored gathering
- **WHEN** an organizer stores a gathering with "Save & add another" and opens the gathering list
- **THEN** the list shows the stored gathering among the upcoming gatherings
