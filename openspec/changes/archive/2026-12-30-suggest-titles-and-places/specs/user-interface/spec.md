# Spec Delta

## MODIFIED Requirements

### Requirement: Page after 1 second
From 1 second after the press a page with a skeleton of its own SHALL appear with what is there, and each missing area SHALL show its skeleton. While critical data are missing, the whole page SHALL appear as a skeleton, and a title that needs no data SHALL stand there for real. Critical data are those that the title or the main content needs. All other data are secondary and belong to an area, except data that only give a link its target or a field its suggestions. Such a link SHALL be disabled until they are there, and such a field SHALL work without suggestions until then.

#### Scenario: Area is missing
- **WHEN** an organizer opens a gathering, the gathering has its answer and the responses have none after 1 second
- **THEN** the head of the page shows with real data and a skeleton stands in place of the responses

#### Scenario: Critical data are missing
- **WHEN** an organizer opens a gathering and the gathering has no answer after 1 second
- **THEN** the frame stays and the main area shows the skeleton of the page

#### Scenario: Data that only give a link its target
- **WHEN** an organizer opens a gathering and only the list of gatherings has no answer after 1 second
- **THEN** the page appears without a skeleton, and the links to the previous and the next gathering are disabled

#### Scenario: Data that only give a field its suggestions
- **WHEN** an organizer opens the form of a new gathering and only the list of gatherings has no answer after 1 second
- **THEN** the form appears without a skeleton and every field can be filled

### Requirement: Failures without a message
Only data without which a page is still complete SHALL fail without a message. These are the links of the footer, the name of the ensemble, the preview below the field "Projects" of the form of a gathering, the number of invitations in the notice after a save of a gathering, the list of gatherings behind the links to the previous and the next gathering and behind the suggestions of the form of a gathering, and the time zone of the instance where a page only shows times. The warning about the last state SHALL not stand for them either. Without that time zone a page names the zone of a gathering with its times, and the page of one invitation leaves out the line of the last change.

#### Scenario: Preview fails
- **WHEN** an organizer ticks a project in the form of a gathering and the line-up of that project fails to load
- **THEN** the form shows no preview and no failure, and "Save" works

#### Scenario: Number in a notice fails
- **WHEN** a gathering saves and the number of its invitations for the notice fails to load
- **THEN** the notice says that the gathering is saved, without the number and without a failure

#### Scenario: List behind the links to other gatherings fails
- **WHEN** the page of a gathering shows and only the list of gatherings fails to load, for the first time or again
- **THEN** the page shows neither a failure nor the warning about the last state

#### Scenario: List behind the suggestions fails
- **WHEN** the form of a gathering is open and only the list of gatherings fails to load, for the first time or again
- **THEN** the form shows neither a failure nor the warning about the last state
