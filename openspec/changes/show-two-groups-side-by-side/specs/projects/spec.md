# Spec Delta

## MODIFIED Requirements

### Requirement: Page of a project
The page SHALL live at `/projects/<id>` in the whole frame, beyond which only its two groups reach, and SHALL have no tiles and no key figures. Its head SHALL show the name as `h1` and directly below it, muted, the span and the number of gatherings as one block with the name, such as "Fri, December 4 – Sun, December 20, 2026, 4 gatherings", in German "Fr., 4. – So., 20. Dezember 2026, 4 Treffen", with the span as `gathering-saved` writes it and the number as `gatherings-count` writes it.

#### Scenario: Span and number in the head
- **WHEN** an organizer opens the page of a project with 4 gatherings from 4 to 20 December 2026
- **THEN** the line below the name reads "Fri, December 4 – Sun, December 20, 2026, 4 gatherings"

## ADDED Requirements

### Requirement: Two groups on the page of a project
From a window of 108rem the page of a project SHALL show the section "Gatherings" at the left and the sections "Line-up" and "Asked" below each other at the right, 2rem apart, as "Pages with two groups" of `user-interface` describes. Notice and description SHALL stay above both groups. The right group SHALL reach beyond the frame of the organizer area, and the heading row and the footer SHALL end at its right edge.

#### Scenario: Both sides of the threshold
- **WHEN** an organizer opens the page of a project at 1728 px and at 1727 px, in a browser whose scroll bar takes no room
- **THEN** at 1728 px "Line-up" stands right of "Gatherings" with its heading at the same height
- **AND** at 1727 px "Line-up" stands below "Gatherings" and the footer is 62rem wide

#### Scenario: Place on a wide screen
- **WHEN** an organizer opens the page of a project at 1920 px and at 2560 px, in the same browser
- **THEN** the content reaches from 592 px to 1808 px and from 912 px to 2128 px, and the right edges of "Edit project", in German "Projekt bearbeiten", of the right group and of the footer are the same, each within 1 px
- **AND** the page does not scroll sideways

#### Scenario: Forms of the lists
- **WHEN** an organizer opens the page of a project with an upcoming gathering and a line-up of 41 members in two sections at 1728 px
- **THEN** the counts of the gathering stand in a column at the right of its row, and the two groups of the line-up stand side by side without a fold

#### Scenario: Project without content
- **WHEN** an organizer opens the page of a project without a gathering and without a line-up at 1920 px
- **THEN** the text about no gatherings stands at the left and the section "Line-up" with its text and its actions at the right

### Requirement: Gatherings of a project stay in view
While the page of a project shows two groups, the left group SHALL stay in view 1rem below the top of the window while the page scrolls, as long as it fits the window with 1rem above and below. A higher group SHALL scroll with the page. When opening a fold makes the group too high, the pressed fold SHALL keep its place in the window. Below each other, no group SHALL stay in view.

#### Scenario: Group that fits
- **WHEN** an organizer scrolls the page of a project with one gathering and a line-up much higher than the window by 600 px, at 1920 by 1080 px
- **THEN** the left group stands 16 px below the top of the window, within 1 px

#### Scenario: Group that is too high
- **WHEN** the same page is open at 1920 px in a window lower than the left group and 2rem, and the organizer scrolls to its end
- **THEN** the left group has scrolled out of view with the page

#### Scenario: Window grows
- **WHEN** that window then grows to a height of 1080 px while the page is scrolled
- **THEN** the left group stays in view again without a reload

#### Scenario: Fold makes the group too high
- **WHEN** an organizer has scrolled the page of a project with 30 past or cancelled gatherings and a line-up much higher than the window by 600 px, at 1920 by 1080 px, and opens "Past and cancelled (30)", in German "Vergangen und abgesagt (30)"
- **THEN** the pressed fold stands at the same place in the window as before, within 1 px, and the gatherings it opened follow below it
- **AND** the group scrolls with the page from then on

#### Scenario: Fold beside a short line-up
- **WHEN** the left group is higher than the right one and fits the window, the organizer has scrolled its top edge out of the window and opens "Past and cancelled (30)"
- **THEN** the pressed fold stands at the same place in the window as before, within 1 px

#### Scenario: Group grows without a press
- **WHEN** the left group becomes too high while the organizer reads the line-up, without a press in the group, and the focus is still on a control in it
- **THEN** the page does not scroll

#### Scenario: Groups below each other
- **WHEN** an organizer scrolls the same page by 1000 px at 1280 px
- **THEN** the section "Gatherings" scrolls out of view

### Requirement: Page of one member in two groups
From a window of 74rem the page of one member in a project SHALL show the section "Gatherings" at the left and the sections "Link to the project" and "Line-up" below each other at the right, as "Pages with two groups" of `user-interface` describes. The same SHALL hold for an asked member with the declines at the left. The notice after an action SHALL stay above both groups.

#### Scenario: Both sides of the threshold
- **WHEN** an organizer opens the page of a member of the line-up and the page of an asked member at 1184 px and at 1183 px, in a browser whose scroll bar takes no room
- **THEN** at 1184 px "Link to the project" stands right of "Gatherings" with its top edge at the same height, and "Line-up" stands 1rem below it
- **AND** at 1183 px the three sections stand below each other and use the whole frame

#### Scenario: Notice after an action
- **WHEN** an organizer presses "Revoke link", in German "Link widerrufen", at 1280 px
- **THEN** the notice stands below the heading row and above both groups, and it is no wider than the reading width
