# Spec Delta

## ADDED Requirements

### Requirement: Grant only by a current organizer
A grant of the organizer role SHALL take effect only if the acting organizer still holds the role when the grant takes effect. A grant that arrives while the acting organizer is losing the role SHALL wait for the outcome. If the acting organizer lost the role, Adunata SHALL store no role and SHALL answer with status 401, whatever the state of the member who was to get the role.

#### Scenario: Own role during a revocation
- **WHEN** the revocation of an organizer's role waits for a sign-in mail of that organizer in delivery, the organizer sends a grant of the role to themselves and the delivery then ends
- **THEN** the revocation succeeds, the grant is answered with status 401 and the member does not hold the role

#### Scenario: Role for another member during a revocation
- **WHEN** an organizer sends a grant of the role to another active member while a revocation of the organizer's own role has not finished, and the revocation then succeeds
- **THEN** the grant is answered with status 401 and neither of the two holds the role

#### Scenario: Acting organizer deactivated
- **WHEN** an organizer sends a grant of the role, once to themselves and once to another active member, while a deactivation of the organizer has not finished, and the deactivation then succeeds
- **THEN** each grant is answered with status 401 and stores no role

#### Scenario: Acting organizer deleted
- **WHEN** an organizer sends a grant of the role, once to themselves and once to another active member, while the deletion of the organizer has not finished, and the deletion then succeeds
- **THEN** each grant is answered with status 401 and stores no role

#### Scenario: Revocation that fails
- **WHEN** an organizer sends a grant of the role to an active member while a revocation of the organizer's own role has not finished, and the revocation fails and is rolled back
- **THEN** the grant succeeds and both hold the role

#### Scenario: Grant by an organizer who keeps the role
- **WHEN** an organizer sends a grant of the role to an active member while the revocation of another organizer's role has not finished, and the revocation then succeeds
- **THEN** the grant succeeds, the member holds the role and the other organizer does not
