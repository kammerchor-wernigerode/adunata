# Spec Delta

## ADDED Requirements

### Requirement: Invitation to a project names its members
`POST /api/projects/{id}/invitations` SHALL name at least one member in `memberIds`. Adunata SHALL refuse a request without `memberIds` or with an empty list with status 422 and the code `required` on the field `memberIds`, whichever project it addresses, and SHALL ask nobody and queue no mail. A request without a valid organizer session SHALL still get status 401.

#### Scenario: Request without members
- **WHEN** an organizer sends `POST /api/projects/{id}/invitations` with the body `{}` while Ben is asked and Mia is active and neither asked nor in the line-up
- **THEN** Adunata answers with status 422 and `{"errors":[{"field":"memberIds","code":"required"}]}`, Mia is not asked, the link of Ben keeps working and the outbox of mails holds no new mail

#### Scenario: Request with an empty list
- **WHEN** an organizer sends `POST /api/projects/{id}/invitations` with the body `{"memberIds":[]}` while Mia is active and neither asked nor in the line-up
- **THEN** Adunata answers with status 422 and `{"errors":[{"field":"memberIds","code":"required"}]}`, Mia is not asked and the outbox of mails holds no new mail

## REMOVED Requirements

### Requirement: Invitation of every active member without a choice
**Reason**: Inviting is a deliberate action on chosen members. One faulty call without members must not mail the whole ensemble.
**Migration**: Name every member to invite in `memberIds`. The invite page already does so, also for the preselection "All active members".
