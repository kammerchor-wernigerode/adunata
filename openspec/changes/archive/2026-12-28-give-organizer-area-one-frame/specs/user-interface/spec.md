## RENAMED Requirements

- FROM: `### Requirement: Two page widths`
- TO: `### Requirement: Width of an area`

## MODIFIED Requirements

### Requirement: Width of an area
The area SHALL decide the width of its pages, never the page. The organizer area SHALL have the wide frame of at most 64rem, and every other page the narrow frame of at most 34rem in the middle of the window. Both widths include a margin of 1rem on each side. Header, heading row, content and footer SHALL share the left edge of the frame. A frame SHALL take its width from the room it stands in and not from the window.

#### Scenario: Response page on a wide screen
- **WHEN** a member opens the response page on a screen 1280 px wide
- **THEN** header, content and footer share the narrow frame of 34rem and stand in the middle

#### Scenario: List of members on a wide screen
- **WHEN** an organizer opens the list of members on a screen 1280 px wide
- **THEN** header, content and footer share the wide frame of 64rem

#### Scenario: Form on a wide screen
- **WHEN** an organizer opens the form of a member at 1280 px and at 1920 px
- **THEN** the header has the left edge and the width it has on the list of members, and heading, form and footer start at that left edge

#### Scenario: Frame in a narrower room
- **WHEN** the element around the frame of the organizer area is 800 px wide in a window 1280 px wide
- **THEN** the frame is 800 px wide and the page does not scroll sideways

### Requirement: Widths inside a page
Running text and a message, such as an alert or a notice after an action, SHALL be no wider than the reading width of 34rem, also on a page of the whole frame. The same SHALL hold for a region with `role="alert"`. A field for a short value, such as a search, SHALL be at most as wide as a named field width. A width SHALL be stated as a number only in the one place that defines the named widths. Pages and blocks SHALL refer to a width by its name.

#### Scenario: Description on a listing page
- **WHEN** an organizer reads the description of a gathering above its overview on a screen 1280 px wide
- **THEN** no line of the description is longer than the reading width

#### Scenario: Line below the heading of the choice of members
- **WHEN** an organizer opens the choice of members to invite for a gathering, and once more for a project, whose title or name has 100 characters without a space, on a screen 1280 px wide
- **THEN** the line below the main heading wraps and is no wider than the reading width

#### Scenario: Message on a page of the whole frame
- **WHEN** the list of members names a member just deleted in an alert, and once more when the list fails to load, on a screen 1280 px wide
- **THEN** each alert is at most 34rem wide and starts at the left edge of the frame

#### Scenario: Search field
- **WHEN** an organizer opens the list of members on a screen 1280 px wide
- **THEN** the search field is narrower than the list

#### Scenario: Widths of the line-up and the overview
- **WHEN** someone reads `client/src/routes/_organizer/projects/-components/ProjectLineUp.tsx` and `client/src/routes/_organizer/gatherings/$gatheringId/-components/OverviewSummary.tsx`
- **THEN** neither file states a width as a number in `rem`, and each width they use is a name defined in `client/src/index.css`

#### Scenario: Alert regions in the section "Line-up" of a member
- **WHEN** a request in the section "Line-up" on the page of an asked member fails, and once more on the page of a member in the line-up, on a screen 1280 px wide
- **THEN** in both sections the region with `role="alert"` is no wider than the reading width

### Requirement: Sections reach the edge on a narrow screen
A section SHALL run from edge to edge of the page, without side edges and without rounded corners, while its page is narrower than 34rem. In the whole frame of the organizer area it SHALL do so while the page is narrower than a list needs for columns. A band in the page colour SHALL separate two such sections. On a wider page a section SHALL be a card.

#### Scenario: Phone
- **WHEN** a member opens the response page on a phone 390 px wide
- **THEN** each section spans the whole width, has no rounded corners and keeps its content 1rem from the edge

#### Scenario: Reading page between phone and desktop
- **WHEN** someone opens the response page or an organizer opens the form of a member on a screen 600 px wide
- **THEN** each section is a card with four edges

