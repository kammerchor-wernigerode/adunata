## RENAMED Requirements

- FROM: `### Requirement: Navigation in the header`
- TO: `### Requirement: Navigation of the organizer area`

## MODIFIED Requirements

### Requirement: Width of an area
The area SHALL decide the width of its pages, never the page. The organizer area SHALL have the wide frame of at most 64rem, and every other page the narrow frame of at most 34rem in the middle of the window. Both widths include a margin of 1rem on each side. Heading row, content and footer SHALL share the left edge of the frame, and so SHALL the header of a page without the sidebar. A frame SHALL take its width from the room it stands in and not from the window.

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
The pages `/gatherings`, `/gatherings/<id>`, `/gatherings/<id>/line-up`, `/projects/<id>`, `/projects/<id>/line-up`, `/projects/<id>/members/<memberId>`, `/members`, `/settings` and `/settings/sections` SHALL use the whole frame. Every other page of the organizer area SHALL put its content below the heading row into a narrow column of at most 34rem at the left edge of the frame. The room beside the column SHALL stay empty.

#### Scenario: Form in the narrow column
- **WHEN** an organizer opens the form of a gathering, of a project, of a member, of a section or of a table of settings, the choice of members to invite or the page of one invitation at 1280 px
- **THEN** each section starts at the left edge of the frame, is 34rem wide and has nothing beside it

#### Scenario: List in the whole frame
- **WHEN** an organizer opens the list of members at 1920 px
- **THEN** the card of the list is 62rem wide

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
- **THEN** the page shows "Not Found" in the narrow frame, and the frame stays

#### Scenario: Unknown address
- **WHEN** someone opens an address that no page has, once with and once without a valid session
- **THEN** the page shows "Not Found" in the frame of the organizer area with a session and in the narrow frame without one

### Requirement: Steady frame between pages
The left edge of the content and the top of the main heading SHALL stand at the same place on every page of the organizer area. The overview of a gathering SHALL keep its place line there, with its main heading right below that line. While the next page loads, the frame SHALL stay.

#### Scenario: Change between pages
- **WHEN** an organizer opens the list of members, the form of a member, the page "Settings" and the form of a gathering one after another, at 1280 px and at 390 px
- **THEN** the left edge and the top of the main heading are the same on all four pages within 1 px, and so is the left edge of the name of the ensemble

#### Scenario: Overview of a gathering
- **WHEN** an organizer opens the overview of a gathering at 1280 px and at 390 px
- **THEN** the place line has the left edge and the top that the main heading has on the list of members, within 1 px, and the main heading follows below it at the same left edge

#### Scenario: Next page loads
- **WHEN** an organizer chooses "Members" on the gathering list and the request for the members has not answered yet
- **THEN** sidebar, main area and footer of the frame stay the same elements

### Requirement: Room of the scroll bar
The page SHALL always keep the room of the scroll bar free, on a short page and while a dialog is open too. An open dialog SHALL dim that room like the page.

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

### Requirement: Header
The header SHALL stand on the page colour. In the wide form of the organizer area the sidebar SHALL be the header. The header SHALL show, in the serif typeface, the name of the ensemble when the operator set one and otherwise the name of the product, "Adunata". While the client does not yet know whether a name is set, the header SHALL show neither name. When the request for the name fails, the header SHALL show "Adunata" from the first failure on. The name SHALL be no link. A long name SHALL wrap and SHALL not push the language select of a page without navigation off the row or out of the screen. Beside the button "Menu", in German "Menü", the name SHALL wrap while it has at least 8rem there and SHALL move below the button otherwise.

#### Scenario: Name of the ensemble set
- **WHEN** the operator set the name `Vocal Ensemble Lindenhall` and anyone opens any page
- **THEN** the header shows "Vocal Ensemble Lindenhall" and no "Adunata"

#### Scenario: No name set
- **WHEN** the operator set no name and anyone opens any page
- **THEN** the header shows "Adunata"

