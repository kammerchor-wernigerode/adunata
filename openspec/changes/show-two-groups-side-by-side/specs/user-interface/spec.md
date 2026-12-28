# Spec Delta

## MODIFIED Requirements

### Requirement: Width of an area
The area SHALL decide the width of its pages, never the page. The organizer area SHALL have the wide frame of at most 64rem, and every other page the narrow frame of at most 34rem in the middle of the window. Both widths include a margin of 1rem on each side. Heading row, content and footer SHALL share the left edge of the frame, and so SHALL the header of a page without the sidebar. A frame SHALL take its width from the room it stands in and not from the window. Where the two groups of the page of a project reach beyond the wide frame, heading row, content and footer SHALL reach as far as the groups.

#### Scenario: Response page on a wide screen
- **WHEN** a member opens the response page on a screen 1280 px wide
- **THEN** header, content and footer share the narrow frame of 34rem and stand in the middle

#### Scenario: List of members on a wide screen
- **WHEN** an organizer opens the list of members on a screen 1920 px wide
- **THEN** content and footer share the wide frame of 64rem beside the sidebar

#### Scenario: Form on a wide screen
- **WHEN** an organizer opens the form of a member at 1280 px and at 1920 px
- **THEN** the sidebar has the place and the width it has on the list of members, and heading, form and footer start at the same left edge as there

#### Scenario: Frame in a narrower room
- **WHEN** the element around the organizer area is 800 px wide in a window 1280 px wide
- **THEN** the organizer area shows its narrow form, the frame is 800 px wide and the page does not scroll sideways

### Requirement: Columns of the organizer area
The pages `/gatherings`, `/gatherings/<id>`, `/gatherings/<id>/line-up`, `/projects/<id>`, `/projects/<id>/line-up`, `/projects/<id>/members/<memberId>`, `/members`, `/settings` and `/settings/sections` SHALL use the whole frame. Every other page of the organizer area SHALL put its content below the heading row into a narrow column of at most 34rem at the left edge of the frame. The room beside the column SHALL stay empty, except for the second group that "Pages with two groups" allows.

#### Scenario: Form in the narrow column
- **WHEN** an organizer opens the form of a project, of a member, of a section or of a table of settings, or the choice of members to invite at 1280 px
- **THEN** each section starts at the left edge of the frame, is 34rem wide and has nothing beside it

#### Scenario: List in the whole frame
- **WHEN** an organizer opens the list of members at 1920 px
- **THEN** the card of the list is 62rem wide

## ADDED Requirements

### Requirement: Pages with two groups
Four pages SHALL show two groups side by side in a wide window: the form of a gathering, the page of one invitation, the page of one member in a project and the page of a project. The second group SHALL stand beside the first as soon as both fit with a margin of 1rem into the room right of the sidebar. That is from 74rem, and on the page of a project from 108rem. In a narrower window, or without content for the right group, the groups SHALL stand below each other in the order of the document.

#### Scenario: Left edge across pages
- **WHEN** an organizer opens the list of members and then each of the four pages at 1280 px, 1728 px, 1920 px and 2560 px
- **THEN** sidebar and main heading have the same left edge on all of them within 1 px, and the left group starts at that edge

#### Scenario: Enlarged text
- **WHEN** an organizer opens the four pages at 1280 px and at 2560 px with the text at 200 %
- **THEN** at 1280 px each page shows its groups below each other
- **AND** at 2560 px the page of a project does so too, and the other three show two groups
- **AND** no page scrolls sideways

#### Scenario: Page of a gathering
- **WHEN** an organizer opens the overview of a gathering at 2560 px
- **THEN** its sections stand below each other in one column

#### Scenario: Sections on a phone
- **WHEN** an organizer opens the page of one invitation or the page of one member in a project at 390 px
- **THEN** each section runs from edge to edge, and the band between two sections is 0.5rem high, also between the last section of the first group and the first one of the second

### Requirement: Widths of two groups
Two groups side by side SHALL stand 2rem apart and start at the same height. On the page of a project the left group SHALL be 44rem and the right one 30rem wide. On the other pages the left group SHALL be 34rem wide and the right one SHALL take the rest of the frame, from 20rem to 26rem. Inside one card the widths SHALL count from the outer edges of the card.

#### Scenario: Narrowest window with two groups
- **WHEN** an organizer opens the page of one member in a project at 1184 px, in a browser whose scroll bar takes no room
- **THEN** the left group reaches from 272 px to 816 px and the right one from 848 px to 1168 px, each within 1 px

#### Scenario: Whole frame
- **WHEN** an organizer opens the page of one member in a project at 1280 px and at 1920 px, in the same browser
- **THEN** the left group is 544 px and the right one 416 px wide at both widths, within 1 px

### Requirement: Order of the focus in two groups
The focus SHALL run through the whole left group first and then through the right one. The form of a gathering SHALL be the only exception, as "Order of the focus in the form of a gathering" of `gatherings` describes.

#### Scenario: Tab through the page of an invitation
- **WHEN** an organizer presses Tab repeatedly from the main heading of the page of one invitation at 1280 px
- **THEN** the focus passes the link to the gathering, every control of the response and only then the buttons of "Personal link"

#### Scenario: Tab through the page of a project
- **WHEN** an organizer presses Tab repeatedly from the main heading of the page of a project at 1920 px
- **THEN** the focus passes every control of the section "Gatherings" before the first one of the section "Line-up"
