# user-interface Specification

## Purpose
Rules for the look and the behaviour that every page of Adunata shares, and the shared blocks that show the days of a gathering, a period of presence, an alert, a choice and a status. The specifications of the other capabilities say what each page shows.

## Requirements

### Requirement: Colour roles
Every page SHALL take its colours from one set of roles: page, surface, text, soft text, separator, edge of a control, primary, text on primary and selected surface. Each role SHALL have a value for the light and for the dark colour scheme. No page SHALL use an accent colour.

#### Scenario: Dark colour scheme
- **WHEN** the operating system asks for the dark colour scheme
- **THEN** every role takes its dark value and text on the surface reaches a contrast of at least 4.5:1

### Requirement: Primary colour
The primary colour SHALL be the only colour of controls. It SHALL mark the main action, a chosen option, the current entry of the navigation, presence, the sign of an accepted invitation and the bar that runs down while a deletion can be withdrawn. The selected surface SHALL derive from the primary colour.

#### Scenario: Main action
- **WHEN** a page offers a main action
- **THEN** exactly one button of the view is filled with the primary colour and every other button has the surface colour and an edge

#### Scenario: Brand colour of an instance
- **WHEN** the value of the primary role changes
- **THEN** the main action, chosen options, the current entry of the navigation, presence bars, the sign of an accepted invitation and the bar of a deletion that can be withdrawn follow it, and no other value needs a change

### Requirement: Alert colours
Error, warning and success SHALL each have a colour and a soft surface in both colour schemes. Each sign in an alert colour SHALL reach a contrast of at least 3:1 against the surface it sits on. Text on a soft surface SHALL reach at least 4.5:1.

#### Scenario: Sign on its surface
- **WHEN** a warning alert shows in the dark colour scheme
- **THEN** its sign reaches a contrast of at least 3:1 against the soft surface of the alert

### Requirement: Places of an alert colour
An alert colour SHALL appear only on the surface and the edge of an alert, on the edge of a field with an error and on a sign. A sign stands in an alert, before the message of a field or before a short statement inside a row. A button, a chip, a tag, a chosen option, the focus indicator and text SHALL never carry an alert colour.

#### Scenario: Alert with an action
- **WHEN** a warning alert holds a button
- **THEN** the sign, the surface and the edge carry the warning colour, the statement has the text colour and the button looks like every other secondary button

#### Scenario: Statement inside a row
- **WHEN** a row of a list states that a mail failed and offers to send it again
- **THEN** only the sign before the statement carries the warning colour, and the statement and the button do not

#### Scenario: Error outside a field
- **WHEN** a page reports that an action failed
- **THEN** the message has the text colour

#### Scenario: Field with an error
- **WHEN** a form marks a field as invalid
- **THEN** the field has an edge in the error colour, and the message below it has a sign in the error colour and the text colour

#### Scenario: Deleting
- **WHEN** a page offers an action that deletes something
- **THEN** its button carries no alert colour

### Requirement: Signs of alerts
Each kind of alert SHALL have a sign of its own shape, so that the kinds differ without colour. An error SHALL show an exclamation mark in a circle, a warning a triangle and a success a check mark in a circle. A screen reader SHALL not read the sign.

#### Scenario: Greyscale
- **WHEN** an error and a warning stand on the same page and someone sees no colour
- **THEN** the circle and the triangle tell them apart

### Requirement: Typefaces
Headings, the place of a gathering and the numbers of the day strip and of a tally SHALL use the serif typeface. Every other text SHALL use the sans-serif typeface. The place of a gathering SHALL be italic.

#### Scenario: Place of a gathering
- **WHEN** a member opens the response page
- **THEN** the place of the gathering is set in the italic serif typeface

### Requirement: Type
Body text SHALL have the weight 400, buttons, links and names 500, and labels, headings of fields and the main action 600. Headings SHALL have the weight 650. No text SHALL be heavier than 650, except in a mail: there the heading and the numbers of the day strip SHALL use Georgia, the serif font of the device, at the weight 700, because it has no weight between 400 and 700.