#### Scenario: Long name without navigation
- **WHEN** the operator set the name `Project Ensemble for Early Music Elbaue` and a person without a session opens the sign-in page at 320 px
- **THEN** the name wraps, the language select stays in the header and the page scrolls only vertically

#### Scenario: Long name in the organizer area
- **WHEN** the operator set the name `Project Ensemble for Early and New Music in Lindenhall` and an organizer opens the list of members at 1280 px, at 390 px and at 390 px with the text at 200 %
- **THEN** the header shows the whole name, no letter is cut and the page scrolls only vertically

### Requirement: Navigation of the organizer area
The navigation of organizers SHALL show the destinations "Gatherings", "Members" and "Settings", in German "Treffen", "Mitglieder" and "Einstellungen", in this order as links with text and without icons. The sidebar and the dialog "Menu", in German "Menü", SHALL show the same destinations with the same look. Where a requirement names an entry of the header, it SHALL mean the destination in the sidebar or in that dialog. On an address that no page has and that lies under no destination, no destination SHALL be the current one.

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
- **WHEN** a signed-in organizer opens `/no/such/page`
- **THEN** no destination has `aria-current`

## ADDED Requirements

### Requirement: Two forms of the organizer area
The organizer area SHALL have a wide form with a sidebar and a narrow form with a header. The width of the room that the organizer area stands in SHALL decide, never the width of the window. It SHALL be measured in rem, without the scroll bar and with the text size of the page. The area fills the window, so where a requirement of the organizer area names a width of the window, it SHALL mean the width of that room. From 62rem the area SHALL show the wide form, below it the narrow one. The page SHALL paint the form of its real width on the first paint. The page SHALL hold the navigation of only one form at a time.

#### Scenario: Width of the change
- **WHEN** an organizer opens the list of members at 992 px and at 991 px, in a browser whose scroll bar takes no room
- **THEN** the page shows the sidebar and no button "Menu", in German "Menü", at 992 px, and the button and no sidebar at 991 px

#### Scenario: Enlarged text
- **WHEN** an organizer views the list of members at 1280 px and the text grows to 200 %
- **THEN** the page changes to the narrow form without a reload and scrolls only vertically

#### Scenario: Large window with enlarged text
- **WHEN** an organizer opens the list of members at 2560 px with the text at 200 %
- **THEN** the page shows the sidebar

### Requirement: Place of sidebar and frame
Sidebar and frame SHALL stand side by side and form one block of at most 80rem in the middle of the window. The place of the block SHALL depend on the width of the window alone, never on the page.

#### Scenario: Place at different widths
- **WHEN** an organizer opens the list of members, the form of a member and the page of a project at 1280 px, 1440 px, 1920 px and 2560 px, in a browser whose scroll bar takes no room
- **THEN** the sidebar starts at 0 px, 80 px, 320 px and 640 px and the main heading at 272 px, 352 px, 592 px and 912 px, each within 1 px on all three pages

### Requirement: Sidebar
The sidebar SHALL be 16rem wide and as high as the window and SHALL stand on the page colour. From top to bottom it SHALL hold the name of the ensemble, the destinations and, at its lower end, the account menu. It SHALL stay in view while the page scrolls. In a window too low for its content it SHALL scroll as a whole, with the account menu right after the last destination. It SHALL offer no way to fold it, neither a control nor a keyboard shortcut.

#### Scenario: Long page
- **WHEN** an organizer scrolls to the end of a list of members taller than the window at 1280 px
- **THEN** the sidebar keeps its place in the window and shows name, destinations and account menu

#### Scenario: Low window
- **WHEN** an organizer moves with Tab through the sidebar at 1280 by 250 px
- **THEN** each destination and the trigger of the account menu come into view as a whole

#### Scenario: Shortcut of the browser
- **WHEN** an organizer presses Ctrl+B or Cmd+B on a page with the sidebar
- **THEN** the sidebar stays as it is

