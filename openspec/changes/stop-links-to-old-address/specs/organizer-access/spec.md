# organizer-access Delta

## ADDED Requirements

### Requirement: Sign-in link after a change of the mail address
A change of the mail address of an organizer SHALL stop every unused sign-in link of the organizer, also one whose mail still waits. Adunata SHALL send no new sign-in link, because the organizer requests one on the sign-in page.

#### Scenario: Unused link
- **WHEN** an organizer requested a sign-in link, another organizer changes the address of the first and somebody opens the link and presses the button to sign in
- **THEN** Adunata starts no session and shows "This link no longer works", in German "Dieser Link gilt nicht mehr"

#### Scenario: New link requested
- **WHEN** the address of an organizer changed with the choice "Save and send new links"
- **THEN** the outbox holds no new sign-in mail, and a sign-in link that the organizer then requests for the new address works

### Requirement: Sessions after a change of the mail address
A change of the mail address of an organizer SHALL keep the sessions of the organizer, because a session belongs to the person and not to the address.

#### Scenario: Running session
- **WHEN** an organizer with a session gets a new mail address
- **THEN** the next request in that session is accepted