#### Scenario: Bold markup
- **WHEN** a text marks a word as strong
- **THEN** the word has the weight 600

#### Scenario: Heading of a mail
- **WHEN** someone reads the HTML part of an invitation mail
- **THEN** its heading and the numbers of its day strip are set in Georgia at the weight 700, and no other text of the mail is heavier than 600

### Requirement: Size of text
Body text SHALL be 1rem. No text SHALL be smaller than 0.875rem, except the labels of the days above a presence bar and the hint for a keyboard shortcut, which SHALL be 0.75rem.

#### Scenario: Day labels
- **WHEN** a presence bar shows labels for its days
- **THEN** the labels are 0.75rem

#### Scenario: Details of a row
- **WHEN** a row of a list shows details below a name
- **THEN** the details are 0.875rem

### Requirement: Plain lettering
No text SHALL be set in capitals or with widened letter spacing, and no text SHALL use a monospace typeface. A label SHALL stand above or beside content only when it names something the content does not say itself.

#### Scenario: Label of a filter group
- **WHEN** a page labels a group of chips
- **THEN** the label is written like a sentence, in the sans-serif typeface with normal letter spacing

### Requirement: Motion
Motion SHALL only answer an action of the person, such as opening a menu or expanding a block. Nothing SHALL move when a page loads or scrolls. While the operating system asks for reduced motion, no block SHALL animate, and whatever the motion showed SHALL still be readable.

#### Scenario: Page load
- **WHEN** a page appears
- **THEN** no section fades, slides or scales in

#### Scenario: Reduced motion
- **WHEN** the operating system asks for reduced motion and someone opens the account menu
- **THEN** the menu appears without an animation

### Requirement: Edges and corners
An edge SHALL be 1 px wide. A control SHALL have an edge in the colour for controls, and a separator or a card an edge in the separator colour. A control SHALL have a corner radius of 0.5rem, a card exactly 0.75rem, and a chip or a tag a fully rounded end. An entry of the places field SHALL have a corner radius of 0.4rem instead. Two edges SHALL be wider: a field with an error has 2 px, and a chosen option has 3 px while the operating system forces its own colours.

#### Scenario: Chosen option under forced colours
- **WHEN** the operating system forces its own colours and an option is chosen
- **THEN** the option has an edge of 3 px in the highlight colour of the system and the other options have 1 px

#### Scenario: Entry of the places field
- **WHEN** someone reads `client/src/routes/_organizer/gatherings/-components/PlacesField.tsx`
- **THEN** an entry of the field has the class `rounded-md`, which the theme resolves to 0.4rem

### Requirement: Flat surfaces
Nothing SHALL use a shadow or a blur, and no gradient SHALL decorate a surface. A pattern that carries a meaning, such as the hatching of a tentative period or the dividers between days, is no decoration. A layer that floats above the page, such as a menu, SHALL set itself apart by its edge.

#### Scenario: Open menu
- **WHEN** an organizer opens the account menu
- **THEN** the menu has an edge of 1 px and casts no shadow

### Requirement: Line styles
A solid line SHALL mean valid. A dashed line SHALL mean cancelled or inactive and nothing else. A hatched fill SHALL mean tentative. A control that is disabled SHALL keep a solid edge and show its text in the soft text colour.

#### Scenario: Cancelled gathering
- **WHEN** a page shows the day strip of a cancelled gathering
- **THEN** the strip has a dashed edge and each weekday and number is struck through

#### Scenario: Disabled button
- **WHEN** a button is disabled
- **THEN** its edge is solid

### Requirement: Focus indicator
A control that has keyboard focus SHALL show an outline of 2 px in the text colour with a gap of 2 px to the control. The outline SHALL never share a line with the edge of a chosen option or of a field with an error.

#### Scenario: Focus on a chosen option
- **WHEN** a chosen option has keyboard focus
- **THEN** its edge in the primary colour and the outline in the text colour are two separate lines

### Requirement: Size of controls
A button, a field and an option of a choice group SHALL be at least 2.75rem high. A chip SHALL be at least 2.5rem high. A button inside a row of a list or inside an alert SHALL be at least 2rem high. A button inside an entry of the field of the places SHALL be at least 2rem high and wide, and at least 2.75rem on a device with a coarse pointer.

