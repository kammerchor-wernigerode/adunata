## ADDED Requirements

### Requirement: Log entry for each action on sign-in, sessions and roles
For each request for a sign-in link, each sign-in, each sign-out and each action of an organizer that lists, grants or revokes the organizer role, Adunata SHALL write one log entry that names the action and the status of its answer. The entry SHALL contain no personal data and no secret. The check of a session that goes with another action SHALL write no entry of its own.

#### Scenario: Sign-in that succeeds
- **WHEN** an organizer signs in with a valid link
- **THEN** the log holds one entry with the name of the action and the status 201, and the entry holds neither the mail address nor the secret of the link

#### Scenario: Check of a session inside an action
- **WHEN** a signed-in organizer grants the role to a member
- **THEN** the log holds one entry for the grant and none for the check of the session

#### Scenario: Request without a session
- **WHEN** a request for the current session arrives without a session
- **THEN** the log holds one entry with the name of the action and the status 401

#### Scenario: Request beyond the limit per network address
- **WHEN** a network address requests one sign-in link more than the limit allows
- **THEN** the log holds one entry with the name of the action and the status 202, and the entry holds neither the mail address nor the network address

### Requirement: Identifier for a technical error on sign-in, sessions and roles
When a sign-in, a sign-out, the check of a session or an action on the organizer role fails for a technical reason, Adunata SHALL store nothing of the action, SHALL answer with status 500 and a body that holds only a unique identifier, and SHALL write one log entry with that identifier. The entry SHALL hold neither the message of the database nor personal data.

#### Scenario: Database fails while a role is revoked
- **WHEN** an organizer revokes the role of a member and the database fails in the middle of the action
- **THEN** the member keeps the role, the answer has status 500 and holds only an identifier, and the log holds one entry with the same identifier

#### Scenario: Database fails while a session is checked
- **WHEN** a signed-in organizer sends a request and the database fails while Adunata checks the session
- **THEN** the answer has status 500 and holds only an identifier, and the log holds one entry with the same identifier

### Requirement: Technical error in a request for a sign-in link
When a request for a sign-in link fails for a technical reason, Adunata SHALL store nothing of the request, SHALL answer as for every other request for a sign-in link and SHALL write one log entry with a unique identifier and the name of the action. The answer SHALL NOT show whether the address belongs to an organizer.

#### Scenario: Database fails while the link is stored
- **WHEN** an active organizer requests a sign-in link and the database refuses to store it
- **THEN** no link and no mail are stored, the answer equals the answer for an unknown address, and the log holds one entry with an identifier and without the mail address
