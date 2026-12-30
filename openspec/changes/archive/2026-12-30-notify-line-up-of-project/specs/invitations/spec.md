## RENAMED Requirements

- FROM: `### Requirement: Notify members`
- TO: `### Requirement: Notify the line-up at a gathering`

## MODIFIED Requirements

### Requirement: Notify the line-up at a gathering
"Notify line-up" on the page of a gathering, in German "Mitwirkende benachrichtigen", SHALL send the invitation mail, with its calendar file and a new personal link, to every active member at the gathering who is not notified yet, SHALL make each of these invitations notified and SHALL report their count. Inactive members SHALL stay not notified. Adunata SHALL refuse it for a gathering that is cancelled or has ended, with the same errors as a resend, and SHALL accept it after the first day and after the deadline.

#### Scenario: Notify the line-up
- **WHEN** a gathering has three invitations that are not notified, two of active members and one of an inactive member, and one notified invitation, and an organizer notifies the members
- **THEN** Adunata queues the invitation mail with the calendar file `gathering.ics` for the two active members only, both invitations are notified, the inactive member stays not notified and Adunata reports a count of 2

#### Scenario: Nobody to notify
- **WHEN** every active member at a gathering is notified and an organizer notifies the members
- **THEN** Adunata queues no mail and reports a count of 0

#### Scenario: Cancelled gathering
- **WHEN** an organizer notifies the members of a cancelled gathering
- **THEN** Adunata answers with status 422 and `{"errors":[{"field":"gathering","code":"cancelled"}]}` and queues no mail

#### Scenario: Ended gathering
- **WHEN** an organizer notifies the members of a gathering whose last day has passed
- **THEN** Adunata answers with status 422 and `{"errors":[{"field":"gathering","code":"ended"}]}` and queues no mail

#### Scenario: Gathering has begun
- **WHEN** a gathering has begun and has not ended and an organizer notifies its members
- **THEN** Adunata queues the mails

#### Scenario: No organizer session
- **WHEN** a request to notify the members of a gathering comes without a valid organizer session
- **THEN** Adunata answers with status 401 and queues no mail