#### Scenario: Button on a phone
- **WHEN** a member taps a button on a phone
- **THEN** the button is at least 2.75rem high

#### Scenario: Remove a place on a phone
- **WHEN** an organizer opens the form of a gathering on a device with a coarse pointer
- **THEN** the button that removes a place is at least 2.75rem high and wide

### Requirement: Spacing
Content SHALL keep 1rem from the edge of the screen. A card SHALL have a padding of 1.25rem and a section that runs edge to edge a padding of 1rem. Two cards SHALL stand 1rem apart, and the band between two sections that run edge to edge SHALL be 0.5rem high. The main heading SHALL stand 1rem above the first section. Two fields of a form SHALL stand 1rem apart, also when fields that share a line on a wide page stack on a narrow one. Two options of a choice group SHALL stand 0.5rem apart.

#### Scenario: Stacked fields
- **WHEN** two fields that share a line on a wide page stand below each other on a phone
- **THEN** the second field stands 1rem below the first

#### Scenario: Heading above a form
- **WHEN** an organizer opens the form of a member
- **THEN** the main heading stands 1rem above the first section

### Requirement: Two page widths
Every page SHALL have one of two widths. The reading width SHALL serve pages that people read or fill in and SHALL keep a line of body text at 75 characters or fewer. The listing width SHALL serve pages with a list and SHALL give a row with a name, a status, a presence bar of 14 days and details room for each. The header SHALL have the width of the page below it.

#### Scenario: Response page on a wide screen
- **WHEN** a member opens the response page on a screen 1280 px wide
- **THEN** the content and the header share the reading width and stand in the middle

#### Scenario: List of members on a wide screen
- **WHEN** an organizer opens the list of members on a screen 1280 px wide
- **THEN** the content and the header share the listing width

### Requirement: Widths inside a page
A block of running text on a page of the listing width SHALL keep to the reading width. A field for a short value, such as a search, SHALL be at most as wide as a named field width. A width SHALL be stated as a number only in the one place that defines the named widths. Pages and blocks SHALL refer to a width by its name.

#### Scenario: Description on a listing page
- **WHEN** an organizer reads the description of a gathering above its overview on a screen 1280 px wide
- **THEN** no line of the description is longer than the reading width

#### Scenario: Search field
- **WHEN** an organizer opens the list of members on a screen 1280 px wide
- **THEN** the search field is narrower than the list

### Requirement: Sections reach the edge on a narrow screen
A section SHALL run from edge to edge of the screen, without side edges and without rounded corners, while its page is narrower than the reading width on a page of that width, or narrower than a list needs for columns on a page of the listing width. A band in the page colour SHALL separate two such sections. On a wider page a section SHALL be a card. Controls that act on a list, such as search, filters and sorting, SHALL stand on the page colour.

#### Scenario: Phone
- **WHEN** a member opens the response page on a phone 390 px wide
- **THEN** each section spans the whole width, has no rounded corners and keeps its content 1rem from the edge

#### Scenario: Reading page between phone and desktop
- **WHEN** someone opens a page of the reading width on a screen 600 px wide
- **THEN** each section is a card with four edges

### Requirement: Columns follow the width of the list
A list SHALL show its rows in columns when the list itself is wide enough for the narrowest form of every column, and stacked otherwise. The width of the screen SHALL not decide it.

#### Scenario: List in a narrow container
- **WHEN** a list sits in a container narrower than its columns need, on a screen of any width
- **THEN** its rows are stacked

#### Scenario: Enlarged text
- **WHEN** someone reads a list on a phone 390 px wide with the text enlarged to 200 %
- **THEN** the page scrolls only vertically

### Requirement: Day strip
The day strip SHALL show the days of a gathering as one cell per day with the weekday and the day of the month. When the gathering lasts more than 7 days, or lasts several days and a cell would be narrower than 2.5rem, the strip SHALL instead show three cells of equal width: the first day, the number of days and the last day. A screen reader SHALL read the strip as one image named with the full date or date range.