### Requirement: Edges of the sidebar
A line of 1 px in the separator colour SHALL close the sidebar on the right, and on the left too while the window is wider than 80rem. The sidebar SHALL have no shadow.

#### Scenario: Edges
- **WHEN** an organizer views the sidebar at 1280 px and at 1920 px
- **THEN** it has an edge of 1 px on the right at both widths and one on the left only at 1920 px

### Requirement: Look of a destination
A destination SHALL be a link over the whole width of the sidebar or of the dialog, at least 2.75rem high, with its text at the left. A line of 1 px in the separator colour SHALL separate two destinations. The current destination SHALL have a bar of 3 px in the primary colour over its whole height at its left edge, the selected surface, the weight 600 and an underline of 2 px in the primary colour. Another destination SHALL have the weight 500, the text colour and an underline of 1 px in the colour of the edge of a control.

#### Scenario: Current destination
- **WHEN** an organizer is on the list of members, in the light and in the dark colour scheme
- **THEN** the destination "Members" shows bar, selected surface, weight 600 and underline of 2 px, and the other destinations show none of them

#### Scenario: Forced colours
- **WHEN** the operating system forces its own colours
- **THEN** the current destination still shows its bar, its weight and its thicker underline

### Requirement: Destination under the pointer and with the focus
Under the pointer the underline of a destination that is not the current one SHALL take the text colour, and its surface SHALL stay as it is. A destination runs from edge to edge of the sidebar or of the dialog, so its outline of the focus SHALL lie inside it, in place of the gap outside the control that "Focus indicator" asks for. Between the outline and the bar of the current destination SHALL be 2 px.

#### Scenario: Pointer over another destination
- **WHEN** the pointer rests on "Settings", in German "Einstellungen", on the list of members
- **THEN** its underline has the text colour and its background is the one it had before

#### Scenario: Focus
- **WHEN** an organizer moves the focus with Tab to the current destination and to another one
- **THEN** the whole outline of 2 px lies inside each destination, and at the current one 2 px lie between outline and bar

### Requirement: Header of the narrow form
In the narrow form the header SHALL show the button "Menu", in German "Menü", with an icon and its text, followed by the name of the ensemble. It SHALL show no destination and no account menu. It SHALL scroll away with the page.

#### Scenario: Header on a phone
- **WHEN** an organizer opens the list of members at 390 px and scrolls down by the height of the window
- **THEN** the header showed "Menu" and the name of the ensemble before and is out of view afterwards

### Requirement: Dialog "Menu"
The button "Menu", in German "Menü", SHALL open a dialog of the same name at the left edge of the window. The dialog SHALL be 18rem wide, at most as wide as the window, and as high as the window, and SHALL scroll in itself when its content is higher. From top to bottom it SHALL hold the button "Close", in German "Schließen", with an icon and its text, the destinations and, at its lower end, the account menu.

#### Scenario: Open on a phone
- **WHEN** an organizer presses "Menu" at 390 px and at 768 px
- **THEN** a dialog with the accessible name "Menu" of 288 px stands at the left edge with "Close", the three destinations and the account menu, and black at 50 % covers the page beside it

#### Scenario: Enlarged text on a small phone
- **WHEN** an organizer opens the dialog at 320 px with the text at 200 %
- **THEN** the dialog is no wider than the window, scrolls only vertically and every entry can be reached

#### Scenario: Content Security Policy
- **WHEN** an organizer opens the dialog, opens and closes the account menu in it and closes the dialog, on a page served with the policy of Adunata
- **THEN** the page fires no `securitypolicyviolation` event

### Requirement: Look and motion of the dialog "Menu"
The dialog "Menu", in German "Menü", SHALL have the surface colour, the backdrop of "Backdrop of a dialog" and an edge of 1 px in the colour of the edge of a control on its right side only, because its other sides lie at the edge of the window. It SHALL slide in and out, and appear and go at once while the operating system asks for reduced motion.

