## MODIFIED Requirements

### Requirement: Field of the projects
The form of a gathering SHALL show the field "Projects", in German "Projekte", as its first `fieldset` before "Title", as a list of checkboxes with a `legend` and without a hint. It SHALL list the current projects in the order of current projects and a past project only when the gathering already lies in it or the form was opened from the page of that project. The first four projects and every ticked project SHALL stand open. The others SHALL stand behind the trigger "More projects (8)", in German "Weitere Projekte (8)", with `aria-expanded`. Without any project in the instance the field SHALL be left out. A new gathering SHALL start without a tick, and from the page of a project with that project ticked. "Save & add another" SHALL keep the ticks. "Save" SHALL open the page of the project when the form was opened from there and the stored gathering lies in that project, as "Create a gathering from a project" of `projects` describes, otherwise the page of the gathering. The form of a gathering with an invited member SHALL list only the projects it lies in, ticked, followed by "Only a gathering without invited members can join a project.", in German "In ein Projekt kommt nur ein Treffen ohne Eingeladene.". The form of a cancelled gathering SHALL list only the projects it lies in, ticked, without that sentence. When the server refuses a join with `invited`, the field SHALL show "Members were invited to this gathering in the meantime. Only a gathering without invited members can join a project.", in German "Inzwischen sind Mitglieder zu diesem Treffen eingeladen. In ein Projekt kommt nur ein Treffen ohne Eingeladene.", and SHALL remove the new ticks. When the server refuses a join with `cancelled`, the field SHALL show "This gathering was cancelled in the meantime. A cancelled gathering cannot join a project.", in German "Dieses Treffen wurde inzwischen abgesagt. Ein abgesagtes Treffen kommt in kein Projekt.", and SHALL remove the new ticks. When the server refuses a deleted project, the field SHALL show "The project Passion no longer exists. Its tick is removed. Save again.", in German "Das Projekt Passion gibt es nicht mehr. Sein Häkchen ist entfernt. Speichere noch einmal.", and SHALL remove its tick. A refusal with `deleted` SHALL keep the sentence about invited members, and a refusal with `invited` or `cancelled` SHALL hide it. When the server refuses the project the form was opened from as deleted, "Save" SHALL open the page of the gathering. After each refusal the focus SHALL move to the text and every other value SHALL stay. Below the field SHALL stand the preview that "Preview of joining below the field "Projects"" and "Preview of leaving below the field "Projects"" of `projects` describe.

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

#### Scenario: Preview below the field
- **WHEN** an organizer removes the tick of Weihnachtsoratorium in the form of a gathering with 25 invitations
- **THEN** the field shows the preview "All 25 stay at this gathering." below its check boxes
