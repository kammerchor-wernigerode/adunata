# Spec Delta

## ADDED Requirements

### Requirement: Days of the gathering on the page of one invitation
The page of one invitation SHALL show the days of the gathering as muted text without a link directly below its main heading, in the format of the page "Line-up at this gathering". It SHALL show them for every gathering, also for a cancelled and an ended one. The status and the note on who changed the response SHALL follow below the days. The main area SHALL hold no link to the gathering.

#### Scenario: Gathering of several days
- **WHEN** an organizer opens the page of an invitation at a gathering from 2027-03-12 to 2027-03-14
- **THEN** "Fri, March 12 – Sun, March 14, 2027", in German "Fr., 12. – So., 14. März 2027", stands between the main heading and the status
- **AND** the main area holds no link with the title of the gathering, and the breadcrumbs still link to the gathering

#### Scenario: Gathering of one day
- **WHEN** an organizer opens the page of an invitation at a gathering whose first and last day are 2027-03-12
- **THEN** the line below the main heading reads "Fri, March 12, 2027", in German "Fr., 12. März 2027"

#### Scenario: Closed gathering
- **WHEN** an organizer opens the page of an invitation at a cancelled gathering and at an ended one
- **THEN** both pages show the days of the gathering below the main heading

## MODIFIED Requirements

### Requirement: Page of one invitation in two groups
From a window of 74rem the page of one invitation SHALL show the response at the left and the sections "Personal link", in German "Persönlicher Link", and "This gathering", in German "Dieses Treffen", below each other at the right, as "Pages with two groups" of `user-interface` describes. It SHALL do so only while at least one of these two sections shows. The days of the gathering and the status SHALL stay above both groups.

#### Scenario: Both sides of the threshold
- **WHEN** an organizer opens the page of the invitation of a member of the line-up at an upcoming gathering of a project at 1184 px and at 1183 px, in a browser whose scroll bar takes no room
- **THEN** at 1184 px "Personal link" stands right of the response with its top edge at the same height, and "This gathering" stands 1rem below "Personal link"
- **AND** at 1183 px the three sections stand below each other, each 34rem wide

#### Scenario: Gathering without a project
- **WHEN** an organizer opens the page of an invitation at an upcoming gathering in no project at 1280 px
- **THEN** "Personal link" stands alone at the right of the response

#### Scenario: Nothing for the right group
- **WHEN** an organizer opens the page of an invitation at a cancelled gathering and at an ended one at 1920 px
- **THEN** the response stands in the narrow column with nothing beside it

#### Scenario: Long title of the gathering
- **WHEN** the title of the gathering has 100 characters without a space and an organizer opens the page of an invitation at 1280 px
- **THEN** the days stand above both groups, the groups stand side by side and the page does not scroll sideways
