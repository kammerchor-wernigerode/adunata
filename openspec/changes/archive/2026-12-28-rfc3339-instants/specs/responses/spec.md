# Spec Delta

## ADDED Requirements

### Requirement: Time of the last change as an instant
The overview of a gathering in the API SHALL give the time of the last change to a response as an RFC 3339 string in UTC with `Z`. The page of one invitation SHALL show that time in the time zone of the instance, whatever time zone the browser uses. Without a time zone it can use, the page SHALL leave out the line of the last change and show everything else.

#### Scenario: Form in the API
- **WHEN** a member changed a response on 16 December 2026 at 18:04:00 in an instance with the time zone Europe/Berlin and an organizer reads the overview of the gathering in the API
- **THEN** the time of the last change of that response is `2026-12-16T17:04:00Z`

#### Scenario: Browser in another time zone
- **WHEN** the time of the last change is `2026-12-16T17:04:00Z`, the instance has the time zone Europe/Berlin and an organizer whose browser uses the time zone America/New_York opens the page of the invitation in English
- **THEN** the page names "Dec 16, 2026, 18:04" as the time of the last change

#### Scenario: Change during daylight saving time
- **WHEN** the time of the last change is `2027-07-01T16:30:00Z` and the instance has the time zone Europe/Berlin
- **THEN** the page of the invitation names 18:30 on 1 July 2027

#### Scenario: Settings that do not load
- **WHEN** an organizer opens the page of an invitation and the request for the settings fails
- **THEN** the page shows the response and its form and no line of the last change

#### Scenario: Response without a change
- **WHEN** an organizer reads the overview of a gathering with a member who has not answered
- **THEN** the time of the last change of that member is `null`
