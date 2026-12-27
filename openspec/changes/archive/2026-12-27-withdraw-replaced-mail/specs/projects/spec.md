# Spec Delta

## MODIFIED Requirements

### Requirement: "Invite again" for one member
"Invite again" on the page of an asked member SHALL send the mail "Invite again" to this member at once, with a new link that replaces the old one in the transaction of the mail. The page SHALL then show the state of the new link and mail and the notice "{name} invited again.", in German "{name} erneut eingeladen.", as an `Alert` of the kind success that takes the focus.

#### Scenario: Invite one member again
- **WHEN** an organizer presses "Invite again" on the page of the asked member Mia Zander
- **THEN** the outbox holds one mail "Invite again" to Mia, her old link opens the page of an invalid link, her new link opens the project and the page shows "Mia Zander invited again." with the focus

## ADDED Requirements

### Requirement: Waiting mail before "Invite again" for one member
When an organizer presses "Invite again" on the page of an asked member, a mail of the project to this member that still waits in the outbox SHALL be withdrawn in the transaction that queues the new mail and SHALL not go out.

#### Scenario: Earlier mail still waits
- **WHEN** the first mail of the project to Mia and one to Ben still wait in the outbox and an organizer presses "Invite again" on the page of Mia
- **THEN** the outbox no longer holds the first mail to Mia, holds the mail "Invite again" to her and still holds the mail to Ben
