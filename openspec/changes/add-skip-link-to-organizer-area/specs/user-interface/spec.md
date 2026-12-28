## MODIFIED Requirements

### Requirement: Landmarks and order of the focus
A page of the organizer area SHALL have one banner, one main area and, with a legal link, one footer. In the wide form the banner SHALL be the whole sidebar with the navigation "Main navigation", in German "Hauptnavigation", in it. In the narrow form that navigation SHALL be in the dialog. The destinations SHALL be links in a list. Breadcrumbs SHALL be a navigation of their own with the name "Parent pages", in German "Übergeordnete Seiten", that holds an ordered list and stands before the main area. A page without breadcrumbs SHALL have no such navigation. Tab SHALL reach the skip link, the destinations, the account menu, the breadcrumbs and then the content in the wide form, and the skip link, "Menu", in German "Menü", the breadcrumbs and then the content in the narrow form.

#### Scenario: Wide form
- **WHEN** an organizer presses Tab repeatedly from the start of the list of members at 1280 px
- **THEN** the focus goes to "Skip to main content", "Gatherings", "Members", "Settings", the trigger of the account menu and then to the first control of the main area

#### Scenario: Narrow form
- **WHEN** an organizer presses Tab repeatedly from the start of the list of members at 390 px
- **THEN** the focus goes to "Skip to main content", "Menu" and then to the first control of the main area

#### Scenario: Page with breadcrumbs
- **WHEN** an organizer presses Tab repeatedly from the start of the form of the gathering "Rehearsal weekend" at 1280 px and at 390 px
- **THEN** after the trigger of the account menu the focus goes to "Gatherings" and "Rehearsal weekend" of the breadcrumbs at 1280 px, and after "Menu" it goes to "Rehearsal weekend" at 390 px, and then to the first control of the main area

#### Scenario: Automatic check
- **WHEN** axe checks the list of members and the form of a gathering, each at 1280 px, at 390 px and at 390 px with the dialog open
- **THEN** it reports no violation

## ADDED Requirements

### Requirement: Skip link
A page in the frame of the organizer area SHALL have exactly one skip link, "Skip to main content", in German "Zum Hauptinhalt springen". It SHALL be a link whose `href` names the `id` of the main area. It SHALL stand before the banner and the navigation and inside neither. A page in the narrow frame SHALL have no skip link, with or without a session. While the dialog "Menu", in German "Menü", is open, the skip link SHALL be out of reach.

#### Scenario: Link in both forms
- **WHEN** an organizer opens the list of members at 1280 px and at 390 px
- **THEN** the page holds one link "Skip to main content" outside banner and navigation, and its `href` is `#` followed by the `id` of the main area

#### Scenario: Page in the narrow frame
- **WHEN** someone opens the sign-in page without a session or a personal link with a session
- **THEN** the page holds no link "Skip to main content"

#### Scenario: Open dialog
- **WHEN** an organizer opens the dialog "Menu" at 390 px and presses Tab and Shift+Tab repeatedly
- **THEN** the focus stays in the dialog and never reaches the skip link

### Requirement: Press on the skip link
A press on the skip link SHALL move the focus to the main area and SHALL leave the address, the history and the state of the history entry unchanged. The main area SHALL show no outline. It SHALL be focusable only from the press until the focus moves to another element. When the window loses the focus, the main area SHALL keep it for the return. A main area that starts above the top of the window SHALL scroll to its start. A press with Ctrl, Cmd or Shift SHALL do what the browser does with every link.

#### Scenario: Jump over the navigation
- **WHEN** an organizer loads the list of members and the form of a gathering, each at 1280 px and at 390 px, and presses Tab, Enter and Tab
- **THEN** the first Tab focuses the skip link, Enter focuses the main area, whose computed `outline-style` is `none`, and the second Tab focuses an element inside the main area, which has no `tabindex` any more
- **AND** on the form of the gathering the focus skips the breadcrumbs too

#### Scenario: Scrolled page
- **WHEN** an organizer scrolls the list of members down until the main area starts above the window and presses Enter on the skip link
- **THEN** the main area has the focus and starts at the top of the window

#### Scenario: Change of the window
- **WHEN** an organizer presses Enter on the skip link, goes to another window and comes back
- **THEN** the main area still has the focus, and the next Tab focuses an element inside it

#### Scenario: Press with a modifier key
- **WHEN** an organizer presses Enter on the skip link with Ctrl, Cmd or Shift held
- **THEN** the page leaves the press to the browser and the focus does not move to the main area

#### Scenario: Address and history
- **WHEN** an organizer presses Enter on the skip link
- **THEN** `location.href`, `history.length` and `history.state` are the same as before

#### Scenario: Notice after an action
- **WHEN** an organizer deletes a member, moves the focus from the notice on the list of members back to the skip link and presses Enter
- **THEN** the main area has the focus and the notice still stands

### Requirement: Place and look of the skip link
Without the focus the skip link SHALL be invisible and still reachable by Tab. With the focus it SHALL look like a secondary button and stand 1rem below the top of the window and 1rem right of the start of the block of sidebar and frame, also on a scrolled page. It SHALL lie above everything on the page and shift nothing. A text too long for the window SHALL wrap, so that the link and its whole outline lie inside the window at every width.

#### Scenario: Place at different widths
- **WHEN** the skip link has the focus on the list of members at 390 px, 1280 px, 1440 px, 1920 px and 2560 px, in a browser whose scroll bar takes no room
- **THEN** its left edge is at 16 px, 16 px, 96 px, 336 px and 656 px and its top edge at 16 px, each within 1 px

#### Scenario: Above the page without a shift
- **WHEN** the skip link gets the focus at 1280 px and at 390 px
- **THEN** it is the topmost element at its centre, it is at least 2.75rem high, and banner and main area keep their place and size

#### Scenario: Enlarged text on a small phone
- **WHEN** the skip link has the focus at 320 px with text at 200 %, in English and in German, with and without forced colours
- **THEN** the link and its outline of 2 px with a gap of 2 px lie inside the window and its text is not cut
