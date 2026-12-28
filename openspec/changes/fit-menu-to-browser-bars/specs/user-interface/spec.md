# Spec Delta

## ADDED Requirements

### Requirement: Safe area of the screen
Every page SHALL fill the whole screen of a phone, also beside the Dynamic Island and the rounded corners. Its content SHALL keep clear of the safe area on the left and right, which is the room at the edges that the browser reports as covered. The page colour SHALL cover at least the whole window. Where a requirement names an edge of the page or of the window for content, it SHALL mean the edge of the safe area.

#### Scenario: Phone held sideways
- **WHEN** someone opens the sign-in page, and an organizer the list of members, at 844 by 390 px in a browser that reports a safe area of 59 px on the left and right
- **THEN** all content lies between 59 px and 785 px, the page colour reaches from 0 px to 844 px and the page scrolls only vertically

#### Scenario: Dialog opens beside a safe area
- **WHEN** an organizer opens and closes the question "Delete Anna Bergmann?" and the dialog "Menu", in German "Menü", in the same window
- **THEN** the main heading stays at the same place the whole time

#### Scenario: No safe area
- **WHEN** someone opens a page in a browser that reports no safe area
- **THEN** the content starts and ends where the other requirements place it

### Requirement: Elements at an edge of the window
The sidebar, the skip link, a bar that sticks to the bottom of the window and every dialog SHALL keep their content clear of the safe area at each side of the window where they stand. In a window or a card too small for the bar to stick, the bar SHALL gain no room from it. The links at the end of a page SHALL end above the safe area at the bottom once the page is scrolled to its end.

#### Scenario: Sidebar and skip link
- **WHEN** an organizer opens the list of members at 1180 by 820 px in a browser that reports a safe area of 20 px at the bottom and of 59 px on the left and right, and the skip link gets the focus
- **THEN** the sidebar starts at 59 px, its account menu ends at least 20 px above the bottom of the window, and the skip link starts at 75 px and lies inside the safe area

#### Scenario: Bar of a form
- **WHEN** an organizer opens the form of a section with 40 members at 390 by 844 px in a browser that reports a safe area of 34 px at the bottom
- **THEN** the bar reaches the bottom of the window, its buttons end at least 34 px above it, and each field that gets the focus with Tab stands fully above the bar

#### Scenario: Bar in a low window
- **WHEN** an organizer opens the same form at 844 by 390 px with a safe area of 21 px at the bottom
- **THEN** the bar stands at the end of the form and has 0.75rem below its buttons

#### Scenario: End of a page
- **WHEN** someone scrolls a page with links to the privacy notice and the imprint to its end at 390 by 844 px in a browser that reports a safe area of 34 px at the bottom
- **THEN** both links end at least 34 px above the bottom of the window

#### Scenario: High dialog
- **WHEN** an organizer opens a question whose text is higher than the window at 844 by 390 px with a safe area of 21 px at the bottom
- **THEN** the dialog ends at least 21 px above the bottom of the window and scrolls in itself

### Requirement: Surface of the dialog "Menu" under the bars
The surface of the dialog "Menu", in German "Menü", SHALL reach the left edge of the screen and 8rem beyond the window at the top and at the bottom, so that it continues under the bars of the browser. Its content SHALL stay inside the window and clear of the safe area on the left and at the bottom, and the lines between the entries SHALL start at the safe area. The backdrop SHALL be as high as the page and reach both edges of the screen.

#### Scenario: Extent of the surface
- **WHEN** an organizer opens the dialog at 390 by 844 px and at 768 by 844 px
- **THEN** its surface reaches from 128 px above the window to 128 px below it, "Close" and the account menu lie inside the window, and the backdrop covers the page from its top to its end

#### Scenario: Phone held sideways
- **WHEN** an organizer opens the dialog at 844 by 390 px in a browser that reports a safe area of 59 px on the left and right and 21 px at the bottom
- **THEN** the surface reaches from 0 px to 347 px, the entries and the lines between them start at 59 px, the backdrop reaches from 0 px to 844 px, and the account menu can be scrolled to at least 21 px above the bottom of the window

### Requirement: Place of the page behind the dialog "Menu"
Opening and closing the dialog "Menu", in German "Menü", SHALL keep the scroll position of the page unless a navigation closes it. On a page that is not scrolled, "Close" SHALL stand where "Menu" stood. When the size of the window changes while the dialog is open, the dialog SHALL stay in the window.

#### Scenario: Button in the same place
- **WHEN** an organizer opens the dialog on a page that is not scrolled at 390 by 844 px, and at 844 by 390 px with a safe area of 59 px on the left
- **THEN** the left and the top edge of "Close" are within 1 px of those that "Menu" had

