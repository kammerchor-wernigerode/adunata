# Spec Delta

## MODIFIED Requirements

### Requirement: Page after 1 second
From 1 second after the press a page with a skeleton of its own SHALL appear with what is there, and each missing area SHALL show its skeleton. While critical data are missing, the whole page SHALL appear as a skeleton, and a title that needs no data SHALL stand there for real. Critical data are those that the title or the main content needs. All other data are secondary and belong to an area, except data that only give a link its target. Such a link SHALL be disabled until they are there.

#### Scenario: Area is missing
- **WHEN** an organizer opens a gathering, the gathering has its answer and the responses have none after 1 second
- **THEN** the head of the page shows with real data and a skeleton stands in place of the responses

#### Scenario: Critical data are missing
- **WHEN** an organizer opens a gathering and the gathering has no answer after 1 second
- **THEN** the frame stays and the main area shows the skeleton of the page

#### Scenario: Data that only give a link its target
- **WHEN** an organizer opens a gathering and only the list of gatherings has no answer after 1 second
- **THEN** the page appears without a skeleton, and the links to the previous and the next gathering are disabled