#### Scenario: One day
- **WHEN** a gathering lasts one day
- **THEN** the strip shows one cell

#### Scenario: Seven days
- **WHEN** a gathering lasts 7 days, the strip is 358 px wide and the text has its default size of 16 px
- **THEN** the strip shows seven cells

#### Scenario: Eight days and more
- **WHEN** a gathering lasts 8, 14 or 30 days
- **THEN** the strip shows the first day, the number of days and the last day

#### Scenario: Seven days with enlarged text
- **WHEN** a gathering lasts 7 days and the strip is 288 px wide with the text enlarged to 200 %
- **THEN** the strip shows the first day, the number of days and the last day, and no cell leaves the strip

### Requirement: Day strip in a mail
In a mail, which cannot measure its width, the day strip SHALL switch to three cells by the number of days alone, every cell SHALL have the same width, the numbers SHALL not wrap, and the full date SHALL stand as text below the strip, which a screen reader then skips.

#### Scenario: Seven days in a mail at 320 px
- **WHEN** a mail client 320 px wide shows the invitation mail of a gathering of 7 days
- **THEN** the strip shows seven cells of the same width, each number stays on one line and the mail does not scroll sideways

#### Scenario: Fourteen days in a mail
- **WHEN** Adunata invites a member whose language is German to a gathering from Monday 5 to Sunday 18 July 2027
- **THEN** the strip of the HTML part shows three cells of the same width with the German "Mo 5.", "14 Tage" and "So 18.", and the line below reads the German "Montag, 5. bis Sonntag, 18. Juli 2027"
- **AND** for a member whose language is English the cells read "Mon 5", "14 days" and "Sun 18" and the line below "Monday, July 5 to Sunday, July 18, 2027"

#### Scenario: Full date in a mail
- **WHEN** Adunata queues a mail about a gathering of one day, of several days within a month, across two months or across two years
- **THEN** the line below the strip reads "Friday, March 12, 2027", "Friday, March 12 to Sunday, March 14, 2027", "Friday, April 30 to Sunday, May 2, 2027" or "Thursday, December 30, 2027 to Sunday, January 2, 2028", in German "Freitag, 12. März 2027", "Freitag, 12. bis Sonntag, 14. März 2027", "Freitag, 30. April bis Sonntag, 2. Mai 2027" or "Donnerstag, 30. Dezember 2027 bis Sonntag, 2. Januar 2028"

#### Scenario: Screen reader in a mail
- **WHEN** a screen reader reads the HTML part of a mail about a gathering
- **THEN** it announces no table for the strip and reads the full date once

### Requirement: Presence bar
The presence bar SHALL show a period of presence on a line that is divided into the days of the gathering, whatever their number. A firm period SHALL be filled with the primary colour and a tentative period hatched. A screen reader SHALL read the bar as one image named with the period. While the operating system forces its own colours, the bar SHALL stay visible in the text colour of the system.

#### Scenario: Part of a gathering
- **WHEN** a member comes from the evening of the first day to the afternoon of the last day of a gathering of 3 days
- **THEN** the bar starts in the first third and ends in the last third

#### Scenario: Tentative
- **WHEN** a member accepted tentatively
- **THEN** the bar is hatched

#### Scenario: Forced colours
- **WHEN** the operating system forces its own colours
- **THEN** a firm bar is filled with the text colour of the system

### Requirement: Labels of the days above presence bars
Labels above a presence bar SHALL name each day by its weekday when the gathering lasts up to 7 days. For a longer gathering they SHALL name the first day, each Monday and the last day by the day of the month. The first and the last label SHALL always show, and a Monday SHALL drop out when its label would touch a label that shows. Each label SHALL stand centred above its day, also for a gathering of one day.

#### Scenario: One day
- **WHEN** a gathering lasts one Saturday
- **THEN** the label of the Saturday stands centred above the bar

#### Scenario: Fourteen days
- **WHEN** a gathering lasts from Monday, 5 July to Sunday, 18 July
- **THEN** the labels read "5.", "12." and "18." in the German interface and "5", "12" and "18" in the English interface

