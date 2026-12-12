## MODIFIED Requirements

### Requirement: Gathering data
A gathering SHALL have a title, an ordered list of places, a first day and a last day. The description SHALL be optional. A gathering SHALL lie in no project, in one or in several. The last day SHALL NOT be before the first day. A first day equal to the last day SHALL be valid. A new first day SHALL NOT be before today in the time zone of the instance. When a gathering changes, this applies only if its first day differs from the stored one. The form SHALL offer only days that can be valid and SHALL move the last day along with the first day.

#### Scenario: Create a gathering
- **WHEN** an organizer creates a gathering with title, the places "Köln" and "Düsseldorf", first day and last day
- **THEN** Adunata stores the gathering with the places in this order and lists it among upcoming gatherings

#### Scenario: Gathering in two projects
- **WHEN** an organizer creates a gathering with the projects Weihnachtsoratorium and Passion ticked
- **THEN** Adunata stores the gathering in both projects and reads both with the gathering

#### Scenario: Last day before first day
- **WHEN** an organizer enters a last day that lies before the first day
- **THEN** Adunata rejects the gathering and marks the last day as invalid

#### Scenario: One-day gathering
- **WHEN** an organizer creates a gathering whose first day is today and whose last day equals the first day
- **THEN** Adunata stores the gathering

#### Scenario: New gathering starts in the past
- **WHEN** an organizer creates a gathering whose first day lies before today
- **THEN** Adunata rejects the gathering with the error code `firstDayInPast` on the first day and the form shows a translated message at the first day

#### Scenario: Changed first day in the past
- **WHEN** an organizer changes the first day of a gathering that has not ended to a day before today that differs from the stored first day
- **THEN** Adunata rejects the change with the error code `firstDayInPast` on the first day and keeps the gathering as it was

#### Scenario: Running gathering keeps its first day
- **WHEN** an organizer changes the title of a running gathering whose stored first day lies before today and sends that first day unchanged
- **THEN** Adunata stores the change

#### Scenario: Calendar of the first day
- **WHEN** an organizer opens the calendar of the first day
- **THEN** every day before today by the date of the browser is disabled, except the first day already chosen, and today is enabled

#### Scenario: Calendar of the last day
- **WHEN** an organizer has chosen 12 March as the first day and opens the calendar of the last day
- **THEN** every day before 12 March is disabled and 12 March is enabled

#### Scenario: Last day moves with the first day
- **WHEN** the first day is 12 March, the last day is 14 March and the organizer changes the first day to 15 March
- **THEN** the form shows 17 March as the last day

#### Scenario: Nothing moves without both days
- **WHEN** the last day is set, the first day is empty and the organizer chooses a first day
- **THEN** the last day stays as it was

### Requirement: Page actions of gatherings
The gathering list SHALL offer "Create project", in German "Projekt anlegen", with the variant `outline`, followed by "Create gathering", in German "Treffen anlegen", with the variant `primary`, as the page actions in the page header. Both SHALL stand also without any project. The page of a gathering SHALL offer "Edit gathering" as the page action in the page header. The page actions SHALL sit at the top right on the line of the main heading, outside the heading. When heading and actions do not fit on one line, the actions SHALL wrap below the heading. The page of a gathering that is cancelled or has ended SHALL offer no page action.

#### Scenario: Create gathering in the header
- **WHEN** an organizer opens the gathering list
- **THEN** the link "Create project" is the first control after the main heading outside the heading and the link "Create gathering" follows it. The heading still names the page and the browser tab

#### Scenario: Create project opens the form
- **WHEN** an organizer chooses "Create project" on the gathering list
- **THEN** the form of a new project opens at `/projects/new`

#### Scenario: Edit gathering in the header
- **WHEN** an organizer opens a gathering that is neither cancelled nor ended
- **THEN** the link "Edit gathering" is the first control after the main heading outside the heading. Span, location and description follow below the header

#### Scenario: No edit for an ended or cancelled gathering
- **WHEN** an organizer opens a gathering that has ended or is cancelled
- **THEN** the page shows no link "Edit gathering"

### Requirement: Save and add another gathering
The form for a new gathering SHALL offer a second button "Save & add another", in German "Speichern & Weiter", after the button "Save". The form that changes a gathering SHALL NOT offer it. "Save" SHALL stay the button that the Enter key triggers and SHALL open the page of the stored gathering, unless the form was opened from the page of a project, as "Create a gathering from a project" of `projects` says.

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

