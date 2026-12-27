# Spec Delta

## MODIFIED Requirements

### Requirement: Outbox after deleting a gathering
When an organizer deletes a gathering, Adunata SHALL delete every mail about its invitations in the outbox except a cancellation mail that still waits, which SHALL stay and go out. This SHALL also hold for a cancellation that an organizer resent.

#### Scenario: Waiting mail of the invitations goes
- **WHEN** an invitation mail or a reminder of the gathering still waits in the outbox and an organizer deletes the gathering, whether it is open or was cancelled after the mail was queued
- **THEN** that mail is no longer in the outbox

#### Scenario: Waiting cancellation mail of a cancelled gathering stays
- **WHEN** an organizer cancels a gathering, deletes it before the cancellation mail is sent, and the cancellation mail to a notified member and the one to an asked member still wait
- **THEN** both cancellation mails stay in the outbox without a reference, the delivery sends both, and the deletion queues no other mail

#### Scenario: Waiting resent cancellation stays
- **WHEN** the cancellation mail to a notified member failed for good, an organizer resends it and deletes the cancelled gathering while the resent mail still waits
- **THEN** the resent mail stays in the outbox without a reference, the delivery sends it, the failed mail is gone and the deletion queues no other mail

#### Scenario: Resend requested while the cancellation runs
- **WHEN** an organizer requests the resend before a cancellation of the gathering ends, Adunata accepts it after the cancellation and an organizer deletes the gathering while the resent mail still waits
- **THEN** the resent mail stays in the outbox without a reference and the delivery sends it