#### Scenario: Whole frame between phone and desktop
- **WHEN** an organizer opens the gathering list on a screen 600 px wide
- **THEN** each section runs from edge to edge

### Requirement: Place of the main heading
The main heading SHALL follow the frame and not the session. A page in the narrow frame SHALL carry its main heading inside its first section. A page in the frame of the organizer area SHALL carry its main heading on the page colour above its first section.

#### Scenario: Response page
- **WHEN** a member opens the response page
- **THEN** the main heading stands inside the first section and no heading stands on the page colour above it

#### Scenario: Invalid link
- **WHEN** someone opens a personal link that is not valid
- **THEN** the heading "This link is not valid", in German "Dieser Link ist nicht gültig", stands inside the only section of the page

#### Scenario: Page of an organizer
- **WHEN** an organizer opens the page of one invitation
- **THEN** the main heading stands on the page colour above the first section

#### Scenario: Sign-in pages
- **WHEN** someone without a session sees the request, the sent state, the confirmation or the expired link of the sign-in page
- **THEN** the main heading stands inside the only section of the page

#### Scenario: Error page without navigation
- **WHEN** a personal link fails to load without a session, or a page of the organizer area fails to load because the first request for the session fails
- **THEN** the heading "The page is not loading right now", in German "Die Seite lädt gerade nicht", stands inside the only section of the error page

#### Scenario: Error page of a personal link with a session
- **WHEN** a personal link fails to load for a signed-in organizer
- **THEN** the heading stands inside the only section of the error page, as it does without a session

#### Scenario: Error page with navigation
- **WHEN** a page of a signed-in organizer fails to load
- **THEN** the heading "The page is not loading right now", in German "Die Seite lädt gerade nicht", stands on the page colour above the section with the text and the button, and that section stands in the narrow column

### Requirement: Action bar follows its section
A bar at the bottom of a section, or right after the card it ends, SHALL run from edge to edge of the page exactly when its section or that card does. The widths below which a section runs from edge to edge SHALL be stated once, and `Section`, `ActionBar` and the triggers that form the head of a card SHALL take them from there.

#### Scenario: Bar on a phone and on a desktop
- **WHEN** someone opens a page with a bar at the bottom of its section, such as the line-up of a project in the whole frame, or a page with a bar after the card it ends, such as the form of a section in the narrow column, at 390 px, at 600 px and at 1280 px
- **THEN** the left and the right edge of the bar each stand within 1 px of those of its section, or of the card it ends, and the page scrolls only vertically

#### Scenario: One breakpoint per page width
- **WHEN** someone searches `client/src` for `@max-reading/page`, for `usePageWidth` and for `staticData`
- **THEN** no file holds one of them, and `Section.tsx` and `ActionBar.tsx` name only the variant that `client/src/index.css` defines for running from edge to edge

## ADDED Requirements

### Requirement: Columns of the organizer area
The pages `/gatherings`, `/gatherings/<id>`, `/gatherings/<id>/line-up`, `/projects/<id>`, `/projects/<id>/line-up`, `/projects/<id>/members/<memberId>`, `/members`, `/settings` and `/settings/sections` SHALL use the whole frame. Every other page of the organizer area SHALL put its content below the heading row into a narrow column of at most 34rem at the left edge of the frame. The room beside the column SHALL stay empty.

#### Scenario: Form in the narrow column
- **WHEN** an organizer opens the form of a gathering, of a project, of a member, of a section or of a table of settings, the choice of members to invite or the page of one invitation at 1280 px
- **THEN** each section starts at the left edge of the frame, is 34rem wide and has nothing beside it

#### Scenario: List in the whole frame
- **WHEN** an organizer opens the list of members at 1280 px
- **THEN** the card of the list is 62rem wide

### Requirement: Frame by session
A page of the organizer area SHALL get the frame of the organizer area only with a valid session. Without one, every page SHALL stand in the narrow frame. A page outside the organizer area SHALL stand in the narrow frame with a session too. An unknown address SHALL stand in the frame of the organizer area with a valid session.