#### Scenario: Thirty days
- **WHEN** a gathering lasts 30 days and the bar is 10.5rem wide
- **THEN** the first and the last day are named and no two labels overlap

### Requirement: Period in words
A period of presence in words SHALL name each moment by weekday and time when the gathering lasts up to 7 days. For a longer gathering it SHALL also name the day and the month, because a weekday then occurs more than once. A period that covers the whole gathering SHALL read as the whole gathering.

#### Scenario: Three days
- **WHEN** a member of a gathering of 3 days comes from Friday 18:00 to Sunday 15:00
- **THEN** the German interface reads "Fr., 18:00 bis So., 15:00", and the English interface "Fri 18:00 to Sun 15:00"

#### Scenario: Fourteen days
- **WHEN** a member of a gathering of 14 days comes from Sunday, 11 July 10:00 to Friday, 16 July 18:00
- **THEN** the German interface reads "So., 11. Juli, 10:00 bis Fr., 16. Juli, 18:00", and the English interface "Sun, July 11, 10:00 to Fri, July 16, 18:00"

### Requirement: Alert
An alert SHALL be of the kind error, warning or success. It SHALL show its sign, a soft surface in its colour, an edge of 1 px in its colour and its text in the text colour. An alert SHALL stand in the flow of the page. A success that follows an action SHALL be announced politely and an error assertively. An alert that is present when the page loads SHALL not be announced as a change. A toast SHALL never be the only confirmation of a saved change.

#### Scenario: Saved
- **WHEN** an organizer saves a gathering and goes on to add another
- **THEN** a success alert with a check mark in a circle names the saved gathering above the form, and a screen reader announces it without interrupting

#### Scenario: Alert on a loaded page
- **WHEN** a page shows a warning alert from the moment it loads
- **THEN** the alert carries no live role

### Requirement: Choice group
A choice group SHALL offer the options of one question as buttons of equal width, of which one is chosen. A chosen option SHALL show the selected surface, an edge in the primary colour, a bar of 3 px in the primary colour at its bottom and a check mark, unless the option carries a sign of its own. The options SHALL wrap to further lines before a label is cut off. A screen reader SHALL read the group as a radio group named by its question, and the arrow keys SHALL move the choice.

#### Scenario: Chosen option without colour
- **WHEN** someone who sees no colour looks at a choice group
- **THEN** the bar and the check mark show which option is chosen

#### Scenario: Keyboard
- **WHEN** an option has keyboard focus and someone presses the right arrow key
- **THEN** the next option is chosen and has focus

#### Scenario: Enlarged text
- **WHEN** three options stand in a group 358 px wide with the text enlarged to 200 %
- **THEN** the options wrap and every label is complete

### Requirement: Chips
A chip SHALL be a fully rounded control that filters a list. A chosen chip SHALL show the selected surface, an edge in the primary colour and a check mark before its label. Chips of which exactly one is chosen SHALL form a radio group. Chips that switch on and off independently SHALL each report whether they are pressed. A screen reader SHALL not read the check mark.

#### Scenario: Filter by one status
- **WHEN** an organizer chooses the chip of a status
- **THEN** the chip shows a check mark and the chip chosen before loses it

#### Scenario: Name of a chip
- **WHEN** a screen reader reads a chosen chip labelled "All 14"
- **THEN** it reads "All 14" and that the chip is chosen

### Requirement: Status signs
Each status of an invitation SHALL have a round sign next to its word: a check mark on the primary colour for accepted, a question mark for tentative, a cross for declined and an empty circle for pending. The sign SHALL never stand without the word, and a screen reader SHALL read only the word.

#### Scenario: Row of a list
- **WHEN** a list shows a member who accepted tentatively
- **THEN** the row shows the question mark in a circle and the word for the status

### Requirement: Links
A link on a page SHALL have the text colour, the weight 500 and an underline. A link on a page SHALL never be told apart by colour alone. A link in a mail SHALL follow "Colour scheme of the HTML part" of `mail-delivery` instead and keep the weight of body text.

#### Scenario: Name in a list
- **WHEN** a list shows the name of a member as a link
- **THEN** the name has the text colour and an underline