## ADDED Requirements

### Requirement: Alert after deleting a project
After a project was deleted, the gathering list SHALL show a success alert below its head that names the project, such as "Weihnachtsoratorium was deleted.", in German "Weihnachtsoratorium ist gelöscht.", and SHALL move the focus to it. Opening the gathering list any other way SHALL show no such alert.

#### Scenario: After a deletion
- **WHEN** the deletion of the project Weihnachtsoratorium has ended
- **THEN** the gathering list shows "Weihnachtsoratorium was deleted." with the focus on it

#### Scenario: Open from the header
- **WHEN** an organizer opens the gathering list through the entry "Gatherings"
- **THEN** the page shows no alert about a deleted project

#### Scenario: Back to the list after a deletion
- **WHEN** the gathering list shows "Weihnachtsoratorium was deleted.", the organizer opens a gathering and goes back with the Back button of the browser
- **THEN** the gathering list shows no alert about a deleted project

### Requirement: Joining and leaving projects
Only a gathering that is neither cancelled nor ended and to which no member is invited SHALL join a project. Adunata SHALL refuse every other join: a cancelled gathering with the code `cancelled`, a gathering with an invited member with the code `invited`, both at the field `projectIds`, and an ended gathering as every change of it with the code `ended`. A gathering SHALL leave a project at any time its form is open, and everyone invited to it SHALL stay invited. A gathering in a project SHALL still receive invitations. A project that no longer exists SHALL be refused with the code `deleted` at the field `projectIds` and its id as `conflict`. Joining or leaving a project SHALL send no mail.

#### Scenario: Join without invitations
- **WHEN** an organizer ticks the project Weihnachtsoratorium for a gathering without invited members and saves
- **THEN** the gathering lies in Weihnachtsoratorium

#### Scenario: Join with invitations
- **WHEN** an organizer saves a gathering with an invited member and a project it does not lie in yet
- **THEN** Adunata refuses the change with the code `invited` at `projectIds` and keeps the gathering as it was

#### Scenario: Join of a cancelled gathering
- **WHEN** an organizer saves a cancelled gathering with a project it does not lie in yet
- **THEN** Adunata refuses the change with the code `cancelled` at `projectIds`

#### Scenario: Join of an ended gathering
- **WHEN** an organizer saves an ended gathering with a project it does not lie in yet
- **THEN** Adunata refuses the change with the code `ended`

#### Scenario: Leave with invitations
- **WHEN** an organizer removes the tick of a project from a gathering with invited members and saves
- **THEN** the gathering lies no longer in the project, every invitation stays and the outbox of mails holds no new mail

#### Scenario: Project deleted meanwhile
- **WHEN** an organizer saves a gathering with a ticked project that was deleted meanwhile
- **THEN** Adunata refuses it with the code `deleted` at `projectIds` with the id of that project as `conflict` and stores nothing

### Requirement: Field of the projects
The form of a gathering SHALL show the field "Projects", in German "Projekte", as its first `fieldset` before "Title", as a list of checkboxes with a `legend` and without a hint. It SHALL list the current projects in the order of current projects and a past project only when the gathering already lies in it or the form was opened from the page of that project. The first four projects and every ticked project SHALL stand open. The others SHALL stand behind the trigger "More projects (8)", in German "Weitere Projekte (8)", with `aria-expanded`. Without any project in the instance the field SHALL be left out. A new gathering SHALL start without a tick, and from the page of a project with that project ticked. "Save & add another" SHALL keep the ticks. "Save" SHALL open the page of the project when the form was opened from there, otherwise the page of the gathering. The form of a gathering with an invited member SHALL list only the projects it lies in, ticked, followed by "Only a gathering without invited members can join a project.", in German "In ein Projekt kommt nur ein Treffen ohne Eingeladene.". The form of a cancelled gathering SHALL list only the projects it lies in, ticked, without that sentence. When the server refuses a join with `invited`, the field SHALL show "Members were invited to this gathering in the meantime. Only a gathering without invited members can join a project.", in German "Inzwischen sind Mitglieder zu diesem Treffen eingeladen. In ein Projekt kommt nur ein Treffen ohne Eingeladene.", and SHALL remove the new ticks. When the server refuses a join with `cancelled`, the field SHALL show "This gathering was cancelled in the meantime. A cancelled gathering cannot join a project.", in German "Dieses Treffen wurde inzwischen abgesagt. Ein abgesagtes Treffen kommt in kein Projekt.", and SHALL remove the new ticks. When the server refuses a deleted project, the field SHALL show "The project Passion no longer exists. Its tick is removed. Save again.", in German "Das Projekt Passion gibt es nicht mehr. Sein Häkchen ist entfernt. Speichere noch einmal.", and SHALL remove its tick. A refusal with `deleted` SHALL keep the sentence about invited members, and a refusal with `invited` or `cancelled` SHALL hide it. When the server refuses the project the form was opened from as deleted, "Save" SHALL open the page of the gathering. After each refusal the focus SHALL move to the text and every other value SHALL stay. Taking a gathering out of a project SHALL show no preview.