#### Scenario: Scrolled page
- **WHEN** the list of members is scrolled by a part of the header, and once to its end, and the dialog opens and closes with Escape
- **THEN** the scroll position is the same before, during and after, and "Close" stands inside the window while the dialog is open

#### Scenario: Phone turned with the dialog open
- **WHEN** the dialog is open on a scrolled page at 390 by 844 px and the window changes to 844 by 390 px and back
- **THEN** each time "Close" stands 12 px below the top of the window, the dialog has the width for that window and the focus stays in it

### Requirement: Colour around the page while a dialog opens and closes
The colour around the page, which shows under the bars of the browser and in the room of the scroll bar, SHALL change in the time and with the easing of the backdrop of the dialog, on opening and on closing. It SHALL change to the dimmed page colour, or to the surface colour of the dialog "Menu", in German "Menü", where that is as wide as the window. It SHALL not fade when a page loads.

#### Scenario: In step with the backdrop
- **WHEN** motion is on and an organizer opens and closes the dialog "Menu" at 768 px and the question "Delete Anna Bergmann?"
- **THEN** halfway through opening and through closing, the share of the way that the background of `html` and of `body` has gone to the dimmed colour differs from the opacity of the backdrop by at most 5 percentage points
- **AND** the change takes 240 ms on opening and 180 ms on closing for "Menu" and 100 ms each way for the question

#### Scenario: Dialog as wide as the window
- **WHEN** an organizer opens the dialog "Menu" at 390 by 844 px in the light and in the dark colour scheme
- **THEN** the background of `html` and of `body` ends in the surface colour of the dialog, and in the page colour once the dialog is gone

#### Scenario: Page load
- **WHEN** motion is on and a page loads
- **THEN** no transition runs on `html` or `body`, and both have the page colour from the first paint

## MODIFIED Requirements

### Requirement: Room of the scroll bar
The page SHALL always keep the room of the scroll bar free, on a short page and while a dialog is open too. An open dialog SHALL dim that room like the page. Where the dialog "Menu", in German "Menü", is as wide as the window, the room SHALL have the surface colour of the dialog instead.

#### Scenario: Short and long page
- **WHEN** an organizer moves from a page shorter than the window to a page taller than it, in a browser whose scroll bar takes room
- **THEN** the left edge of the name of the ensemble stays at the same place

#### Scenario: Open dialog
- **WHEN** an organizer opens and closes a dialog on a page taller than the window, in the same browser
- **THEN** the left edge of the name of the ensemble stays at the same place the whole time
- **AND** while the dialog is open, the room of the scroll bar has the colour of the dimmed page beside it

#### Scenario: Open menu of a narrow window
- **WHEN** an organizer opens and closes the dialog "Menu", in German "Menü", at 768 px on a page taller than the window, in the same browser
- **THEN** the main heading stays at the same place the whole time
- **AND** while the dialog is open, the room of the scroll bar has the colour of the dimmed page beside it

#### Scenario: Open menu as wide as the window
- **WHEN** an organizer opens the dialog "Menu" at 390 by 844 px on a page taller than the window, in the same browser
- **THEN** the room of the scroll bar has the surface colour of the dialog

### Requirement: Width that decides the form
The width of the room that the organizer area stands in SHALL decide its form, never the width of the window. It SHALL be measured in rem, without the scroll bar, without the safe area on the left and right and with the text size of the page. The area fills the rest of the window, so where a requirement of the organizer area names a width of the window, it SHALL mean the width of that room.

#### Scenario: Enlarged text
- **WHEN** an organizer views the list of members at 1280 px and the text grows to 200 %
- **THEN** the page changes to the narrow form without a reload and scrolls only vertically

#### Scenario: Large window with enlarged text
- **WHEN** an organizer opens the list of members at 2560 px with the text at 200 %
- **THEN** the page shows the sidebar

### Requirement: Dialog "Menu"
The button "Menu", in German "Menü", SHALL open a dialog of the same name at the left edge of the window. In a window that is at least as high as wide and narrower than 30rem, and in every window narrower than 19rem, the dialog SHALL be as wide as the window. In every other window it SHALL be 18rem wide plus the safe area on the left, at most as wide as the window. Its content SHALL be as high as the window and SHALL scroll in itself when it is higher. From top to bottom it SHALL hold the button "Close", in German "Schließen", with an icon and its text, the destinations and, at its lower end, the account menu.

#### Scenario: Open on a phone
- **WHEN** an organizer presses "Menu" at 390 by 844 px
- **THEN** a dialog with the accessible name "Menu" as wide as the window stands at the left edge with "Close", the three destinations and the account menu

