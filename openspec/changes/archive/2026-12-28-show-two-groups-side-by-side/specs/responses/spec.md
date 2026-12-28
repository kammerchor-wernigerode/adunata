# Spec Delta

## ADDED Requirements

### Requirement: Page of one invitation in two groups
From a window of 74rem the page of one invitation SHALL show the response at the left and the sections "Personal link", in German "Persönlicher Link", and "This gathering", in German "Dieses Treffen", below each other at the right, as "Pages with two groups" of `user-interface` describes. It SHALL do so only while at least one of these two sections shows. The link to the gathering and the status SHALL stay above both groups.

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
- **THEN** the link to the gathering wraps and is no wider than the reading width
