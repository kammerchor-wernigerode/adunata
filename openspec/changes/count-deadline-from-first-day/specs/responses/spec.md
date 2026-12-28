# Spec Delta

## MODIFIED Requirements

### Requirement: Change a response
A member SHALL be able to change a response through the same link until the deadline for responses has passed or, without a deadline, until the first day of the gathering begins in the time zone of the instance. After the deadline has passed and before the first day begins, the member SHALL only be able to decline, as the requirement "Decline after the deadline" describes. After the gathering has begun the link SHALL show the response without a form.

#### Scenario: Change from tentative to accepted
- **WHEN** a member who answered tentative opens the link again, presses "Change response", in German "Antwort ändern", and chooses accepted
- **THEN** the form shows the earlier values and Adunata stores the new status

#### Scenario: Open the link after the start
- **WHEN** a member opens the personal link on the first day of the gathering
- **THEN** Adunata shows the stored response and offers no form

#### Scenario: Change on the last day to answer
- **WHEN** today is 7 March 2027, the gathering has the first day 14 March 2027 and a deadline of 7 days and a member changes the response to accepted
- **THEN** Adunata stores the new status

### Requirement: Decline after the deadline
Once the deadline for responses has passed and the first day has not begun, the personal link SHALL report the state `deadlinePassed`. The page SHALL show the heading "The deadline has passed", in German "Die Frist ist abgelaufen", the last day to answer, the stored response in a paragraph of its own, the attendees and a button "I decline", in German "Ich sage ab", with no choice made. The button SHALL reveal the optional comment and "Save decline", in German "Absage speichern".

#### Scenario: Open the link after the deadline
- **WHEN** today is 8 March 2027 and a member who accepted opens the link of a gathering with the first day 14 March 2027 and a deadline of 7 days
- **THEN** the page shows the heading "The deadline has passed", in German "Die Frist ist abgelaufen", the acceptance in a paragraph of its own, the attendees and the button "I decline", in German "Ich sage ab", and no choice group

#### Scenario: Late decline
- **WHEN** the deadline has passed, the gathering has not begun and a member presses "I decline", in German "Ich sage ab", enters the comment "Krank" and presses "Save decline", in German "Absage speichern"
- **THEN** Adunata stores the status declined with the comment and the change by the member

#### Scenario: Confirmation of a late decline
- **WHEN** a member saves a decline after the deadline
- **THEN** the form gives way to a success alert with the heading "Response saved", in German "Antwort gespeichert", and a list of the saved values, without the sentence on how long the response can change and without the button "Change response", in German "Antwort ändern"

#### Scenario: Already declined
- **WHEN** the deadline has passed and a member who declined opens the link
- **THEN** the page shows the heading, the last day to answer and "Your response: No", in German "Deine Antwort: Nein", and offers no button

#### Scenario: Decline without an earlier answer
- **WHEN** the deadline has passed and a member who never answered declines
- **THEN** Adunata stores the status declined

#### Scenario: Accept after the deadline
- **WHEN** the deadline has passed and a request `PUT /api/invitation/response` through the personal link sends the status accepted or tentative
- **THEN** Adunata answers with status 422 and `{"errors":[{"field":"gathering","code":"deadlinePassed"}]}` and the stored response stays as it was

#### Scenario: Begun wins over the deadline
- **WHEN** the deadline has passed and the first day has begun and a member opens the link
- **THEN** the link reports the state `begun` and a decline is refused with the error code `begun`

#### Scenario: Cancelled wins over the deadline
- **WHEN** the deadline of a cancelled gathering has passed and a member opens the link
- **THEN** the link reports the state `cancelled`

#### Scenario: Organizer after the deadline
- **WHEN** the deadline has passed and an organizer records an acceptance on a member's behalf
- **THEN** Adunata stores the acceptance

### Requirement: Last day to answer on the response page
While the link is open and the gathering has a deadline, the response page SHALL name the last day to answer in the member's language. The page SHALL take the date from the field `lastDayToAnswer` of the gathering on the page, which is null without a deadline.

#### Scenario: Page names the last day
- **WHEN** a member opens the link of a gathering with the first day 14 March 2027 and a deadline of 7 days before 8 March 2027
- **THEN** the page names 7 March 2027 as the last day to answer

#### Scenario: No deadline
- **WHEN** a member opens the link of a gathering without a deadline
- **THEN** the page names no last day to answer
