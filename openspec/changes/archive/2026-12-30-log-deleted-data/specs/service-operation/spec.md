# Spec Delta

## ADDED Requirements

### Requirement: Log entry of a deletion of expired data
After each run of the deletion of expired data that deleted or cleared at least one row, Adunata SHALL write one log entry with the message `expired data deleted` at the level `info`. The entry SHALL hold the numbers `sessions`, `sign_in_links`, `comments`, `invitations_and_responses`, `pending_changes`, `line_ups_and_links` and `mails`, also those that are zero.

#### Scenario: Sessions and comments expired
- **WHEN** two sessions have ended, a gathering with one commented response ended 31 days ago, the default periods apply and the deletion runs
- **THEN** the log holds one entry `expired data deleted` at the level `info` with `sessions` 2, `comments` 1 and 0 in the five other fields

#### Scenario: Next run finds nothing
- **WHEN** the deletion runs again right after a run that deleted data
- **THEN** the log at the level `info` holds no second entry `expired data deleted`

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

#### Scenario: Old link to a gathering outside the project
- **WHEN** a project expires while the link of its one asked member still holds an old link to a gathering that is not in the project and has not ended
- **THEN** the entry counts the link and the old link, so `line_ups_and_links` is 2

#### Scenario: Change that a member has yet to hear expires
- **WHEN** one member has yet to hear a change of a gathering, a mail about that change is due, the gathering ended 366 days ago, the default periods apply and the deletion runs
- **THEN** the entry holds `pending_changes` 2, one for the member and one for the due mail

### Requirement: Run that deleted nothing
A run of the deletion of expired data that deleted and cleared no row SHALL write the entry `expired data deleted` at the level `debug` with its numbers at zero, and no such entry at the level `info`.

#### Scenario: Nothing has expired
- **WHEN** no stored data has expired and the deletion runs
- **THEN** a log at the level `info` holds no entry of the run, and a log at the level `debug` holds one entry `expired data deleted` with 0 in all seven fields

### Requirement: Failed part of a deletion of expired data
When the deletion of sessions and sign-in links or the deletion of the other expired data fails or does not take place, the entry `expired data deleted` SHALL hold only the numbers of the part that succeeded and SHALL leave out the fields of the other. The error entry of the failure SHALL stay. When neither part succeeds, Adunata SHALL write no entry `expired data deleted`.

#### Scenario: Settings cannot be used
- **WHEN** one session has ended, the stored value of `retention.comment-days` is invalid and the deletion runs
- **THEN** the log holds the error entries about the settings and one entry `expired data deleted` with `sessions` 1 and `sign_in_links` 0 and without the five other fields

#### Scenario: Sessions cannot be deleted
- **WHEN** the database refuses the deletion of sessions, a gathering with one commented response ended 31 days ago, the default periods apply and the deletion runs
- **THEN** the log holds the error entry about the sessions and one entry `expired data deleted` with `comments` 1 and without `sessions` and `sign_in_links`

#### Scenario: Both parts fail
- **WHEN** the database refuses the deletion of sessions and the settings cannot be read
- **THEN** the log holds the error entries and no entry `expired data deleted`

### Requirement: Content of the entry about deleted data
Besides its time, level, origin in the code and message, the entry `expired data deleted` SHALL hold numbers only. It SHALL hold no name, no mail address, no identifier and no text of the deleted data.

#### Scenario: Comment and names stay out of the log
- **WHEN** the deletion clears the comment "Kuchen" of the member Anna at the gathering Herbstcamp
- **THEN** the entry holds none of these three words, and every field of it except the message is a number
