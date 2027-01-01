# Spec Delta

## ADDED Requirements

### Requirement: Sheet music in the section "Line-up"
The section "Line-up" on the page of a project SHALL show, muted, below the heading and the line about inactive members and before the actions, how many members of the line-up use sheet music on paper, how many use it digitally and for how many the form is not specified. Inactive members SHALL count, as in the heading. A part with 0 SHALL be left out. While no member of the line-up has a sheet music form, the line SHALL be missing.

#### Scenario: All three parts
- **WHEN** the line-up holds 25 members, of whom 15 use paper, 7 use digital sheet music and 3 have no form specified
- **THEN** the line reads "Sheet music: 15 on paper, 7 digital, 3 not specified", in German "Noten: 15 auf Papier, 7 digital, 3 ohne Angabe"

#### Scenario: Part with 0
- **WHEN** the line-up holds 4 members on paper and 1 without a form
- **THEN** the line reads "Sheet music: 4 on paper, 1 not specified", in German "Noten: 4 auf Papier, 1 ohne Angabe"

#### Scenario: No form specified
- **WHEN** the line-up holds 5 members and none has a sheet music form
- **THEN** the section shows no line about sheet music

#### Scenario: Empty line-up
- **WHEN** the line-up holds no members
- **THEN** the section shows no line about sheet music

#### Scenario: Inactive member
- **WHEN** the line-up holds 2 members on paper and one of them is inactive
- **THEN** the line reads "Sheet music: 2 on paper" and stands below "one of them inactive"

#### Scenario: Shortlisted and asked members
- **WHEN** the line-up holds 1 member on paper and a shortlisted and an asked member use digital sheet music
- **THEN** the line reads "Sheet music: 1 on paper"

#### Scenario: Form changed
- **WHEN** an organizer changes the form of a member of the line-up from paper to digital and returns to the page of the project
- **THEN** the line counts the member as digital

## MODIFIED Requirements

### Requirement: Actions of the section "Line-up"
After its heading, the line about inactive members and the line about sheet music the section "Line-up" SHALL show its actions. Last SHALL stand "Set line-up", in German "Mitwirkende festlegen", with the variant `outline`, which opens the page "Set line-up". The section SHALL offer no action that invites members, because the section "Shortlisted" does.

#### Scenario: Order of the actions
- **WHEN** an organizer opens the page of a project without a recipient of the notification or of the reminder
- **THEN** the section "Line-up" offers only "Set line-up", which opens the page "Set line-up", with the variant `outline`

#### Scenario: No gathering takes responses
- **WHEN** an organizer opens the page of a project without a gathering and with nobody shortlisted
- **THEN** the page shows neither "Invite members" nor "Create an upcoming gathering first."
