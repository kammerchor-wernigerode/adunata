## MODIFIED Requirements

### Requirement: Organizer role
Only organizers SHALL be able to use organizer functions. An organizer SHALL be able to grant the organizer role to an active member and to revoke it. Adunata SHALL keep at least one active organizer. Adunata SHALL refuse the role for an inactive member. A member who is deactivated SHALL lose the role.

#### Scenario: Request without a session
- **WHEN** a request for an organizer function arrives without a valid session
- **THEN** Adunata rejects it and the client shows the sign-in page

#### Scenario: Request from another origin
- **WHEN** a page on another origin makes the browser of a signed-in organizer send a request that changes data
- **THEN** Adunata rejects the request and changes nothing

#### Scenario: Deactivate or delete the last organizer
- **WHEN** an organizer tries to deactivate or delete the only active organizer
- **THEN** Adunata refuses and explains why

#### Scenario: Revoke the last organizer
- **WHEN** an organizer tries to revoke the role of the only active organizer
- **THEN** Adunata refuses and explains why

#### Scenario: Grant to an inactive member
- **WHEN** an organizer tries to grant the role to an inactive member
- **THEN** Adunata refuses, the member holds no role and the form shows "Only active members can be organizers.", in German "Nur aktive Mitglieder können Organisatoren sein.", at the checkbox of the role

#### Scenario: Deactivated organizer loses the role
- **WHEN** an organizer deactivates another organizer while a second active organizer remains
- **THEN** the member is inactive and no longer holds the role

#### Scenario: Role granted twice
- **WHEN** an organizer grants the role to a member who already holds it
- **THEN** Adunata answers as for a first grant and the member holds the role once

### Requirement: Session and sign-out
A session SHALL end when the organizer signs out, 14 days after sign-in or when the organizer loses the role or is deactivated. A session that ended SHALL stay ended when the organizer gets the role again.

#### Scenario: Sign out
- **WHEN** an organizer signs out
- **THEN** Adunata ends the session and further requests with it are rejected

#### Scenario: Session expires
- **WHEN** an organizer sends a request 14 days and one minute after signing in
- **THEN** Adunata rejects it and the client shows the sign-in page

#### Scenario: Role revoked
- **WHEN** an organizer revokes the role of another organizer who has an active session
- **THEN** the next request in that session is rejected

#### Scenario: Role returns after a revocation
- **WHEN** an organizer revokes the role of another organizer who has an active session and an unused sign-in link, and grants the role again one day later
- **THEN** a request in the old session is rejected, the old link starts no session and a new sign-in link works

## ADDED Requirements

### Requirement: Role saved after the member
The form of a member SHALL save the fields of the member first and the organizer role after them, and the role only when its checkbox changed. When Adunata refuses the role, the saved fields SHALL stay and the form SHALL stay open, SHALL show the reason at the checkbox of the role as its description and SHALL move the keyboard focus to it. The form SHALL send nothing when the checkbox of the role is on while the checkbox "Active", in German "Aktiv", is off.

#### Scenario: Name and role in one save
- **WHEN** an organizer changes the last name of an active member, turns the checkbox of the role on and saves
- **THEN** the member has the new last name and holds the role, and the member list opens as after every save

#### Scenario: Only the name changes
- **WHEN** an organizer changes the last name of a member, leaves the checkbox of the role as it is and saves
- **THEN** the client sends no request for the role

#### Scenario: Last organizer gives up the role
- **WHEN** the only active organizer changes the own first name, turns the checkbox of the role off and saves
- **THEN** the first name is saved, the organizer keeps the role, the form stays open, the checkbox of the role has keyboard focus and a screen reader reads "The instance needs at least one active organizer.", in German "Die Instanz braucht mindestens einen aktiven Organisator.", as its description

#### Scenario: Role for an inactive member in the form
- **WHEN** an organizer turns the checkbox "Active", in German "Aktiv", off, leaves the checkbox of the role on and saves
- **THEN** the client sends no request, the checkbox of the role has keyboard focus and the form shows "Only active members can be organizers.", in German "Nur aktive Mitglieder können Organisatoren sein.", at it

#### Scenario: Request for the role fails
- **WHEN** an organizer saves a member with a changed role and the server answers the request for the role with status 500
- **THEN** the fields of the member are saved, the form stays open and shows "Something went wrong. Try again.", in German "Etwas ist schiefgegangen. Versuch es noch einmal.", where it shows that text for a save that failed

### Requirement: Roles in the member list
The member list SHALL read who holds the organizer role apart from the members and SHALL show the label of the role for each member who holds it. When the roles cannot be read, the member list and the form of a member SHALL show the error that they show when the members cannot be read.

#### Scenario: Label of an organizer
- **WHEN** an organizer opens the member list and Ada Lovelace holds the role
- **THEN** the row of Ada Lovelace shows the label "Organizer", in German "Organisator", and no other row does

#### Scenario: Roles cannot be read
- **WHEN** an organizer opens the member list and the server answers the request for the roles with status 500
- **THEN** the member list shows the error of a list that could not be loaded and no row

#### Scenario: Form without the roles
- **WHEN** an organizer opens the form of a member and the server answers the request for the roles with status 500
- **THEN** the page shows the error of a member that could not be loaded and no form, so no checkbox shows a role that was not read
