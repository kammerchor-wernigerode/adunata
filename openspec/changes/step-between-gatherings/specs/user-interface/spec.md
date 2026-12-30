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

### Requirement: Steady frame between pages
The left edge of the content and the top of the main heading SHALL stand at the same place on every page of the organizer area whose breadcrumbs fit on one line. The overview of a gathering SHALL keep the links to the previous and the next gathering where other pages have their main heading, with its place line below them and its main heading right below that line. While the next page loads, the frame SHALL stay.

#### Scenario: Change between pages
- **WHEN** an organizer opens the list of members, the form of a member, the page "Settings", the form of a table of settings, the form of a section and the form of a gathering one after another, at 1280 px and at 390 px
- **THEN** the left edge and the top of the main heading are the same on all six pages within 1 px, and so is the left edge of the name of the ensemble

#### Scenario: Overview of a gathering
- **WHEN** an organizer opens the overview of a gathering at 1280 px and at 390 px
- **THEN** the row of the links to the previous and the next gathering has the left edge and the top that the main heading has on the list of members, within 1 px, and the place line and then the main heading follow below it at the same left edge

#### Scenario: Next page loads
- **WHEN** an organizer chooses "Members" on the gathering list and the request for the members has not answered yet
- **THEN** sidebar, main area and footer of the frame stay the same elements
