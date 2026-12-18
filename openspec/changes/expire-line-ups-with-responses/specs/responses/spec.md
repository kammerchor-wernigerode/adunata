## MODIFIED Requirements

### Requirement: Retention
Adunata SHALL delete comments 30 days and whole responses 365 days after the last day of a gathering. The operator SHALL be able to set each period in days or to keep the data. When the period for whole responses ends, Adunata SHALL delete the invitations of the gathering together with their responses and keep the gathering. The stored declines of asked members SHALL follow the same periods as the responses of their gathering.

#### Scenario: Default retention
- **WHEN** the operator configured no retention period and a gathering ended 31 days ago
- **THEN** its responses exist without their comments

#### Scenario: Keep everything
- **WHEN** the operator set both periods to keep the data and a gathering ended two years ago
- **THEN** its responses and comments still exist

#### Scenario: Responses expire
- **WHEN** the operator configured a retention period of 90 days for responses and a gathering ended 91 days ago
- **THEN** the gathering still exists without invitations and responses

#### Scenario: Comments expire
- **WHEN** the operator configured a retention period of 30 days for comments and a gathering ended 31 days ago
- **THEN** the responses of that gathering exist without their comments

#### Scenario: Stored declines of asked members expire
- **WHEN** the operator configured the default periods, an asked member declined a gathering of the project with a comment, that gathering ended first 31 and later 366 days ago and a later gathering of the project ended 30 days ago
- **THEN** the stored decline first exists without its comment and is then gone, while the member stays asked
