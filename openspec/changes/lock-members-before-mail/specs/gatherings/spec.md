# gatherings Specification Delta

## MODIFIED Requirements

### Requirement: Deletion waits for the lock of the gathering
The deletion SHALL lock the gathering before it deletes anything. It SHALL decide what it deletes and whom it mails from what it reads under that lock. It SHALL queue its mails and delete in one transaction, so it cannot interleave with a cancellation, an invitation, a change or a save of a line-up. A writer that waited for the lock of a gathering deleted meanwhile SHALL answer as for an unknown gathering.

#### Scenario: Deletion waits for a writer
- **WHEN** a transaction holds the lock of a gathering and an organizer deletes the gathering
- **THEN** the deletion answers only after that transaction ends

#### Scenario: Change after a deletion
- **WHEN** a change of a gathering waits for the lock that a deletion of the same gathering holds
- **THEN** the change answers 404 once the deletion commits
