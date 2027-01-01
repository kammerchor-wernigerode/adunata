## ADDED Requirements

### Requirement: Skeleton of the response page
The skeleton of the response page SHALL show two cards. The first SHALL hold the place, the title and the day strip, the second the question and its three answers. Calendar and attendees SHALL have no skeleton, because not every gathering has them. What stands below a line that only the answer tells MAY move when the answer arrives.

#### Scenario: Two cards
- **WHEN** the skeleton of the response page shows
- **THEN** it holds exactly two cards, the first with a bar for the place, one for the title and one for the day strip, the second with a bar for the question and three for the answers

#### Scenario: Open gathering without further lines
- **WHEN** the skeleton shows at 1280 px and at 390 px and the answer is an open gathering without times, project, description, deadline and stored response whose place, title and question take one line each
- **THEN** place, title, day strip, question and answers have the same top edge before and after, within 1 px

#### Scenario: Description and calendar
- **WHEN** the answer is a gathering with a description, a calendar file and attendees
- **THEN** place, title and day strip stay within 1 px, and the description, the calendar and the attendees appear with the answer