#### Scenario: Edge and backdrop
- **WHEN** an organizer opens the dialog at 390 px in the light and in the dark colour scheme
- **THEN** black at 50 % covers the page behind it, its right edge is 1 px wide in the colour of the edge of a field and its other sides have none

#### Scenario: Reduced motion
- **WHEN** the operating system asks for reduced motion and an organizer opens and closes the dialog
- **THEN** no animation runs

### Requirement: Closing the dialog "Menu"
"Close", in German "Schließen", Escape, a press beside the dialog and every navigation SHALL close the dialog. A navigation is the choice of a destination, also of the page already shown, the choice of the own member entry, a step back or forward in the browser, also to the page still shown while another one loads, and the change to the sign-in page. A window that reaches 62rem SHALL close it too. The dialog SHALL also close when a page that was still loading as it opened arrives. A press or a key on the dialog or on the account menu in it SHALL choose nothing while the dialog slides out. A page that loads its data again without a navigation SHALL leave it open, and so SHALL the choice of a language. The page behind SHALL stay locked until the dialog is gone, so until then neither a press nor Tab reaches it and it does not scroll.

#### Scenario: Choose a destination
- **WHEN** an organizer chooses "Members", in German "Mitglieder", in the dialog on the gathering list
- **THEN** the dialog closes and the list of members opens

#### Scenario: Escape with the account menu open
- **WHEN** an organizer opens the account menu in the dialog and presses Escape twice
- **THEN** the first press closes the account menu alone and the second one the dialog

#### Scenario: Page loads again behind the dialog
- **WHEN** an organizer chooses "Try again" on a page that failed to load and opens the dialog before the answer arrives
- **THEN** the page shows its content and the dialog stays open

#### Scenario: Dialog opened again while the chosen page loads
- **WHEN** an organizer chooses "Members" in the dialog on the gathering list, opens the dialog again before the list of members has loaded and the list then loads
- **THEN** the dialog closes and the main heading of the list of members has the focus

#### Scenario: Step back while the chosen page loads
- **WHEN** an organizer chooses "Members" in the dialog on the gathering list, opens the dialog again before the list of members has loaded and steps back in the browser
- **THEN** the dialog closes, the gathering list stays and "Menu" has the focus

#### Scenario: Same page without its filter
- **WHEN** an organizer chooses "Members" in the dialog on the list of members with a chosen section, opens the dialog again before the page has loaded and the page then loads
- **THEN** the dialog closes and "Menu" has the focus

#### Scenario: Press on the closing dialog
- **WHEN** motion is on, an organizer closes the dialog and presses a destination in it while it slides out
- **THEN** the page stays the same

#### Scenario: Enter in the closing dialog
- **WHEN** motion is on, a destination has the focus and an organizer presses Escape and then Enter while the dialog slides out
- **THEN** the page stays the same and "Menu" has the focus once the dialog is gone

#### Scenario: Press on the account menu in the closing dialog
- **WHEN** motion is on, the account menu is open in the dialog, an organizer steps back in the browser and presses "Sign out", in German "Abmelden", while the dialog slides out
- **THEN** the session stays

#### Scenario: Language whose texts still load
- **WHEN** an organizer chooses "Deutsch" in the dialog and the German texts take a while to load
- **THEN** the dialog stays open, the trigger of the account menu keeps the focus, and the texts turn German once they have loaded

#### Scenario: Page behind the closing dialog
- **WHEN** motion is on, an organizer presses "Close" and then presses Tab while the dialog slides out
- **THEN** the focus stays in the dialog, and the computed `overflow` of `body` is `hidden` until the dialog is gone

#### Scenario: Session ends
- **WHEN** the dialog is open and a request shows that the session has ended
- **THEN** the sign-in page opens without the dialog and scrolls again

