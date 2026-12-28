## MODIFIED Requirements

### Requirement: Account menu
In the organizer area the client SHALL show one account menu after the destinations, at the lower end of the sidebar or of the dialog "Menu", in German "Menü". A line of 1 px in the separator colour SHALL set it apart. Its trigger SHALL fill the width there and show the organizer's first and last name. A long name SHALL wrap and SHALL never be cut. The menu SHALL hold, in this order, a link to the organizer's own member entry, the language choice, a separator and sign-out. It SHALL work with the keyboard alone. A page in the narrow frame SHALL show no account menu, with or without a session.

#### Scenario: Open the menu
- **WHEN** a signed-in organizer named Ada Lovelace opens the account menu
- **THEN** the trigger reads "Ada Lovelace" and the menu shows, in this order, the own member entry, the languages Deutsch and English, a separator and sign-out

#### Scenario: Own member entry
- **WHEN** an organizer chooses the own member entry in the account menu
- **THEN** the client shows the page of that organizer's member entry

#### Scenario: Keyboard only
- **WHEN** an organizer focuses the trigger, opens the menu with Enter, moves to sign-out with the arrow keys and presses Enter
- **THEN** the client signs the organizer out

#### Scenario: Header on a phone
- **WHEN** an organizer named Anna-Katharina Schulze-Bergmann views the sidebar at 1280 px, and the dialog "Menu" at 390 px with the text at 200 %
- **THEN** the trigger shows the whole name on as many lines as it needs, and neither sidebar, dialog nor page scrolls sideways

#### Scenario: No session
- **WHEN** a person without a session views the sign-in page
- **THEN** the page shows no account menu and no sign-out

#### Scenario: Personal link with a session
- **WHEN** a signed-in organizer opens a personal link
- **THEN** the page shows no account menu and no sign-out

### Requirement: Sign-out in the account menu
The client SHALL offer sign-out only as the last entry of the account menu, after a separator, and SHALL not ask for confirmation. A sign-out SHALL end the session, show the sign-in page and clear the data the client cached. When sign-out fails, the client SHALL name the failure directly above the trigger of the account menu, so the message stays visible after the menu closes. A dialog "Menu", in German "Menü", that holds the account menu SHALL stay open then. While that dialog is closed, the header of the narrow form SHALL show the message. The message SHALL stay when the window crosses the width at which the organizer area changes its form.

#### Scenario: Sign out from the menu
- **WHEN** a signed-in organizer opens the account menu and chooses sign-out, once in the sidebar and once in the dialog "Menu"
- **THEN** Adunata ends the session, the client shows the sign-in page, and that page shows no navigation, no account menu, no dialog and no link to the gatherings

#### Scenario: Sign-out not in the navigation row
- **WHEN** a signed-in organizer views any page with the account menu closed
- **THEN** no sign-out control is visible

#### Scenario: Sign-out fails
- **WHEN** an organizer chooses sign-out and the server answers with an error
- **THEN** the menu closes, the organizer stays on the page, "Something went wrong. Try again." stands directly above the trigger and the trigger has the focus

#### Scenario: Sign-out fails in the dialog
- **WHEN** an organizer chooses sign-out in the dialog "Menu", the server answers with an error and the window then widens from 390 px to 1280 px
- **THEN** the dialog stays open with the message until the window widens, and the sidebar then shows the message above its trigger

#### Scenario: Sign-out fails after the dialog was closed
- **WHEN** an organizer chooses sign-out in the dialog "Menu" at 390 px, closes the dialog and the server then answers with an error
- **THEN** the header shows "Something went wrong. Try again." and the button "Menu" keeps the focus

## ADDED Requirements

### Requirement: Account menu inside the window
The open account menu SHALL open upwards, SHALL lie inside the window and SHALL scroll in itself when it is higher than its room. With less than 8rem of room above the trigger, the menu SHALL cover the trigger and use the height of the window except for 0.5rem at the top and at the bottom. The menu SHALL stay inside the window when the sidebar or the dialog scrolls under it. Opening and closing the menu SHALL not scroll the page behind the sidebar. The click or the tap that opens the menu SHALL choose no entry, also where the menu covers the trigger.

#### Scenario: Room above the trigger
- **WHEN** an organizer opens the account menu at 1280 by 800 px
- **THEN** the lower edge of the menu lies above the trigger and the whole menu lies inside the window

#### Scenario: Long page with a bar at its lower edge
- **WHEN** an organizer opens and closes the account menu at 1280 by 800 px on the line-up of a project that is higher than the window
- **THEN** the page keeps its scroll position

#### Scenario: Dialog scrolls under the open menu
- **WHEN** the account menu is open in the dialog with the text at 200 % at 320 by 256 px and the dialog scrolls
- **THEN** each edge of the menu lies inside the window

#### Scenario: Low window and enlarged text
- **WHEN** an organizer opens the account menu with the text at 200 % at 1280 by 500 px, at 844 by 390 px, at 320 by 568 px and at 320 by 256 px
- **THEN** each edge of the menu lies inside the window, the first entry is visible as a whole, and the arrow keys bring every entry into view

#### Scenario: Little room above the trigger
- **WHEN** an organizer opens the account menu at 320 by 256 px with the text at 200 %
- **THEN** the menu covers the trigger and stands 0.5rem from the top and from the bottom of the window

#### Scenario: Click on a trigger that the menu covers
- **WHEN** an organizer clicks the trigger at 320 by 256 px with the text at 200 % and the menu opens under the pointer before the button of the mouse is released
- **THEN** the menu stays open and no entry is chosen

#### Scenario: Tap on a trigger that the menu covers
- **WHEN** an organizer taps the trigger on a touch screen at 320 by 256 px with the text at 200 % and the menu opens under the finger before it is lifted
- **THEN** the menu stays open and no entry is chosen
