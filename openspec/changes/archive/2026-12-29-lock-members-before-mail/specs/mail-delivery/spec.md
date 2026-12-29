# mail-delivery Specification Delta

## MODIFIED Requirements

### Requirement: Waiting mail follows the member
While a mail to a member waits in the outbox, Adunata SHALL send it to the address and with the name that the member has at the time of the delivery. This SHALL also hold for a mail about a gathering or a project that an action queues while the address or the name changes. A mail that the mail server accepted or that Adunata marked as failed SHALL stay as it is. When a delivery has started before the change is saved, that attempt MAY still use the old address and name.

#### Scenario: Address changed while the mail server is down
- **WHEN** an invitation mail to a member waits because the mail server is unreachable, an organizer changes the mail address of the member and the mail server comes back
- **THEN** Adunata delivers the mail to the new address and no mail to the old one

#### Scenario: Name changed while a mail waits
- **WHEN** a mail to a member waits and an organizer changes the last name of the member
- **THEN** the delivered mail names the recipient with the new name

#### Scenario: Other members
- **WHEN** an organizer changes the mail address of a member while mails to that member and to another member wait
- **THEN** the mail to the other member still goes to the address of the other member

#### Scenario: Change that fails
- **WHEN** a change of the mail address of a member fails and is rolled back while a mail to the member waits
- **THEN** the mail still goes to the old address

#### Scenario: Mail queued while the address changes
- **WHEN** an organizer invites Clara, who has no earlier mail, to a gathering, and another organizer saves a new address for Clara before the invitation is stored
- **THEN** both actions succeed, and the outbox holds the invitation mail to Clara with the new address

#### Scenario: Address changes while a first mail of a project is queued
- **WHEN** an organizer asks Mia, who has no earlier mail, to join a project, and another organizer saves a new address for Mia before the mail is stored
- **THEN** both actions succeed, and the outbox holds the mail of the project to Mia with the new address

#### Scenario: Mail queued while a change of the address is being saved
- **WHEN** a new address of Clara is being saved and an organizer invites her to a gathering before the save ends
- **THEN** the invitation waits for the save, and the outbox holds the invitation mail with the new address

#### Scenario: Two actions during one change
- **WHEN** a new address for Clara waits for an action that queues a mail to her, and a second action queues another mail to her before the save ends
- **THEN** the outbox holds both mails with the new address once all three have ended

#### Scenario: Address changes during a cancellation
- **WHEN** an organizer cancels a gathering to which Clara was invited by mail, and another organizer saves a new address for Clara before the cancellation is stored
- **THEN** both actions succeed, and the outbox holds the cancellation mail to Clara with the new address

### Requirement: Change of a recipient during a withdrawal
A change of the name or address of a recipient that is saved while an action that withdraws mail waits for a delivery SHALL wait for that action and SHALL then reach the newer mail. This does not cover a change that still waits when the delivery of the newer mail starts.

#### Scenario: Address changes while the action waits
- **WHEN** a reminder to Anna and Ben waits for a delivery to Anna and an organizer saves a new address for Ben meanwhile
- **THEN** the reminder to Ben goes to the new address

#### Scenario: Change of the address waits for the action
- **WHEN** a reminder to Anna and Ben has withdrawn the waiting mail to Anna and still waits for a delivery to Ben, and an organizer saves a new address for Anna, and no delivery of the reminder to Anna starts before the save ends
- **THEN** the save ends after the reminder is stored, and the reminder to Anna goes to the new address
