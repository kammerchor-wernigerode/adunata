# Spec Delta

## MODIFIED Requirements

### Requirement: Closed cards
After the deadline a card SHALL show an asked member `response-deadline-passed-title` and `response-deadline-passed` without a form, and a member of the line-up `response-deadline-passed` and the form that only declines. A begun gathering SHALL show `invitation-closed-begun-title` and `invitation-closed-begun`, with `response-yours` when a response is stored. A cancelled gathering SHALL be a flat card with `invitation-state-cancelled` and no form.

#### Scenario: Deadline passed for an asked member
- **WHEN** an asked member opens the link while the deadline of a gathering has passed
- **THEN** its card reads "The deadline has passed" and "Responses were possible until the end of {day}." and offers no choice

#### Scenario: Deadline passed for a member of the line-up
- **WHEN** a member of the line-up opens the link while the deadline of a gathering has passed
- **THEN** its card reads "The deadline has passed" and "Responses were possible until the end of {day}." without a further sentence in that paragraph, and offers only "I decline"

#### Scenario: Begun
- **WHEN** a member who accepted without a car opens the link after the first day of a gathering has begun
- **THEN** its card reads "The gathering has begun", "Your response can no longer change here. Speak with the people who plan the gathering." and "Your response: Yes, without a car" without a form

#### Scenario: Cancelled
- **WHEN** a gathering of the project is cancelled
- **THEN** its card stays in its place, reads "This gathering is cancelled." and offers no choice
