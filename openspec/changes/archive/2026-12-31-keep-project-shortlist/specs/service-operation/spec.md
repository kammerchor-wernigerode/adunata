# Spec Delta

## MODIFIED Requirements

### Requirement: Rows counted by the deletion of expired data
Each number in the entry `expired data deleted` SHALL count rows, and every row that the run deleted or cleared SHALL count in exactly one number. This includes rows that go only because the row they belong to goes. A comment that the run clears SHALL count in `comments`, although its response stays. A comment that goes with its response SHALL NOT count on its own.

#### Scenario: Answered invitation expires
- **WHEN** a gathering with one invitation, its commented response and one mail of the invitation ended 366 days ago, the default periods apply and the deletion runs
- **THEN** the entry holds `invitations_and_responses` 2, `mails` 1 and `comments` 0

#### Scenario: Records of an asked member expire with the gathering
- **WHEN** an asked member of a project has a stored decline, a record that a mail named the gathering and an old link, all for a gathering that ended 366 days ago, a later gathering of the project ended 30 days ago, the default periods apply and the deletion runs
- **THEN** the entry holds `invitations_and_responses` 3 and `line_ups_and_links` 0

#### Scenario: Project expires
- **WHEN** the last gathering of a project ended 366 days ago, the project has one member in its line-up, one asked member with a link and a stored decline for that gathering, and one mail, the default periods apply and the deletion runs
- **THEN** the entry holds `line_ups_and_links` 2, `invitations_and_responses` 1 and `mails` 1

#### Scenario: Shortlist expires
- **WHEN** the last gathering of a project ended 366 days ago, the project shortlists two members and holds nothing else, the default periods apply and the deletion runs
- **THEN** the entry holds `line_ups_and_links` 2

#### Scenario: Old link to a gathering outside the project
- **WHEN** a project expires while the link of its one asked member still holds an old link to a gathering that is not in the project and has not ended
- **THEN** the entry counts the link and the old link, so `line_ups_and_links` is 2

#### Scenario: Change that a member has yet to hear expires
- **WHEN** one member has yet to hear a change of a gathering, a mail about that change is due, the gathering ended 366 days ago, the default periods apply and the deletion runs
- **THEN** the entry holds `pending_changes` 2, one for the member and one for the due mail