#### Scenario: Personal link with a session
- **WHEN** a signed-in organizer opens a personal link at 1280 px
- **THEN** the page stands in the narrow frame in the middle, and its header still shows navigation and account

#### Scenario: Session does not load
- **WHEN** someone opens `/members` for the first time while the server does not answer
- **THEN** the error page stands in the narrow frame in the middle
- **AND** it keeps that frame when a later request for the session succeeds while the error page still shows

#### Scenario: Later check of the session fails
- **WHEN** a signed-in organizer changes to another page of the organizer area and the request that checks the session again gets no answer or an answer that reports an error of the server
- **THEN** the error page stands in the frame of the organizer area, and its header still shows navigation and account
- **AND** when "Try again" fails too, header, main area and footer stay the same elements

#### Scenario: Session ended while a personal link failed to load
- **WHEN** a personal link fails to load for a signed-in organizer, the session ends meanwhile and the organizer chooses "Try again"
- **THEN** the client notices the end of the session and leads to the sign-in page

#### Scenario: Unknown address without an answer
- **WHEN** someone opens an address that no page has and every request for the session fails
- **THEN** the page shows "Not Found" in the narrow frame, and the frame stays

#### Scenario: Unknown address
- **WHEN** someone opens an address that no page has, once with and once without a valid session
- **THEN** the page shows "Not Found" in the frame of the organizer area with a session and in the narrow frame without one

### Requirement: No frame before the session is known
Until the session is known on the first load, a page of the organizer area and an unknown address SHALL show no frame, neither header nor main area nor footer.

#### Scenario: Session still loads
- **WHEN** someone opens `/members` and the request for the session has not answered yet
- **THEN** the page shows no header, no main area and no footer
- **AND** once the session is there, the frame of the organizer area shows without the narrow frame before it

### Requirement: Steady frame between pages
The left edge of the content and the top of the main heading SHALL stand at the same place on every page of the organizer area. The overview of a gathering SHALL keep its place line there, with its main heading right below that line. While the next page loads, the frame SHALL stay.

#### Scenario: Change between pages
- **WHEN** an organizer opens the list of members, the form of a member, the page "Settings" and the form of a gathering one after another, at 1280 px and at 390 px
- **THEN** the left edge and the top of the main heading are the same on all four pages within 1 px, and so is the left edge of the header

#### Scenario: Overview of a gathering
- **WHEN** an organizer opens the overview of a gathering at 1280 px and at 390 px
- **THEN** the place line has the left edge and the top that the main heading has on the list of members, within 1 px, and the main heading follows below it at the same left edge

#### Scenario: Next page loads
- **WHEN** an organizer chooses "Members" on the gathering list and the request for the members has not answered yet
- **THEN** header, main area and footer of the frame stay the same elements

### Requirement: Room of the scroll bar
The page SHALL always keep the room of the scroll bar free, on a short page and while a dialog is open too. An open dialog SHALL dim that room like the page.

#### Scenario: Short and long page
- **WHEN** an organizer moves from a page shorter than the window to a page taller than it, in a browser whose scroll bar takes room
- **THEN** the left edge of the header stays at the same place

#### Scenario: Open dialog
- **WHEN** an organizer opens and closes a dialog on a page taller than the window, in the same browser
- **THEN** the left edge of the header stays at the same place the whole time
- **AND** while the dialog is open, the room of the scroll bar has the colour of the dimmed page beside it

### Requirement: Action bar and focus
A bar that sticks to the bottom of the window SHALL never cover the field that has the focus. In a window lower than 30rem, measured with the text size of the page, the bar SHALL not stick and SHALL stand at the end of its form.

#### Scenario: Focus near the bar
- **WHEN** an organizer moves with Tab through the form of a section with 22 members and through the form "Edit Contact" at 1280 by 800 px and at 390 by 844 px
- **THEN** each focused field stands fully above the bar

#### Scenario: Low window
- **WHEN** an organizer opens the form of a section with 22 members at 1280 by 470 px, and at 390 by 844 px with text at 200 %
- **THEN** the bar stands right below the last row and nowhere else while the page scrolls, and the page keeps no scroll padding for it
