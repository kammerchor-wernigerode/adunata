## MODIFIED Requirements

### Requirement: Frame by session
A page of the organizer area SHALL get the frame of the organizer area only with a valid session. Without one, every page SHALL stand in the narrow frame. A page outside the organizer area SHALL stand in the narrow frame with a session too. An unknown address SHALL stand in the frame of the organizer area with a valid session.

#### Scenario: Personal link with a session
- **WHEN** a signed-in organizer opens a personal link at 1280 px
- **THEN** the page stands in the narrow frame in the middle, and its header shows the link "To the gatherings", in German "Zu den Treffen", and neither navigation nor account menu

#### Scenario: Session does not load
- **WHEN** someone opens `/members` for the first time while the server does not answer
- **THEN** the error page stands in the narrow frame in the middle
- **AND** it keeps that frame when a later request for the session succeeds while the error page still shows

#### Scenario: Later check of the session fails
- **WHEN** a signed-in organizer changes to another page of the organizer area and the request that checks the session again gets no answer or an answer that reports an error of the server
- **THEN** the error page stands in the frame of the organizer area, and navigation and account menu stay
- **AND** when "Try again" fails too, header or sidebar, main area and footer stay the same elements

#### Scenario: Session ended while a personal link failed to load
- **WHEN** a personal link fails to load for a signed-in organizer, the session ends meanwhile and the organizer chooses "Try again"
- **THEN** the client notices the end of the session and leads to the sign-in page

#### Scenario: Unknown address without an answer
- **WHEN** someone opens an address that no page has and every request for the session fails
- **THEN** the page shows the heading "This page does not exist" and the link "To the sign-in" in the narrow frame, and the frame stays

#### Scenario: Unknown address
- **WHEN** someone opens `/no/such/page`, `/gatherings/5/no-such-page` or `/sign-in/no-such-page`, once with and once without a valid session
- **THEN** the page shows the heading "This page does not exist" in the frame of the organizer area with a session and in the narrow frame without one, and the address stays

### Requirement: Navigation of the organizer area
The navigation of organizers SHALL show the destinations "Gatherings", "Members" and "Settings", in German "Treffen", "Mitglieder" and "Einstellungen", in this order as links with text and without icons. The sidebar and the dialog "Menu", in German "Menü", SHALL show the same destinations with the same look. Where a requirement names an entry of the header, it SHALL mean the destination in the sidebar or in that dialog. On an address that no page has, no destination SHALL be the current one, also when the address starts like that of a destination.

#### Scenario: Current entry
- **WHEN** an organizer is on the list of members
- **THEN** the destination "Members" has `aria-current="page"` and no other destination has it

#### Scenario: Settings entry
- **WHEN** an organizer is on the page "Settings", on the form of a table of settings, on the list of sections or on the form of a section
- **THEN** the destination "Settings", in German "Einstellungen", follows the destination for members and is the current one

#### Scenario: Same destinations in both forms
- **WHEN** an organizer opens the page of a project at 1280 px, and once more at 390 px with the dialog "Menu" open
- **THEN** both show "Gatherings", "Members" and "Settings" in this order with "Gatherings" as the current destination

#### Scenario: Unknown address
- **WHEN** a signed-in organizer opens `/no/such/page`, `/gatherings/5/no-such-page`, `/members/100/no-such-page` or `/projects`
- **THEN** no destination has `aria-current`

### Requirement: Look and motion of the dialog "Menu"
The dialog "Menu", in German "Menü", SHALL have the surface colour, the backdrop of "Backdrop of a dialog" and an edge of 1 px in the colour of the edge of a control on its right side only, because its other sides lie at the edge of the window. It SHALL slide in and out, and appear and go at once while the operating system asks for reduced motion. A navigation to or from an address that no page has MAY remove it without sliding out.

#### Scenario: Edge and backdrop
- **WHEN** an organizer opens the dialog at 390 px in the light and in the dark colour scheme
- **THEN** black at 50 % covers the page behind it, its right edge is 1 px wide in the colour of the edge of a field and its other sides have none

#### Scenario: Reduced motion
- **WHEN** the operating system asks for reduced motion and an organizer opens and closes the dialog
- **THEN** no animation runs

#### Scenario: Choice on an unknown address
- **WHEN** motion is on and an organizer chooses "Members", in German "Mitglieder", in the dialog on `/no/such/page` at 390 px
- **THEN** the dialog goes, with or without sliding out
- **AND** the main heading "Members" has the focus and the page scrolls

#### Scenario: Step back to an unknown address
- **WHEN** motion is on, an organizer went from `/no/such/page` to the list of members, opens the dialog there at 390 px and steps back in the browser
- **THEN** the dialog goes, with or without sliding out
- **AND** the main heading "This page does not exist" has the focus and the page scrolls

## ADDED Requirements

### Requirement: Page for an unknown address
An address that no page has SHALL show the main heading "This page does not exist", in German "Diese Seite gibt es nicht", and one section with the text "Check the address.", in German "Prüfe die Adresse.", followed by one link. With a valid session the link SHALL be "To the gatherings", in German "Zu den Treffen", and lead to the gathering list. Without one it SHALL be "To the sign-in", in German "Zur Anmeldung", and lead to the sign-in page.

#### Scenario: With a session
- **WHEN** a signed-in organizer opens `/no/such/page` at 1280 px and at 390 px
- **THEN** the main heading stands on the page colour above the section, and the section stands in the narrow column at the left edge of the frame
- **AND** the link "To the gatherings" in the section leads to `/gatherings`

#### Scenario: Without a session
- **WHEN** a person without a session opens `/no/such/page` at 1280 px and at 390 px
- **THEN** the main heading stands inside the only section of the page
- **AND** the link "To the sign-in" in the section leads to `/sign-in`

#### Scenario: German
- **WHEN** a person who reads the client in German opens `/no/such/page`, once with and once without a valid session
- **THEN** the page shows the German form of each text
- **AND** the main heading is "This page does not exist", in German "Diese Seite gibt es nicht", and the text is "Check the address.", in German "Prüfe die Adresse."
- **AND** the link is "To the gatherings", in German "Zu den Treffen", with a session and "To the sign-in", in German "Zur Anmeldung", without one

#### Scenario: Title of the tab
- **WHEN** the operator set no name and someone opens `/no/such/page`
- **THEN** the browser tab reads "This page does not exist · Adunata"

#### Scenario: Automatic check
- **WHEN** axe checks `/no/such/page` with and without a session, at 1280 px and at 390 px, in light and dark
- **THEN** it reports no violation, and the page scrolls only vertically

### Requirement: Focus on the page for an unknown address
Once the page for an unknown address has opened, the focus SHALL stand on its main heading, also when it is the first page that the browser loads.

#### Scenario: First load
- **WHEN** someone opens `/no/such/page` in the address bar, once with and once without a valid session
- **THEN** the main heading has the focus once the page shows

#### Scenario: Change of the page
- **WHEN** an organizer goes from the list of members to `/no/such/page` through the history of the browser
- **THEN** the main heading "This page does not exist" has the focus
