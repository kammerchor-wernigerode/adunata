## MODIFIED Requirements

### Requirement: Joining and leaving projects
Only a gathering that is neither cancelled nor ended and to which no member is invited SHALL join a project. Adunata SHALL refuse every other join: a cancelled gathering with the code `cancelled`, a gathering with an invited member with the code `invited`, both at the field `projectIds`, and an ended gathering as every change of it with the code `ended`. A gathering that joins a project SHALL draw its members from the line-up of the project, as "Gathering draws from the line-up" of `projects` describes. A gathering SHALL leave a project at any time its form is open, and everyone invited to it SHALL stay invited. A gathering in a project SHALL receive no invitation through the action to invite. A project that no longer exists SHALL be refused with the code `deleted` at the field `projectIds` and its id as `conflict`. Joining or leaving a project SHALL send no mail.

#### Scenario: Join without invitations
- **WHEN** an organizer ticks the project Weihnachtsoratorium for a gathering without invited members and saves, and no mail of a project named the gathering to a member of its line-up
- **THEN** the gathering lies in Weihnachtsoratorium and every active member of its line-up stands at it, not notified yet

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
