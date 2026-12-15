## MODIFIED Requirements

### Requirement: Joining and leaving projects
Only a gathering that is neither cancelled nor ended SHALL join a project. Adunata SHALL refuse every other join: a cancelled gathering with the code `cancelled` at the field `projectIds`, and an ended gathering as every change of it with the code `ended`. A gathering at which no member stands that joins a project SHALL draw its members from the line-up of the project, as "Gathering draws from the line-up" of `projects` describes. A gathering at which members stand SHALL join a project only as "Joining a gathering with invited members" of `projects` describes, and Adunata SHALL refuse such a join with the code `changed` at `projectIds` while the save does not confirm the outcome of the join as it stands at the save, as "Confirming the join" of `projects` describes. A gathering SHALL leave a project at any time its form is open, and everyone invited to it SHALL stay invited. A gathering in a project SHALL receive no invitation through the action to invite. A project that no longer exists SHALL be refused with the code `deleted` at the field `projectIds` and its id as `conflict`. Joining or leaving a project SHALL send no mail.

#### Scenario: Join without invitations
- **WHEN** an organizer ticks the project Weihnachtsoratorium for a gathering without invited members and saves, and no mail of a project named the gathering to a member of its line-up
- **THEN** the gathering lies in Weihnachtsoratorium and every active member of its line-up stands at it, not notified yet

#### Scenario: Join with invitations without confirmation
- **WHEN** a request saves a gathering with an invited member and a project it does not lie in yet and confirms no outcome
- **THEN** Adunata answers with status 422 and the code `changed` at `projectIds` and keeps the gathering, its invitations and the line-up as they were

#### Scenario: Join of a cancelled gathering
- **WHEN** an organizer saves a cancelled gathering with a project it does not lie in yet
- **THEN** Adunata refuses the change with the code `cancelled` at `projectIds`

#### Scenario: Join of a cancelled gathering with invitations
- **WHEN** a request saves a cancelled gathering with invited members with a project it does not lie in yet
- **THEN** Adunata refuses the change with the code `cancelled` at `projectIds` and changes no invitation

#### Scenario: Join of an ended gathering
- **WHEN** an organizer saves an ended gathering with a project it does not lie in yet
- **THEN** Adunata refuses the change with the code `ended`

#### Scenario: Join of an ended gathering with invitations
- **WHEN** a request saves an ended gathering with invited members with a project it does not lie in yet
- **THEN** Adunata refuses the change with the code `ended` and changes no invitation

#### Scenario: Leave with invitations
- **WHEN** an organizer removes the tick of a project from a gathering with invited members and saves
- **THEN** the gathering lies no longer in the project, every invitation stays and the outbox of mails holds no new mail

#### Scenario: Project deleted meanwhile
- **WHEN** an organizer saves a gathering with a ticked project that was deleted meanwhile
- **THEN** Adunata refuses it with the code `deleted` at `projectIds` with the id of that project as `conflict` and stores nothing

### Requirement: Field of the projects
The form of a gathering SHALL show the field "Projects", in German "Projekte", as its first `fieldset` before "Title", as a list of checkboxes with a `legend` and without a hint. It SHALL list the current projects in the order of current projects and a past project only when the gathering already lies in it or the form was opened from the page of that project. The first four projects and every ticked project SHALL stand open. The others SHALL stand behind the trigger "More projects (8)", in German "Weitere Projekte (8)", with `aria-expanded`. Without any project in the instance the field SHALL be left out. A new gathering SHALL start without a tick, and from the page of a project with that project ticked. "Save & add another" SHALL keep the ticks. "Save" SHALL open the page of the project when the form was opened from there and the stored gathering lies in that project, as "Create a gathering from a project" of `projects` describes, otherwise the page of the gathering. The form of a gathering with an invited member SHALL list the projects as the form of a gathering without invited members does, and SHALL show no sentence about invited members. When a tick joins a project for a gathering with an invited member, "Save" SHALL open the step "Check the change" that "Step "Check the change"" of `projects` describes instead of saving. When the server refuses a save of the form with `changed`, because members were invited after the form opened, the form SHALL open that step with the outcome as it stands now and the text of a refusal with `changed` that "Failed save from the step" of `projects` gives. The form of a cancelled gathering SHALL list only the projects it lies in, ticked. When the server refuses a join with `cancelled`, the field SHALL show "This gathering was cancelled in the meantime. A cancelled gathering cannot join a project.", in German "Dieses Treffen wurde inzwischen abgesagt. Ein abgesagtes Treffen kommt in kein Projekt.", and SHALL remove the new ticks. When the server refuses a deleted project, the field SHALL show "The project Passion no longer exists. Its tick is removed. Save again.", in German "Das Projekt Passion gibt es nicht mehr. Sein Häkchen ist entfernt. Speichere noch einmal.", and SHALL remove its tick. When the server refuses the project the form was opened from as deleted, "Save" SHALL open the page of the gathering. After each refusal the focus SHALL move to the text and every other value SHALL stay. Below the field SHALL stand the preview that "Preview of joining below the field "Projects"" and "Preview of leaving below the field "Projects"" of `projects` describe.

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
- **THEN** the field lists only Weihnachtsoratorium, ticked

#### Scenario: Cancelled meanwhile
- **WHEN** an organizer ticks a project and saves a gathering that another organizer cancelled meanwhile
- **THEN** the field shows "This gathering was cancelled in the meantime. A cancelled gathering cannot join a project.", the new tick is removed and the focus moves to the text

#### Scenario: Gathering with invited members
- **WHEN** an organizer opens the form of a gathering with invited members that lies in the project Weihnachtsoratorium while the instance has the current projects Weihnachtsoratorium, Passion and Sommer
- **THEN** the field lists Weihnachtsoratorium ticked and Passion and Sommer unticked, and the form does not contain "Only a gathering without invited members can join a project."

#### Scenario: Tick a project for a gathering with invited members
- **WHEN** an organizer ticks Passion in the form of a gathering with 27 invited members
- **THEN** the field shows no preview below its check boxes

#### Scenario: Save opens the step
- **WHEN** an organizer ticks Passion in the form of a gathering with 27 invited members and chooses "Save"
- **THEN** the step "Check the change" opens and the gathering does not lie in Passion yet

#### Scenario: Invited meanwhile
- **WHEN** an organizer opens the form of the gathering "Konzert" without invited members, another organizer invites 3 members to it, and the first organizer ticks Passion and chooses "Save"
- **THEN** the step "Check the change" opens with the outcome for the 3 invited members, its region with `role="alert"` shows "Something changed at Konzert in the meantime. Check the change again." and "Konzert" does not lie in Passion yet

#### Scenario: Deleted project
- **WHEN** an organizer saves with the project Passion ticked and the server answers that Passion no longer exists
- **THEN** the field shows "The project Passion no longer exists. Its tick is removed. Save again." with the focus and Passion is no longer ticked

#### Scenario: Deleted project of origin
- **WHEN** an organizer opens the form from the page of the project Sommer, the server answers on "Save" that Sommer no longer exists and the organizer saves again
- **THEN** Adunata opens the page of the new gathering

#### Scenario: Save and add another keeps the ticks
- **WHEN** an organizer ticks Weihnachtsoratorium and chooses "Save & add another"
- **THEN** the form stays open with Weihnachtsoratorium still ticked

#### Scenario: Preview below the field
- **WHEN** an organizer removes the tick of Weihnachtsoratorium in the form of a gathering with 25 invitations
- **THEN** the field shows the preview "All 25 stay at this gathering." below its check boxes
