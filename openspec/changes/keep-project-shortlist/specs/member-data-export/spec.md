# Spec Delta

## MODIFIED Requirements

### Requirement: Projects in the export
`projects` SHALL hold one entry for each project whose shortlist or line-up holds the member or that has a stored record of a link for the member. Each SHALL hold `project`, `shortlisted`, `inLineUp` and `link`. `link` SHALL be `null` without such a record and otherwise hold `asked`, `linkStored`, `createdAt`, `declines`, `gatheringsNamedInMail` and `gatheringsWithOldLink`. A decline SHALL hold `gathering`, `comment` and `changedAt`.

#### Scenario: Asked member with a decline
- **WHEN** a member who is asked for a project declined one of its gatherings with a comment
- **THEN** the entry holds `"inLineUp": false`, `"asked": true`, `"linkStored": true` and the decline with gathering, comment and time

#### Scenario: Record after "Stop asking"
- **WHEN** an organizer chose "Stop asking" for a member
- **THEN** the file still holds the project with `"inLineUp": false`, and its `link` holds `"asked": false`, `"linkStored": false` and the time of creation

#### Scenario: Record after "Remove from the line-up"
- **WHEN** an organizer removed a member with a link to the project from its line-up
- **THEN** the file still holds the project with `"inLineUp": false` and a `link` with `"linkStored": false`

#### Scenario: Line-up without a link
- **WHEN** a member stands in the line-up of a project and never got a mail of the project
- **THEN** the entry holds `"inLineUp": true` and `"link": null`

#### Scenario: Shortlisted member
- **WHEN** a project shortlists a member who never got a mail of the project
- **THEN** the entry holds the id and the name of the project, `"shortlisted": true`, `"inLineUp": false` and `"link": null`

#### Scenario: Member not on the shortlist
- **WHEN** a member is in the line-up of a project
- **THEN** the entry holds `"shortlisted": false`

#### Scenario: Gatherings behind a link
- **WHEN** a mail of the project named a gathering to the member and the hash of an old link to another gathering is stored
- **THEN** `gatheringsNamedInMail` holds the first gathering and `gatheringsWithOldLink` the second