#### Scenario: Link in a mail
- **WHEN** someone reads the style element of a framed mail
- **THEN** no rule sets a weight for a link other than the button

### Requirement: Icon buttons
A button that shows only an icon SHALL have an accessible name that says what it does and, in a list, for whom.

#### Scenario: Copy a mail address
- **WHEN** a screen reader reads the copy button in the row of a member
- **THEN** it reads what the button copies and the name of the member

### Requirement: Header
The header SHALL stand on the page colour and show, in the serif typeface, the name of the ensemble when the operator set one and otherwise the name of the product, "Adunata". While the client does not yet know whether a name is set, the header SHALL show neither name. When the request for the name fails, the header SHALL show "Adunata" from the first failure on. A long name SHALL wrap and SHALL not push the language select of a page without navigation off the row or out of the screen.

#### Scenario: Name of the ensemble set
- **WHEN** the operator set the name `Vocal Ensemble Lindenhall` and anyone opens any page
- **THEN** the header shows "Vocal Ensemble Lindenhall" and no "Adunata"

#### Scenario: No name set
- **WHEN** the operator set no name and anyone opens any page
- **THEN** the header shows "Adunata" as today

#### Scenario: Long name without navigation
- **WHEN** the operator set the name `Project Ensemble for Early Music Elbaue` and a person without a session opens the sign-in page at 320 px
- **THEN** the name wraps, the language select stays in the header and the page scrolls only vertically

### Requirement: Navigation in the header
The navigation of organizers SHALL show the entries "Gatherings", "Members" and "Settings", in German "Treffen", "Mitglieder" and "Einstellungen", in this order. The current entry of the navigation SHALL have the weight 600 and an underline of 2 px in the primary colour. The entries SHALL wrap to a further line before they leave the screen.

#### Scenario: Current entry
- **WHEN** an organizer is on the list of members
- **THEN** the entry for members is heavier than the others and underlined in the primary colour

#### Scenario: Settings entry
- **WHEN** an organizer is on the list of sections, on the form of a new section or on the form of an existing section
- **THEN** the entry "Settings", in German "Einstellungen", follows the entry for members and is the current entry

### Requirement: Page about one gathering
A page or a mail about one gathering SHALL show, in this order, the place of the gathering in italics, its title and its day strip. The response page, the overview of a gathering and the mails about a gathering are such pages. The form of a gathering SHALL instead show title and places as fields and the day strip of the chosen days below the fields of the first and the last day.

#### Scenario: Response page
- **WHEN** a member opens the personal link of a gathering at Kloster Drübeck in March 2027
- **THEN** the first section shows "Kloster Drübeck, March 2027", in German "Kloster Drübeck, März 2027", in italics, then the title of the gathering and then its day strip

#### Scenario: Cancelled gathering
- **WHEN** a member opens the personal link of a cancelled gathering
- **THEN** the page still shows the place, the title and the day strip, with a dashed edge on the strip

#### Scenario: Form of a gathering
- **WHEN** an organizer edits a gathering of 3 days
- **THEN** the form shows no italic line of the place, and the day strip with three cells stands below the fields of the first and the last day

### Requirement: Place of the main heading
A page without navigation SHALL carry its main heading inside its first section. A page with navigation SHALL carry its main heading on the page colour above its first section.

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
- **WHEN** a page without navigation fails to load
- **THEN** the heading "The page is not loading right now", in German "Die Seite lädt gerade nicht", stands inside the only section of the error page

#### Scenario: Error page with navigation
- **WHEN** a page of a signed-in organizer fails to load
- **THEN** the heading "The page is not loading right now", in German "Die Seite lädt gerade nicht", stands on the page colour above the section with the text and the button

### Requirement: Tally bar
A tally bar SHALL show the shares of accepted, tentative and declined invitations of a total as segments in this order, with a gap of 2 px between segments. Accepted SHALL be filled, tentative hatched diagonally and declined dashed vertically, so that the shape tells them apart without colour. The bar SHALL be hidden from screen readers, because text next to it carries the numbers.