#### Scenario: No project
- **WHEN** an organizer opens the form of a new gathering in an instance without projects
- **THEN** the form starts with "Title" and shows no field "Projects"

#### Scenario: One project
- **WHEN** the instance has one current project
- **THEN** the field "Projects" lists it unticked before "Title"

#### Scenario: Five projects
- **WHEN** the instance has five current projects
- **THEN** the field shows four checkboxes and the trigger "More projects (1)"

#### Scenario: Twelve projects
- **WHEN** the instance has twelve current projects and the form is shown at 390 px
- **THEN** the field shows four checkboxes and "More projects (8)" and "Title" starts within the first 560 px of the page

#### Scenario: Ticked project behind the trigger
- **WHEN** a gathering lies in the sixth of six current projects
- **THEN** its form shows that project ticked among the open ones and "More projects (1)"

#### Scenario: Past project
- **WHEN** a gathering lies in a past project
- **THEN** its form lists that project ticked, and the form of another gathering does not list it

#### Scenario: New gathering from a past project
- **WHEN** an organizer chooses "Create gathering" on the page of a past project
- **THEN** the field lists that project ticked

#### Scenario: Cancelled gathering
- **WHEN** an organizer opens the form of a cancelled gathering that lies in the project Weihnachtsoratorium
- **THEN** the field lists only Weihnachtsoratorium, ticked, without the sentence about invited members

#### Scenario: Cancelled meanwhile
- **WHEN** an organizer ticks a project and saves a gathering that another organizer cancelled meanwhile
- **THEN** the field shows "This gathering was cancelled in the meantime. A cancelled gathering cannot join a project.", the new tick is removed and the focus moves to the text

#### Scenario: Gathering with invited members
- **WHEN** an organizer opens the form of a gathering with invited members that lies in the project Weihnachtsoratorium
- **THEN** the field lists only Weihnachtsoratorium, ticked, followed by "Only a gathering without invited members can join a project."

#### Scenario: Invited meanwhile
- **WHEN** an organizer ticks a project and the server answers `invited` because members were invited after the form opened
- **THEN** the field shows "Members were invited to this gathering in the meantime. Only a gathering without invited members can join a project." with the focus, the new tick is removed and the title keeps its value

#### Scenario: Deleted project
- **WHEN** an organizer saves with the project Passion ticked and the server answers that Passion no longer exists
- **THEN** the field shows "The project Passion no longer exists. Its tick is removed. Save again." with the focus and Passion is no longer ticked

#### Scenario: Deleted project of a gathering with invited members
- **WHEN** an organizer saves a gathering with invited members that lies in the project Weihnachtsoratorium and the server answers that Weihnachtsoratorium no longer exists
- **THEN** the field shows "The project Weihnachtsoratorium no longer exists. Its tick is removed. Save again." and keeps "Only a gathering without invited members can join a project."

#### Scenario: Deleted project of origin
- **WHEN** an organizer opens the form from the page of the project Sommer, the server answers on "Save" that Sommer no longer exists and the organizer saves again
- **THEN** Adunata opens the page of the new gathering

#### Scenario: Save and add another keeps the ticks
- **WHEN** an organizer ticks Weihnachtsoratorium and chooses "Save & add another"
- **THEN** the form stays open with Weihnachtsoratorium still ticked