### Requirement: Focus around the dialog "Menu"
When the dialog opens, the focus SHALL go to "Close", in German "Schließen", and Tab SHALL stay in the dialog. When the dialog is gone, the focus SHALL return to "Menu", in German "Menü". After a navigation to another page it SHALL go instead to the element that every change of the page focuses, once the page has loaded and the dialog is gone.

#### Scenario: Close without a navigation
- **WHEN** an organizer opens the dialog and closes it with "Close", with Escape or with a press beside it
- **THEN** "Menu" has the focus

#### Scenario: Another page
- **WHEN** an organizer chooses "Members" in the dialog on the gathering list, once with an answer of the server before the dialog is gone and once with an answer after it
- **THEN** both times the main heading of the list of members has the focus in the end, and "Menu" never gets it

#### Scenario: Page already shown
- **WHEN** an organizer chooses "Members" in the dialog on the list of members
- **THEN** the dialog closes and "Menu" has the focus

### Requirement: Focus when the form changes
When the window reaches 62rem while the dialog "Menu", in German "Menü", is open, the focus SHALL go to the current destination of the sidebar, or to the first destination when none is current. The same SHALL hold when the button "Menu" has the focus. When the window gets narrower than 62rem while the focus is in the sidebar, it SHALL go to the button "Menu". A focus elsewhere on the page SHALL stay where it is, and the page SHALL keep what a person entered.

#### Scenario: Window widens
- **WHEN** the dialog is open on the list of members at 768 px and the window widens to 1280 px
- **THEN** the dialog is gone and the destination "Members" of the sidebar has the focus

#### Scenario: Window widens with the focus on "Menu"
- **WHEN** the button "Menu" has the focus on the list of members at 768 px and the window widens to 1280 px
- **THEN** the destination "Members" of the sidebar has the focus

#### Scenario: Window narrows
- **WHEN** a destination of the sidebar or the trigger of the account menu has the focus at 1280 px and the window narrows to 768 px
- **THEN** the button "Menu" has the focus

#### Scenario: Form in use
- **WHEN** an organizer types a first name into the form of a new member at 1280 px and the window narrows to 768 px
- **THEN** the field keeps the focus and its text

### Requirement: Landmarks and order of the focus
A page of the organizer area SHALL have one banner, one main area and, with a legal link, one footer. In the wide form the banner SHALL be the whole sidebar with the navigation "Main navigation", in German "Hauptnavigation", in it. In the narrow form that navigation SHALL be in the dialog. The destinations SHALL be links in a list. Tab SHALL reach the destinations, the account menu and then the content in the wide form, and "Menu", in German "Menü", and then the content in the narrow form.

#### Scenario: Wide form
- **WHEN** an organizer presses Tab repeatedly from the start of the list of members at 1280 px
- **THEN** the focus goes to "Gatherings", "Members", "Settings", the trigger of the account menu and then to the first control of the main area

#### Scenario: Narrow form
- **WHEN** an organizer presses Tab repeatedly from the start of the list of members at 390 px
- **THEN** the focus goes to "Menu" and then to the first control of the main area

#### Scenario: Automatic check
- **WHEN** axe checks the list of members at 1280 px, at 390 px and at 390 px with the dialog open
- **THEN** it reports no violation

### Requirement: Link to the gatherings outside the organizer area
A page in the narrow frame SHALL show neither sidebar nor navigation nor account menu. With a valid session its header SHALL show the link "To the gatherings", in German "Zu den Treffen", before the language select. Without a valid session, and while the session is unknown, it SHALL not show the link.

#### Scenario: Response page with a session
- **WHEN** a signed-in organizer opens a personal link at 1280 px and at 390 px
- **THEN** the header shows the name of the ensemble, "To the gatherings" and the language select, and the link opens the gathering list

#### Scenario: Response page without a session
- **WHEN** a member without a session opens a personal link
- **THEN** the header shows the name of the ensemble and the language select and no link