#### Scenario: Open in a wider window
- **WHEN** an organizer presses "Menu" at 768 by 844 px and at 844 by 390 px
- **THEN** a dialog with the accessible name "Menu" of 288 px stands at the left edge with the same content, and black at 50 % covers the page beside it

#### Scenario: Limit of the full width
- **WHEN** an organizer opens the dialog at 479 by 844 px, at 480 by 844 px, at 470 by 400 px and at 300 by 250 px
- **THEN** it is as wide as the window at 479 px and at 300 px and 288 px wide in the other two windows

#### Scenario: Enlarged text on a small phone
- **WHEN** an organizer opens the dialog at 320 px with the text at 200 %
- **THEN** the dialog is no wider than the window, scrolls only vertically and every entry can be reached

#### Scenario: Content Security Policy
- **WHEN** an organizer opens the dialog, opens and closes the account menu in it and closes the dialog, on a page served with the policy of Adunata
- **THEN** the page fires no `securitypolicyviolation` event

### Requirement: Look and motion of the dialog "Menu"
The dialog "Menu", in German "Menü", SHALL have the surface colour, the backdrop of "Backdrop of a dialog" and an edge of 1 px in the colour of the edge of a control on its right side only. Where it is as wide as the window, it SHALL have no edge. It SHALL slide in and out, and appear and go at once while the operating system asks for reduced motion. A navigation to or from an address that no page has MAY remove it without sliding out.

#### Scenario: Edge and backdrop
- **WHEN** an organizer opens the dialog at 768 px in the light and in the dark colour scheme
- **THEN** black at 50 % covers the page behind it, its right edge is 1 px wide in the colour of the edge of a field and its other sides have none

#### Scenario: No edge at full width
- **WHEN** an organizer opens the dialog at 390 by 844 px in the light and in the dark colour scheme
- **THEN** none of its sides has an edge

#### Scenario: Full width in a low window
- **WHEN** the dialog is open at 320 by 256 px and fills the window because the text grows to 200 %, or because the browser reports a safe area of 59 px on the left
- **THEN** none of its sides has an edge and the background of `html` and of `body` has the surface colour of the dialog

#### Scenario: Slide
- **WHEN** motion is on and an organizer opens and closes the dialog
- **THEN** it slides in from the left edge in 240 ms and out to it in 180 ms through the CSS property `translate`, and its animation sets no `transform`

#### Scenario: Reduced motion
- **WHEN** the operating system asks for reduced motion and an organizer opens and closes the dialog
- **THEN** no animation and no transition runs, and dialog, backdrop and the colour around the page change at once

#### Scenario: Choice on an unknown address
- **WHEN** motion is on and an organizer chooses "Members", in German "Mitglieder", in the dialog on `/no/such/page` at 390 px
- **THEN** the dialog goes, with or without sliding out
- **AND** the main heading "Members" has the focus and the page scrolls

#### Scenario: Step back to an unknown address
- **WHEN** motion is on, an organizer went from `/no/such/page` to the list of members, opens the dialog there at 390 px and steps back in the browser
- **THEN** the dialog goes, with or without sliding out
- **AND** the main heading "This page does not exist" has the focus and the page scrolls

### Requirement: Look of a destination
A destination SHALL be a link over the whole width of the sidebar or of the dialog without the safe area on the left, at least 2.75rem high, with its text at the left. A line of 1 px in the separator colour SHALL separate two destinations. A destination that is not the current one SHALL have the weight 500, the text colour and an underline of 1 px in the colour of the edge of a control.

#### Scenario: Other destinations
- **WHEN** an organizer is on the list of members
- **THEN** the destinations "Gatherings" and "Settings" show the weight 500, the text colour and an underline of 1 px in the colour of the edge of a control

### Requirement: Destination under the pointer and with the focus
Under the pointer the underline of a destination that is not the current one SHALL take the text colour, and its surface SHALL stay as it is. A destination runs from edge to edge of the sidebar or of the dialog without the safe area on the left, so its outline of the focus SHALL lie inside it, in place of the gap outside the control that "Focus indicator" asks for. Between the outline and the bar of the current destination SHALL be 2 px.

#### Scenario: Pointer over another destination
- **WHEN** the pointer rests on "Settings", in German "Einstellungen", on the list of members
- **THEN** its underline has the text colour and its background is the one it had before

#### Scenario: Focus
- **WHEN** an organizer moves the focus with Tab to the current destination and to another one
- **THEN** the whole outline of 2 px lies inside each destination, and at the current one 2 px lie between outline and bar
