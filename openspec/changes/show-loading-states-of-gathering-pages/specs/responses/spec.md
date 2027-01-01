# Spec Delta

## ADDED Requirements

### Requirement: Data of the page of one invitation
The gathering and its overview SHALL be critical for the page of one invitation. The line-up at the gathering SHALL be secondary, and only an open gathering in a project SHALL need it. The requests for all three SHALL go out together. While the line-up is missing, the place of the section "This gathering", in German "Dieses Treffen", SHALL show nothing, not even a skeleton, as "States of an area" of `user-interface` requires.

#### Scenario: Requests start together
- **WHEN** an organizer opens the page of an invitation and no request has an answer yet
- **THEN** the requests for the gathering, the overview and the line-up have gone out

#### Scenario: Line-up is missing
- **WHEN** the gathering is in a project, and the gathering and the overview have their answers and the line-up has none after 1 second
- **THEN** the page shows the response and "Personal link", in German "Persönlicher Link", without a skeleton and without the section "This gathering"
- **AND** once the line-up answers with the member, the section shows and the focus stays where it was

#### Scenario: Gathering in no project
- **WHEN** the gathering is in no project and only the line-up has no answer
- **THEN** the page appears without waiting for the line-up

#### Scenario: Overview fails
- **WHEN** the overview fails as the page opens
- **THEN** the page shows "The page is not loading right now", in German "Die Seite lädt gerade nicht"

### Requirement: Skeleton of the page of one invitation
While the gathering or the overview is missing after 1 second, the page SHALL show a skeleton of the title, the days and the state of the response below it, the card of the response and the card of the link. The section "This gathering", in German "Dieses Treffen", SHALL have no place in it. What stands below the choice of a response MAY move, because the response decides which fields follow.

#### Scenario: Overview is missing
- **WHEN** an organizer opens the page of an invitation at an open gathering and the overview has no answer after 1 second, at 1280 px and at 390 px
- **THEN** the main area shows the skeleton with both cards and nothing for "This gathering"
- **AND** once the overview answers, a title of one line, the days, the state of the response and the card of the response have the same top edge as before, within 1 px

### Requirement: Card of the link in the skeleton of one invitation
The skeleton of the page of one invitation SHALL leave out the card of the link when the client already knows from the gathering list that the gathering is cancelled or has ended. Otherwise it SHALL show the card.

#### Scenario: Cancelled gathering from the list
- **WHEN** the client holds the gathering list, the gathering is cancelled and the skeleton shows
- **THEN** it holds no card of the link

#### Scenario: Direct visit
- **WHEN** an organizer opens the address of an invitation directly and the skeleton shows
- **THEN** it holds the card of the link, and no request for the gathering list went out for it