#### Scenario: Shapes
- **WHEN** a tally bar shows 5 accepted, 2 tentative and 2 declined of 14
- **THEN** it shows a filled, a hatched and a dashed segment of 5/14, 2/14 and 2/14 of its width, separated by gaps

#### Scenario: Screen reader
- **WHEN** a screen reader reads a page with a tally bar
- **THEN** it skips the bar, because the bar carries `aria-hidden="true"`

### Requirement: Contrast of the tally bar
Each segment of a tally bar SHALL reach a contrast of at least 3:1 against its background in both colour schemes. In forced colours the segments SHALL use `CanvasText` and a hatched or dashed segment SHALL get an edge.

#### Scenario: Contrast
- **WHEN** the end-to-end test of contrast measures each segment in light and dark
- **THEN** each segment reaches at least 3:1 against the surface behind it

### Requirement: Search field
A search field SHALL show a magnifier or a visible label, an accessible name and a placeholder that reaches the contrast of muted text in both colour schemes. On a page with a pointer and a wide container it SHALL show the hint of its shortcut, "⌘ K" on macOS and "Ctrl K", in German "Strg K", elsewhere. The shortcut SHALL focus the field. A screen reader SHALL not read the hint.

#### Scenario: Shortcut
- **WHEN** someone on Windows presses Ctrl and K on a page with a search field
- **THEN** the field has the focus and the browser does not open its own search

#### Scenario: Hint on macOS
- **WHEN** someone on macOS views a search field in a wide container
- **THEN** the field shows the hint "⌘ K"

### Requirement: Empty list after filter or search
A list that a filter or a search leaves empty SHALL name the cause, the search term and that filters apply, and offer one button that resets both. The message SHALL keep the inset of the rest of the page.

#### Scenario: Search finds nobody
- **WHEN** an organizer searches the overview for "xyz" and nobody matches
- **THEN** the list reads "Nobody matches the search “xyz”.", in German "Niemand passt auf die Suche „xyz“.", and offers "Reset search and filters", in German "Suche und Filter zurücksetzen"

#### Scenario: Reset
- **WHEN** the organizer chooses "Reset search and filters", in German "Suche und Filter zurücksetzen"
- **THEN** the search is empty, every filter is off and the list shows every row

### Requirement: First line of a stacked row
A stacked row of a list SHALL show the name and the status on its first line. A status that does not fit SHALL wrap or move below the name and never leave the row.

#### Scenario: Long status at 200 %
- **WHEN** a row of a tentative member stacks at 390 px with the text enlarged to 200 %
- **THEN** the label "Tentative", in German "Vorläufig zugesagt", stays complete within the row and the page scrolls only vertically

### Requirement: Names and totals without stand-ins
No avatar or circle with initials SHALL stand in for or next to a name. No row of equally weighted number cards SHALL sum up a page. A page SHALL sum up with a count, a tally bar or sentences instead.

#### Scenario: Overview of a gathering
- **WHEN** an organizer opens the overview of a gathering
- **THEN** the page shows no initials and no grid of equal number cards

### Requirement: Date block
A list of gatherings SHALL start each row with a date block that shows the abbreviated month above and the day or days large below it, in the language of the interface. A span within one month SHALL show "Mar" over "12–14", in German "Mär" over "12.–14.". A span across two months SHALL show "Nov–Dec" over "29–1", in German "Nov–Dez" over "29.–1.". A block that shows a span SHALL have an accessible name that says the span in words.

#### Scenario: One day
- **WHEN** a gathering lasts only 19 June
- **THEN** its block shows "Jun" over "19", in German "Jun" over "19."

#### Scenario: Seven days
- **WHEN** a gathering runs from 5 to 11 July
- **THEN** its block shows "Jul" over "5–11" and a screen reader reads "July 5 to 11", in German "Jul" over "5.–11." and "5. bis 11. Juli"

#### Scenario: Two months
- **WHEN** a gathering runs from 29 November to 1 December
- **THEN** its block shows "Nov–Dec" over "29–1" and a screen reader reads "November 29 to December 1", in German "Nov–Dez" over "29.–1." and "29. November bis 1. Dezember"

