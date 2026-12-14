## MODIFIED Requirements

### Requirement: Not notified invitations
An invitation SHALL record whether its member was notified of its gathering, by a mail about it, by a mail of a project that named it or by an answer through a link to a project. An invitation that the line-up creates SHALL be "not notified yet", in German "noch nicht benachrichtigt", without a mail and without a personal link, unless a mail of a project to its member named its gathering and the gathering is neither cancelled nor ended. It SHALL be pending and SHALL not count as revoked.

#### Scenario: Line-up creates an invitation without a link
- **WHEN** a member to whom no mail of the project went joins the line-up of a project with an upcoming gathering
- **THEN** the invitation of the member at that gathering is pending and not notified, has no personal link and no mail is queued for it

#### Scenario: No secret opens a not notified invitation
- **WHEN** someone opens a personal link with any secret while the only invitation of a gathering is not notified
- **THEN** Adunata shows the page of an invalid link and reveals no gathering or member

#### Scenario: Revoking leaves it not notified
- **WHEN** an organizer sends a revocation for an invitation that is not notified
- **THEN** the invitation stays not notified and no mail is queued

#### Scenario: Response by an organizer
- **WHEN** an organizer saves a response for a member whose invitation is not notified
- **THEN** Adunata stores the response and the invitation stays not notified

### Requirement: Notified invitations
An invitation that the action to invite or a resend creates SHALL be notified from the start. An invitation SHALL count as notified once its mail is queued, also when that mail fails later. A resend SHALL make an invitation that is not notified notified. A mail of a project that names the gathering of an invitation and goes to its member SHALL make the invitation notified when the mail is queued. It SHALL also make an invitation notified that a line-up creates later at that gathering while the gathering is neither cancelled nor ended. An answer of its member through a link to a project SHALL make an invitation notified. An invitation that turns notified by a mail of a project or by such an answer SHALL get a personal link of its own when it was not notified before and has none, without a mail. A link that an organizer revoked SHALL stay revoked. Every invitation that existed before the line-up came SHALL count as notified.

#### Scenario: Invitation through the action to invite
- **WHEN** an organizer invites an active member to an open gathering in no project
- **THEN** the invitation is notified

#### Scenario: Failed mail stays notified
- **WHEN** the invitation mail of a notified invitation fails for good
- **THEN** the invitation stays notified and its row reads "mail failed", not "not notified yet"

#### Scenario: Resend notifies
- **WHEN** an organizer resends an invitation that is not notified
- **THEN** Adunata queues the invitation mail with a new personal link and the invitation is notified

#### Scenario: Mail of a project notifies
- **WHEN** a mail of a project named an upcoming gathering to a member who then joins the line-up of the project
- **THEN** the invitation of the member at that gathering is notified, its personal link is active and the overview of the gathering shows neither "not notified yet" nor "link revoked" for it

#### Scenario: Answer through a link to a project notifies
- **WHEN** a member of the line-up whose invitation is not notified answers its gathering through the link to the project
- **THEN** the invitation is notified, its personal link is active and no mail is queued

#### Scenario: Answer through a link to a project after a revocation
- **WHEN** an organizer revoked the link of a notified invitation and its member answers the gathering through the link to the project
- **THEN** Adunata stores the answer and the invitation stays notified with its link revoked

#### Scenario: Invitations before the update
- **WHEN** an instance is updated to the version with line-ups with invitations of earlier versions
- **THEN** every one of them is notified
