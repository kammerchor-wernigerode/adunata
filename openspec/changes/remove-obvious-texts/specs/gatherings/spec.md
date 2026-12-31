# Spec Delta

## RENAMED Requirements

- FROM: `### Requirement: Sentence about the last day to answer in the form`
- TO: `### Requirement: Sentence about late declines in the form`

## MODIFIED Requirements

### Requirement: Texts of the deadline in the form
The deadline of the form SHALL carry the legend "Deadline for responses (optional)", in German "Frist für Antworten (freiwillig)" and the question "How long before the first day does the deadline end?", in German "Wie lange vor dem ersten Tag endet die Frist?". It SHALL carry no hint.

#### Scenario: Description of the number
- **WHEN** an organizer opens the form for a new gathering
- **THEN** the number of the deadline is described by "How long before the first day does the deadline end?" alone and no text stands below the fields of the deadline

#### Scenario: Narrow screen
- **WHEN** the form is 390 px wide with the text enlarged to 200 %
- **THEN** the fields of the deadline wrap and the page does not scroll sideways

### Requirement: Sentence about late declines in the form
While the form has a first day and a deadline of more than 1 day, it SHALL show the sentence "After this deadline, members can only decline.", in German "Nach dieser Frist können Mitglieder nur noch absagen." With a deadline of 1 day it SHALL show no sentence, because the gathering begins right after the last day to answer and then takes no decline. No sentence of the form SHALL name the last day to answer, because the calendar beside the number shows it.

#### Scenario: Sentence from the form
- **WHEN** an organizer enters 14 March 2027 as first day and 7 days as deadline
- **THEN** the form says "After this deadline, members can only decline.", in German "Nach dieser Frist können Mitglieder nur noch absagen.", no sentence names 7 March 2027, and the calendar shows 7 March 2027

#### Scenario: Deadline of 1 day
- **WHEN** an organizer enters 14 March 2027 as first day and 1 day as deadline
- **THEN** the form shows no sentence below the deadline and the calendar shows 13 March 2027

#### Scenario: No number
- **WHEN** the number of the deadline is empty
- **THEN** the form shows no sentence below the deadline

### Requirement: Time fields in the form of a gathering
The form of a gathering SHALL show a time field "Start (optional)", in German "Beginn (freiwillig)", beside the first day and a time field "End (optional)", in German "Ende (freiwillig)", beside the last day. Both SHALL start empty and take every minute. They SHALL carry no hint and, while they have no error, no accessible description. The day strip SHALL stay below this block and show days only.

#### Scenario: Time that the other one requires
- **WHEN** an organizer enters 18:00 as the start and leaves the end empty
- **THEN** "End" carries `aria-required="true"`

#### Scenario: New gathering
- **WHEN** an organizer opens the form for a new gathering
- **THEN** "Start" and "End" are empty and have no `aria-describedby`, no hint stands below them and the form shows no checkbox for time zones

#### Scenario: Order of the fields
- **WHEN** an organizer presses Tab from "First day" on
- **THEN** the focus runs through "Start", "Last day" and "End" in this order

#### Scenario: Narrow window with enlarged text
- **WHEN** an organizer opens the form at 390 px with text at 200 %
- **THEN** each time field stands below its day and above the next day, and the page does not scroll sideways

#### Scenario: Two groups
- **WHEN** an organizer opens the form at 1280 px in an instance with a current project
- **THEN** the time fields stand in the left group below "Description"

#### Scenario: Last day moves with the first day
- **WHEN** start and end hold 18:00 and 15:00 and the organizer moves the first day
- **THEN** the last day follows as before and both times stay

### Requirement: Checkboxes for the marks in the form
The form of a gathering SHALL show the checkbox "Not fixed yet", in German "Stehen noch nicht fest", directly below the field of the places, and the checkbox "Not fixed yet", in German "Steht noch nicht fest", below start and end and above the day strip. Neither SHALL carry a hint or an accessible description. The accessible name of the first SHALL be "Not fixed yet: places", in German "Stehen noch nicht fest: Orte", and that of the second "Not fixed yet: start and end", in German "Steht noch nicht fest: Beginn und Ende".

#### Scenario: New gathering
- **WHEN** an organizer opens the form for a new gathering
- **THEN** both checkboxes have no tick, no `aria-describedby` and no text below them that explains them

#### Scenario: Names that differ
- **WHEN** a person who uses a screen reader lists the checkboxes of the form
- **THEN** the list holds "Not fixed yet: places" and "Not fixed yet: start and end", in German "Stehen noch nicht fest: Orte" and "Steht noch nicht fest: Beginn und Ende", while the visible labels hold no place, start or end

#### Scenario: Stored marks
- **WHEN** an organizer opens the form of a gathering whose days are marked and whose places are not
- **THEN** only the checkbox below start and end has a tick

## REMOVED Requirements

### Requirement: Hints of the checkboxes for the marks
**Reason**: On screen, the hints state what the checkboxes already say through their visible label and their place. For people who use a screen reader or voice control, accessible names that differ tell the checkboxes apart instead.
**Migration**: None. The checkboxes keep their visible labels, places and behavior. Their accessible names change, as "Checkboxes for the marks in the form" describes.
