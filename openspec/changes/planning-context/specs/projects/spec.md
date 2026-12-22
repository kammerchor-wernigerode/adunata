# Spec Delta

## MODIFIED Requirements

### Requirement: Deleting a project
Deleting a project SHALL delete its line-up, its asked members with their stored declines, every link to it and every mail of the project, and keep every invitation. It SHALL delete all of them and the project in one action or nothing at all. When the period ends Adunata SHALL delete the project and open the gathering list with its notice. A failed deletion SHALL show the text of `error-unexpected` in a region with `role="alert"` of its own, and the project SHALL stay.

#### Scenario: Delete
- **WHEN** an organizer presses "Delete project" in the form of the project Weihnachtsoratorium and waits ten seconds
- **THEN** the project is deleted and the gathering list opens with "Weihnachtsoratorium was deleted."

#### Scenario: Deleting keeps the invitations
- **WHEN** an organizer deletes a project whose line-up stands at a gathering
- **THEN** the line-up is gone, every invitation of the gathering stays and the outbox of mails holds no new mail

#### Scenario: Deleting removes asked members and links
- **WHEN** an organizer deletes a project with an asked member who declined one of its gatherings
- **THEN** the asked member, the stored decline and the link to the project are gone and the outbox of mails holds no new mail

#### Scenario: Deleting removes the mails of the project
- **WHEN** an organizer deletes a project with a sent mail and a waiting mail of the project
- **THEN** both mails are gone and the gatherings of the project stay

#### Scenario: Deletion fails
- **WHEN** the server answers the deletion with status 500
- **THEN** the section shows the text of `error-unexpected` in its own alert region and the form stays open

#### Scenario: Database fails in the middle of a deletion
- **WHEN** an organizer deletes a project and the database fails after the line-up is removed
- **THEN** Adunata answers with status 500, and the project, its line-up, its asked members, its links and its mails are all still there

## ADDED Requirements

### Requirement: Size of the line-up in the lists of projects
Each project in `GET /api/projects` and in the projects of `GET /api/gatherings` SHALL carry `activeLineUpCount`, the number of active members in its line-up, next to the data of the project. The answers of `GET /api/projects/{id}`, of creating and of changing a project SHALL carry the data of the project without it.

#### Scenario: Project with a line-up in the list
- **WHEN** an organizer reads `GET /api/projects` while a project has two active members and one inactive member in its line-up
- **THEN** the entry of the project carries its name, its span and `activeLineUpCount` 2

#### Scenario: Single project
- **WHEN** an organizer reads the same project with `GET /api/projects/{id}`
- **THEN** the response holds no `activeLineUpCount`

#### Scenario: Preselection by a project
- **WHEN** an organizer opens the selection of members for a gathering while one project has a line-up and another has none
- **THEN** the preselection offers only the project with a line-up, with the number of its active members