### Requirement: Paging of a list
A list that pages SHALL show below it a navigation named "Pages", in German "Seiten", with "Previous", in German "Zurück", the text "Page N of M", in German "Seite N von M", and "Next", in German "Weiter", and SHALL hide it when there is only one page. "Previous", in German "Zurück", SHALL be disabled on the first page and "Next", in German "Weiter", on the last.

#### Scenario: Last page
- **WHEN** an organizer is on page 4 of 4
- **THEN** "Next", in German "Weiter", is disabled and the navigation reads "Page 4 of 4", in German "Seite 4 von 4"

### Requirement: Focus after a turn of the page
After a turn of the page the window SHALL scroll to the top and the focus SHALL move to the count of the list, which names the range, the total and an active filter.

#### Scenario: Keyboard
- **WHEN** someone activates "Previous", in German "Zurück", with the keyboard
- **THEN** the focus is on the count of the list and the window is at the top

### Requirement: Page that does not load
A page whose data does not load SHALL show the heading "The page is not loading right now", in German "Die Seite lädt gerade nicht", the text "Adunata did not answer. Try again in a moment.", in German "Adunata hat nicht geantwortet. Versuch es in einem Moment noch einmal.", and the button "Try again", in German "Erneut versuchen", which loads the page again. Other failures SHALL keep their own texts.

#### Scenario: Server unreachable
- **WHEN** someone opens a page while the server does not answer
- **THEN** the page shows the heading, the text and the button "Try again", in German "Erneut versuchen", and a screen reader announces the text

#### Scenario: Retry succeeds
- **WHEN** the server answers again and someone presses "Try again", in German "Erneut versuchen"
- **THEN** the page that failed shows its content

#### Scenario: English
- **WHEN** a page fails to load in the English interface
- **THEN** the heading, the text and the button are English

### Requirement: Withdraw instead of confirm
No dialog or second step SHALL ask "Are you sure?" before a deletion. The button of the deletion SHALL instead turn into a button that withdraws it for a period, and the deletion SHALL happen only when the period ends. The button SHALL keep the neutral look of a button in both states.

#### Scenario: No question
- **WHEN** an organizer presses a button that deletes something
- **THEN** no dialog and no question appear, and the same place offers to withdraw the deletion

#### Scenario: Neutral button
- **WHEN** a button of a deletion shows either of its states
- **THEN** it has the look of a button with the variant `outline` and no warning colour

### Requirement: Refused save
A form SHALL show a refused save that no field explains as an `Alert` of the kind error. The alert SHALL stand in a region with `role="alert"` that exists before the failure. A field that the server marks SHALL carry `aria-invalid` and an edge of 2 px in the error colour.

#### Scenario: Server fails
- **WHEN** an organizer saves a member and the server answers with status 500
- **THEN** an error alert with its sign appears inside a region with `role="alert"` that was in the page before the save

#### Scenario: Invalid field
- **WHEN** the server refuses the mail address of a member
- **THEN** the field of the mail address has `aria-invalid="true"` and an edge of 2 px

### Requirement: Form while it saves
A form SHALL lock every field and button while a save runs. After a save that keeps the form open, the form SHALL show the values the server reports.

#### Scenario: Locked fields
- **WHEN** a save of a gathering or a member runs
- **THEN** every field and every button of the form is disabled until the server answers

### Requirement: Title of the browser tab
Every page SHALL name the browser tab with its title, " · " and the name the header shows. While the client does not yet know whether a name of the ensemble is set, the tab SHALL show the title of the page alone. When the request for the name fails, the tab SHALL name the title, " · " and "Adunata" from the first failure on.

#### Scenario: Tab with the name of the ensemble
- **WHEN** the operator set the name `Vocal Ensemble Lindenhall` and an organizer opens the list of members
- **THEN** the browser tab reads "Members · Vocal Ensemble Lindenhall", in German "Mitglieder · Vocal Ensemble Lindenhall"

#### Scenario: Tab without a name
- **WHEN** the operator set no name and an organizer opens the list of members
- **THEN** the browser tab reads "Members · Adunata", in German "Mitglieder · Adunata"
