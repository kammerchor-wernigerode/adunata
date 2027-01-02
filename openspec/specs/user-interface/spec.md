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
The primary colour SHALL be the only colour of controls, except where "Places of an alert colour" gives a control an alert colour. It SHALL mark the main action, a chosen option, the current entry of the navigation, presence and the sign of an accepted invitation. The selected surface SHALL derive from the primary colour.

#### Scenario: Main action
- **WHEN** a page offers a main action
- **THEN** exactly one button of the view is filled with the primary colour
- **AND** each control of a list in the sense of the requirement "List controls on the page colour", such as search, filters such as the trigger "More filters", in German "Weitere Filter", and sorting, has the colour that this requirement gives it and an edge
- **AND** every other button that is no control of a list in the sense of that requirement and does not look like a link has the surface colour and an edge, including the buttons "Previous" and "Next", in German "Zurück" and "Weiter", that turn the pages of a list

#### Scenario: Brand colour of an instance
- **WHEN** the value of the primary role changes
- **THEN** the main action, chosen options, the current entry of the navigation, presence bars and the sign of an accepted invitation follow it, and no other value needs a change

### Requirement: Alert colours
Error, warning and success SHALL each have a colour and a soft surface in both colour schemes. Each sign in an alert colour SHALL reach a contrast of at least 3:1 against the surface it sits on. Text on a soft surface SHALL reach at least 4.5:1.

#### Scenario: Sign on its surface
- **WHEN** a warning alert shows in the dark colour scheme
- **THEN** its sign reaches a contrast of at least 3:1 against the soft surface of the alert

### Requirement: Places of an alert colour
An alert colour SHALL appear only on the surface and the edge of an alert, on the edge of a field with an error, on a sign and on a control whose meaning needs it. A sign stands in an alert, before the message of a field or before a short statement inside a row. The confirming button of a question before a destructive action SHALL carry the error colour, as "Look of the confirming button" describes. A chip, a tag, a chosen option, the focus indicator and text SHALL never carry an alert colour.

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
- **WHEN** a page offers an action that deletes something and an organizer presses its button
- **THEN** the button on the page carries no alert colour and the confirming button of the question is filled with the error colour

### Requirement: Signs of alerts
Each kind of alert SHALL have a sign of its own shape, so that the kinds differ without colour. An error SHALL show an exclamation mark in a circle, a warning a triangle and a success a check mark in a circle. A screen reader SHALL not read the sign.

#### Scenario: Greyscale
- **WHEN** an error and a warning stand on the same page and someone sees no colour
- **THEN** the circle and the triangle tell them apart

### Requirement: Typefaces
Headings, the place of a gathering and the numbers of the day strip and of a tally SHALL use the serif typeface. The sub-heading "Upcoming" on the page of a project and the sub-heading "Past" in the section "Without project" of the gathering list SHALL use the sans-serif typeface. Every other text SHALL use the sans-serif typeface. The place of a gathering SHALL be italic.

#### Scenario: Place of a gathering
- **WHEN** a member opens the response page
- **THEN** the place of the gathering is set in the italic serif typeface

#### Scenario: Sub-heading on the page of a project
- **WHEN** an organizer opens the page of a project with an upcoming gathering
- **THEN** the heading "Upcoming" is set in the sans-serif typeface at the weight 600, while the heading "Gatherings" above it is set in the serif typeface at the weight 650

#### Scenario: Sub-heading without a project
- **WHEN** an organizer opens the gathering list by project with a past gathering without a project
- **THEN** the heading "Past" in the section "Without project" is set in the sans-serif typeface at the weight 600, while the heading "Without project" above it and the head of each group of a project are set in the serif typeface at the weight 650

### Requirement: Type
Body text SHALL have the weight 400, buttons, links and names 500, and labels, headings of fields, the sub-heading "Upcoming" on the page of a project, the sub-heading "Past" in the section "Without project" of the gathering list and the main action 600. Other headings SHALL have the weight 650. A weight SHALL be stated as a number only in the one place that defines the named weights, and components SHALL refer to a weight by its name.

#### Scenario: Bold markup
- **WHEN** a text marks a word as strong
- **THEN** the word has the weight 600

#### Scenario: Weight of headings by name
- **WHEN** someone searches `client/src` for `font-[650]`
- **THEN** no file holds it, and the components that set the weight of a heading use the name the theme in `client/src/index.css` gives that weight

### Requirement: Weight of text in a mail
No text SHALL be heavier than 650, except in a mail: there the heading and the numbers of the day strip SHALL use Georgia, the serif font of the device, at the weight 700, because it has no weight between 400 and 700.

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

#### Scenario: Shortcut in a command list
- **WHEN** someone reads `client/src/components/ui/command.tsx`
- **THEN** `CommandShortcut` has no class that widens the letter spacing, such as `tracking-widest`

### Requirement: Motion
Motion SHALL only answer an action of the person, such as opening a menu or expanding a block. Nothing SHALL move when a page loads or scrolls, except the pulse of a skeleton and the turn of a spinner while they wait. The change from a skeleton to the content SHALL have no transition. While the operating system asks for reduced motion, no block SHALL animate, and whatever the motion showed SHALL still be readable.

#### Scenario: Page load
- **WHEN** a page appears
- **THEN** no section fades, slides or scales in, also when it replaces a skeleton

#### Scenario: Reduced motion
- **WHEN** the operating system asks for reduced motion and someone opens the account menu
- **THEN** the menu appears without an animation

### Requirement: Edges and corners
An edge SHALL be 1 px wide. A control SHALL have an edge in the colour for controls, and a separator, a card or a disabled field an edge in the separator colour. A button that opens and closes content, such as the trigger of a fold, SHALL have the edge of a control, unless it forms the head of its card or looks like a link as "Buttons that look like a link" allows.

#### Scenario: Trigger of a fold
- **WHEN** someone reads every `CollapsibleTrigger` in `client/src/routes/` and opens a page with one of them, such as the year of past gatherings in the gathering list, in the light and in the dark colour scheme and while the operating system forces its own colours
- **THEN** no button inside a `CollapsibleTrigger` has the variant `ghost`, and the trigger shows an edge of 1 px in the colour for controls, or in the colour of the system while it forces its own colours, or for a trigger that forms the head of its card the edge of the card on that side and, on a side where the card has none, its own edge in the separator colour, or for a trigger that looks like a link an underline and no edge

### Requirement: Buttons that look like a link
A button that only unfolds more text or a list of names, such as "Read more" below a description and "Who is coming" on a card, MAY look like a link. It SHALL then have the underline and the text colour of "Links" and no edge, also while the operating system forces its own colours.

#### Scenario: Trigger that looks like a link
- **WHEN** a member of the line-up opens the link to a project with "Who is coming" on a card, once with and once without forced colours of the operating system
- **THEN** the trigger "Who is coming" has an underline and no edge

### Requirement: Edges under forced colours and wider edges
A separator SHALL stay visible while the operating system forces its own colours. Two edges SHALL be wider: a field with an error has 2 px, and a chosen option has 3 px while the operating system forces its own colours.

#### Scenario: Chosen option under forced colours
- **WHEN** the operating system forces its own colours and an option is chosen
- **THEN** the option has an edge of 3 px in the highlight colour of the system and the other options have 1 px

#### Scenario: Separator of the preselection under forced colours
- **WHEN** the operating system forces its own colours and the choice of members to invite shows its preselection with projects and with sections
- **THEN** each separator between the groups of the preselection is visible as a line of 1 px

### Requirement: Trigger that forms the head of a card
A trigger of a fold that forms the head of its card SHALL share each edge the card draws instead of the edge of a control, so that exactly one line of 1 px bounds it on each side, and SHALL draw its own edge in the separator colour on a side where the card has none, so that all four lines have one colour.

#### Scenario: Trigger that spans its card on a wide screen
- **WHEN** an organizer opens the gathering list with a past year, the page of a project with five upcoming gatherings and the page of a project with past gatherings, and a member opens the personal link of a project with past gatherings, each at 1280 px, in the light and in the dark colour scheme, folded and open
- **THEN** the trigger of the year, of "More upcoming gatherings (2)", of "Past and cancelled ({count})" and of "Past ({count})" shows exactly one line of 1 px on its left, its right, its top and its bottom, no two lines stand side by side, and the four lines have the same colour as the top edge of its card

#### Scenario: Trigger that spans its card between phone and desktop
- **WHEN** the same pages open at 600 px, where the cards of the gathering list and of the page of a project run from edge to edge and the card of the personal page of a project is a card with four edges
- **THEN** each of the four triggers shows exactly one line of 1 px on its left, its right, its top and its bottom, and the four lines have the same colour as the top edge of its card

#### Scenario: Trigger that spans its card on a phone
- **WHEN** the same pages open at 390 px, where their cards run from edge to edge without side edges, in the light and in the dark colour scheme
- **THEN** each of the four triggers shows exactly one line of 1 px on its left, its right, its top and its bottom, where the lines on the left and the right are its own edge, and the four lines have the same colour as the top edge of its card

#### Scenario: Trigger that spans its card under forced colours
- **WHEN** the operating system forces its own colours and the same pages open at 1280 px, at 600 px and at 390 px
- **THEN** each of the four triggers is bounded on every side by a visible line of 1 px

### Requirement: Corners of a trigger that forms the head of a card
Each corner of a trigger that forms the head of its card and that is a corner of its card SHALL have the corner radius of the card. While the fold is open, the bottom corners of the trigger SHALL be straight, so that its background and its focus outline end at the straight top edge of the open content and leave no wedge of card colour.

#### Scenario: Corners of a folded trigger
- **WHEN** the pages of the scenario "Trigger that spans its card on a wide screen" of "Trigger that forms the head of a card" open at 1280 px, at 600 px and at 390 px with each of the four folds closed
- **THEN** the computed `border-top-left-radius`, `border-top-right-radius`, `border-bottom-left-radius` and `border-bottom-right-radius` of each trigger equal those of its card

#### Scenario: Corners of an open trigger
- **WHEN** the pages of the scenario "Trigger that spans its card on a wide screen" of "Trigger that forms the head of a card" open at 1280 px, at 600 px and at 390 px with each of the four folds open
- **THEN** the computed `border-top-left-radius` and `border-top-right-radius` of each trigger equal those of its card, and its computed `border-bottom-left-radius` and `border-bottom-right-radius` are `0px`

### Requirement: Triggers that form the head of their card
The triggers of a fold that form the head of their card SHALL be a year of past gatherings or past projects in the gathering list, "More upcoming gatherings ({count})" and "Past and cancelled ({count})" on the page of a project and "Past ({count})" on the personal page of a project.

#### Scenario: Which triggers form the head of their card
- **WHEN** someone opens the gathering list with a past year, the page of a project with more upcoming gatherings and past gatherings and the personal page of a project with past gatherings
- **THEN** the trigger of the year, of "More upcoming gatherings ({count})", of "Past and cancelled ({count})" and of "Past ({count})" each forms the head of its card

### Requirement: Corner radius of controls and cards
A control SHALL have a corner radius of 0.5rem, a card exactly 0.75rem, and a chip or a tag a fully rounded end. A chip whose label takes more than one line SHALL have a corner radius of 1.3rem instead, so that no line of its label crosses its edge. An entry of the places field SHALL have a corner radius of 0.4rem instead. The preview below the field "Projects" of the form of a gathering SHALL have an edge in the text colour and the corner radius of a control.

#### Scenario: Entry of the places field
- **WHEN** someone reads `client/src/routes/_organizer/gatherings/-components/PlacesField.tsx`
- **THEN** an entry of the field has the class `rounded-md`, which the theme resolves to 0.4rem

#### Scenario: Edge of the preview of the projects
- **WHEN** the form of a gathering shows the preview below the field "Projects" in the light and in the dark colour scheme
- **THEN** the preview has an edge of 1 px in the text colour of that scheme and no alert colour

#### Scenario: Chip with a label of several lines
- **WHEN** a chip shows the name of a section of 100 letters without a space on several lines at 320 px
- **THEN** its corners have a radius of 1.3rem and every line of the name stands inside its edge

### Requirement: Flat surfaces
Nothing SHALL use a shadow or a blur, and no gradient SHALL decorate a surface. A pattern that carries a meaning, such as the hatching of a tentative period or the dividers between days, is no decoration. A layer that floats above the page, such as a menu, SHALL set itself apart by its edge.

#### Scenario: Open menu
- **WHEN** an organizer opens the account menu
- **THEN** the menu has an edge of 1 px and casts no shadow

### Requirement: Line styles
A solid line SHALL mean valid. A dashed line SHALL mean cancelled or inactive and nothing else. A hatched fill SHALL mean tentative. A control that is disabled SHALL keep a solid edge. A disabled button SHALL show its text in the soft text colour, a disabled field in the text colour. The pressed button of a running request keeps its colours, as "Lock of the pressed button" says.

#### Scenario: Cancelled gathering
- **WHEN** a page shows the day strip of a cancelled gathering
- **THEN** the strip has a dashed edge and each weekday and number is struck through

#### Scenario: Disabled button
- **WHEN** a button is disabled
- **THEN** its edge is solid and its text has the soft text colour

### Requirement: Focus indicator
A control that has keyboard focus SHALL show an outline of 2 px in the text colour with a gap of 2 px to the control. The outline SHALL never share a line with the edge of a chosen option or of a field with an error.

#### Scenario: Focus on a chosen option
- **WHEN** a chosen option has keyboard focus
- **THEN** its edge in the primary colour and the outline in the text colour are two separate lines

### Requirement: Focus indicator of a control that spans its card
A control that spans its card, such as a trigger that forms the head of a card, SHALL draw the outline of "Focus indicator" inside itself instead, with its outer side 2 px inside the edge of the control and its corners following the corners of the control, so that the card shows the whole outline and no element around the control cuts any part of it off.

#### Scenario: Focus on a trigger that forms the head of a card
- **WHEN** someone moves the keyboard focus with Tab onto the year of past gatherings in the gathering list, onto "More upcoming gatherings (2)" and "Past and cancelled ({count})" on the page of a project and onto "Past ({count})" on the personal page of a project, at 390 px, at 600 px and at 1280 px, in the light and in the dark colour scheme, folded and open
- **THEN** the trigger matches `:focus-visible`, its computed outline is solid, 2 px wide and in its own text colour, its computed `outline-offset` is -4 px, and the left, the right, the top and the bottom edge of the outer rectangle of the outline each lie inside the card within the card's edges and inside the padding box of every ancestor of the trigger whose computed `overflow-x` or `overflow-y` is not `visible`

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

### Requirement: Width of an area
The area SHALL decide the width of its pages, never the page. The organizer area SHALL have the wide frame of at most 64rem, and every other page the narrow frame of at most 34rem in the middle of the window. Both widths include a margin of 1rem on each side. A frame SHALL take its width from the room it stands in and not from the window.

#### Scenario: Response page on a wide screen
- **WHEN** a member opens the response page on a screen 1280 px wide
- **THEN** header, content and footer share the narrow frame of 34rem and stand in the middle

#### Scenario: List of members on a wide screen
- **WHEN** an organizer opens the list of members on a screen 1920 px wide
- **THEN** content and footer share the wide frame of 64rem beside the sidebar

#### Scenario: Frame in a narrower room
- **WHEN** the element around the organizer area is 800 px wide in a window 1280 px wide
- **THEN** the organizer area shows its narrow form, the frame is 800 px wide and the page does not scroll sideways

### Requirement: Shared edges of a frame
Heading row, content and footer SHALL share the left edge of the frame, and so SHALL the header of a page without the sidebar. Where the two groups of the page of a project reach beyond the wide frame, heading row, content and footer SHALL reach as far as the groups.

#### Scenario: Form on a wide screen
- **WHEN** an organizer opens the form of a member at 1280 px and at 1920 px
- **THEN** the sidebar has the place and the width it has on the list of members, and heading, form and footer start at the same left edge as there

### Requirement: Widths inside a page
Running text and a message, such as an alert or a notice after an action, SHALL be no wider than the reading width of 34rem, also on a page of the whole frame. The same SHALL hold for a region with `role="alert"`. A field for a short value, such as a search, SHALL be at most as wide as a named field width. A width SHALL be stated as a number only in the one place that defines the named widths. Pages and blocks SHALL refer to a width by its name.

#### Scenario: Description on a listing page
- **WHEN** an organizer reads the description of a gathering above its overview on a screen 1280 px wide
- **THEN** no line of the description is longer than the reading width

#### Scenario: Line below the heading of the choice of members
- **WHEN** an organizer opens the choice of members to invite for a gathering whose title has 100 characters without a space, on a screen 1280 px wide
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
A chip SHALL be a rounded control that filters a list, with the corners that "Corner radius of controls and cards" describes. A chosen chip SHALL show the selected surface, an edge in the primary colour and a check mark before its label. Chips of which exactly one is chosen SHALL form a radio group. Chips that switch on and off independently SHALL each report whether they are pressed.

#### Scenario: Filter by one status
- **WHEN** an organizer chooses the chip of a status
- **THEN** the chip shows a check mark and the chip chosen before loses it

### Requirement: Check mark of a chip
The check mark of a chosen chip SHALL keep its size beside a label of several lines. A screen reader SHALL not read it.

#### Scenario: Name of a chip
- **WHEN** a screen reader reads a chosen chip labelled "All 14"
- **THEN** it reads "All 14" and that the chip is chosen

#### Scenario: Chosen chip with a label of several lines
- **WHEN** an organizer chooses the chip of a section named 100 times the letter W in the overview at 320 px
- **THEN** the check mark before the name in the chip is 0.875rem wide, as beside a label of one line

### Requirement: Status signs
Each status of an invitation SHALL have a round sign next to its word: a check mark on the primary colour for accepted, a question mark for tentative, a cross for declined and an empty circle for pending. The sign SHALL never stand without the word, and a screen reader SHALL read only the word. The answers that a response form offers SHALL follow "Signs of the answers in a response form" instead.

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
The header SHALL stand on the page colour. In the wide form of the organizer area the sidebar SHALL be the header. The header SHALL show, in the serif typeface, the name of the ensemble when the operator set one and otherwise the name of the product, "Adunata". While the client does not yet know whether a name is set, the header SHALL show neither name. When the request for the name fails, the header SHALL show "Adunata" from the first failure on. The name SHALL be no link.

#### Scenario: Name of the ensemble set
- **WHEN** the operator set the name `Vocal Ensemble Lindenhall` and anyone opens any page
- **THEN** the header shows "Vocal Ensemble Lindenhall" and no "Adunata"

#### Scenario: No name set
- **WHEN** the operator set no name and anyone opens any page
- **THEN** the header shows "Adunata"

### Requirement: Long name in the header
A long name SHALL wrap and SHALL not push the language select of a page without navigation off the row or out of the screen. Beside the button "Menu", in German "Menü", the name SHALL wrap while it has at least 8rem there and SHALL move below the button otherwise.

#### Scenario: Long name without navigation
- **WHEN** the operator set the name `Project Ensemble for Early Music Elbaue` and a person without a session opens the sign-in page at 320 px
- **THEN** the name wraps, the language select stays in the header and the page scrolls only vertically

#### Scenario: Long name in the organizer area
- **WHEN** the operator set the name `Project Ensemble for Early and New Music in Lindenhall` and an organizer opens the list of members at 1280 px, at 390 px and at 390 px with the text at 200 %
- **THEN** the header shows the whole name, no letter is cut and the page scrolls only vertically

### Requirement: Letters of the name in the header
The header SHALL set the name of the product in small letters through its style, so that the text stays "Adunata". The name of an ensemble SHALL keep its letters as the operator wrote them.

#### Scenario: Capitals of an ensemble
- **WHEN** the operator set the name `Vocal Ensemble Lindenhall` and anyone opens any page
- **THEN** the header shows the name with its capitals

#### Scenario: Small letters of the product
- **WHEN** the operator set no name and anyone opens any page
- **THEN** the header shows "Adunata", set in small letters

#### Scenario: Ensemble with the name of the product
- **WHEN** the operator set the name `Adunata` and anyone opens any page
- **THEN** the header shows "Adunata" with its capital

### Requirement: Navigation of the organizer area
The navigation of organizers SHALL show the destinations "Gatherings", "Members" and "Settings", in German "Treffen", "Mitglieder" and "Einstellungen", in this order as links with text and without icons. The sidebar and the dialog "Menu", in German "Menü", SHALL show the same destinations with the same look. Where a requirement names an entry of the header, it SHALL mean the destination in the sidebar or in that dialog.

#### Scenario: Same destinations in both forms
- **WHEN** an organizer opens the page of a project at 1280 px, and once more at 390 px with the dialog "Menu" open
- **THEN** both show "Gatherings", "Members" and "Settings" in this order with "Gatherings" as the current destination

### Requirement: Current destination
The destination that a page belongs to SHALL be the current one. On an address that no page has, no destination SHALL be the current one, also when the address starts like that of a destination.

#### Scenario: Current entry
- **WHEN** an organizer is on the list of members
- **THEN** the destination "Members" has `aria-current="page"` and no other destination has it

#### Scenario: Settings entry
- **WHEN** an organizer is on the page "Settings", on the form of a table of settings, on the list of sections or on the form of a section
- **THEN** the destination "Settings", in German "Einstellungen", follows the destination for members and is the current one

#### Scenario: Unknown address
- **WHEN** a signed-in organizer opens `/no/such/page`, `/gatherings/5/no-such-page`, `/members/100/no-such-page` or `/projects`
- **THEN** no destination has `aria-current`

### Requirement: Navigation entry on pages of a project
On every page under `/projects` the entry "Gatherings" SHALL be the current entry, with the same look and the same `aria-current` as on a page under `/gatherings`.

#### Scenario: Gatherings entry on pages of a project
- **WHEN** an organizer is on the form of a new project, on the page of a project or on the form of an existing project
- **THEN** the entry "Gatherings", in German "Treffen", has `aria-current="page"` and no other entry has it

### Requirement: Page about one gathering
A page or a mail about one gathering SHALL show, in this order, the place of the gathering in italics, its title and its day strip. For a gathering without a place the italic line SHALL stay and read as "Place that follows" of `gatherings` and "Head of the overview" of `responses` say. The response page, the overview of a gathering and the mails about a gathering are such pages.

#### Scenario: Response page
- **WHEN** a member opens the personal link of a gathering at Kloster Drübeck in March 2027
- **THEN** the first section shows "Kloster Drübeck, March 2027", in German "Kloster Drübeck, März 2027", in italics, then the title of the gathering and then its day strip

#### Scenario: Cancelled gathering
- **WHEN** a member opens the personal link of a cancelled gathering
- **THEN** the page still shows the place, the title and the day strip, with a dashed edge on the strip

### Requirement: Title, places and days in the form of a gathering
The form of a gathering SHALL show title and places as fields and the day strip of the chosen days below the fields of the first and the last day. It SHALL show no italic line of the place.

#### Scenario: Form of a gathering
- **WHEN** an organizer edits a gathering of 3 days
- **THEN** the form shows no italic line of the place, and the day strip with three cells stands below the fields of the first and the last day

### Requirement: Project line on pages about a gathering
A gathering that lies in one or more projects SHALL show on a page or in a mail about one gathering, directly below the day strip, or below the line of the times of a gathering with times, and muted in small text, the line "Part of {names}", in German "Teil des Projekts {names}" for one project and "Teil der Projekte {names}" for several, with the names as "Names in the project line" describes. A gathering without a project SHALL show no line.

#### Scenario: Response page of a gathering in a project
- **WHEN** a member whose language is English opens the personal link of an open gathering with a description that lies in the project "Weihnachtsoratorium 2027"
- **THEN** directly below the day strip and before the description the page shows "Part of Weihnachtsoratorium 2027" muted in small text, and the line holds no link
- **AND** a member whose language is German gets the German text instead: "Part of Weihnachtsoratorium 2027", in German "Teil des Projekts Weihnachtsoratorium 2027"

#### Scenario: Gathering without a project
- **WHEN** a member opens the personal link of a gathering that lies in no project and an organizer opens its overview
- **THEN** neither page shows "Part of", in German "Teil des Projekts" or "Teil der Projekte", the day strip of the response page is followed by the description of the gathering, and the day strip of the overview is followed by the notes for a cancelled or ended gathering, the deadline and the description

#### Scenario: Response page in every state with a day strip
- **WHEN** a member opens the personal link of a gathering in the project "Passion 2028" that is cancelled, that has begun or that has ended
- **THEN** the page shows "Part of Passion 2028", in German "Teil des Projekts Passion 2028", below the day strip in each of the three states

#### Scenario: Gathering with times in a project
- **WHEN** a member opens the personal link of a gathering with times that lies in the project "Passion 2028"
- **THEN** the line of the times stands directly below the day strip and "Part of Passion 2028", in German "Teil des Projekts Passion 2028", directly below that line

### Requirement: Names in the project line
In the project line of a gathering `{names}` SHALL be the current names of its projects by name ignoring case, joined in the language of the reader as "Joined places" of `gatherings` joins places.

#### Scenario: Two projects by name ignoring case
- **WHEN** a gathering lies in the projects "Weihnachtsoratorium 2027" and "Passion 2028" and a member whose language is English opens its personal link
- **THEN** the line reads "Part of Passion 2028 and Weihnachtsoratorium 2027", in German "Teil der Projekte Passion 2028 und Weihnachtsoratorium 2027"

#### Scenario: Names of mixed case
- **WHEN** a gathering lies in the projects "Weihnachtsoratorium", "passion" and "Johannes" and a member whose language is English opens its personal link or reads its invitation
- **THEN** the line reads "Part of Johannes, passion, and Weihnachtsoratorium", in German "Teil der Projekte Johannes, passion und Weihnachtsoratorium", on the response page, on the overview, in the list by date and in the mail

#### Scenario: Three projects
- **WHEN** a gathering lies in the projects "C", "A" and "B" and an organizer opens its overview
- **THEN** the line reads "Part of A, B, and C", in German "Teil der Projekte A, B und C"

#### Scenario: Renamed project on the next load
- **WHEN** an organizer renames the project "Passion 2028" to "Passion 2029" and then opens the overview of a gathering in it, and a member opens the personal link of that gathering
- **THEN** both pages read "Part of Passion 2029", in German "Teil des Projekts Passion 2029"

### Requirement: Project line in a mail about a gathering
A mail SHALL show the line below the full date of its head, with the names as they were when Adunata stored the mail.

#### Scenario: Mail keeps the name it was stored with
- **WHEN** Adunata stores an invitation of a gathering in the project "Passion 2028" in the outbox and an organizer then renames the project to "Passion 2029"
- **THEN** the stored mail still reads "Part of Passion 2028", the rename stores no new mail, and an invitation that the organizer resends afterwards reads "Part of Passion 2029"

#### Scenario: Mail keeps the name of a deleted project
- **WHEN** Adunata stores an invitation of a gathering in the project "Passion 2028" in the outbox and an organizer then deletes the project
- **THEN** the stored mail still reads "Part of Passion 2028", the deletion stores no new mail, and an invitation that the organizer resends afterwards holds no "Part of"

### Requirement: Links and wrapping of project names
A name SHALL wrap and never be cut. The overview SHALL show each name as a link to the page of its project. The response page and the mails SHALL show the line without a link and SHALL show nothing else about a project.

#### Scenario: Personal link carries only the names
- **WHEN** someone requests `GET /api/invitation` with the personal link of a gathering in the project "Passion 2028", which has a description
- **THEN** the gathering of the response carries `projectNames` with the single entry "Passion 2028" and holds neither the id nor the description of the project
- **AND** the response page holds no link to a page under `/projects`

#### Scenario: Overview links each project
- **WHEN** an organizer opens the overview of a gathering in the projects "Weihnachtsoratorium 2027" and "Passion 2028"
- **THEN** directly below the day strip, before the notes for a cancelled or ended gathering, the deadline and the description, the page shows muted in small text "Part of Passion 2028 and Weihnachtsoratorium 2027"
- **AND** "Passion 2028" and "Weihnachtsoratorium 2027" are each a link to the page of their project that follows "Links", while "Part of" and " and " are plain text

#### Scenario: Overview of a cancelled or ended gathering
- **WHEN** an organizer opens the overview of a cancelled gathering and of an ended gathering, each in the project "Passion 2028"
- **THEN** both pages show "Part of Passion 2028" with "Passion 2028" as a link below the day strip

#### Scenario: Long names on a narrow screen
- **WHEN** a gathering lies in two projects whose names have 100 characters without spaces, and its overview, its row in the gathering list by date and its response page are shown at 320 px and at 390 px with text at 200 %
- **THEN** each name is visible in full and no page scrolls sideways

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
- **WHEN** the test of contrast measures each segment in light and dark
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
A list that a filter or a search leaves empty SHALL name the cause, quote the search term, say that filters apply and offer one button that resets both. The controls of the list SHALL stay, and the message and the button SHALL stand in place of the rows. The suggestions inside a field, such as the list of time zones, are no such list and keep their own text without a button. The message SHALL keep the inset of the rest of the page. "View "Selected" without a tick" names the exception.

#### Scenario: Search finds nobody
- **WHEN** an organizer searches the overview for "xyz" and nobody matches
- **THEN** the list reads "Nobody matches the search “xyz”.", in German "Niemand passt auf die Suche „xyz“.", and offers "Reset search and filters", in German "Suche und Filter zurücksetzen"

#### Scenario: Reset
- **WHEN** the organizer chooses "Reset search and filters", in German "Suche und Filter zurücksetzen"
- **THEN** the search is empty, every filter is off and the list shows every row

### Requirement: View "Selected" without a tick
While nobody is selected, the view "Selected" of the step "Choice" of an invitation SHALL show the text of the capability `invitations` without a button, because the list waits for a first tick and "All" stands right above it.

#### Scenario: Nobody selected for an invitation
- **WHEN** an organizer without a tick switches the step "Choice" of an invitation to the view "Selected"
- **THEN** the place of the rows shows "Nobody is selected yet.", in German "Noch niemand ausgewählt.", without a button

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
A page whose data does not load SHALL show the heading "The page is not loading right now", in German "Die Seite lädt gerade nicht", the text "The server did not answer. Try again in a moment.", in German "Der Server hat nicht geantwortet. Versuch es in einem Moment noch einmal.", and the button "Try again", in German "Erneut versuchen", which loads the page again. Other failures SHALL keep their own texts.

#### Scenario: Server unreachable
- **WHEN** someone opens a page while the server does not answer
- **THEN** the page shows the heading, the text and the button "Try again", in German "Erneut versuchen", and a screen reader announces the text

#### Scenario: Retry succeeds
- **WHEN** the server answers again and someone presses "Try again", in German "Erneut versuchen"
- **THEN** the page that failed shows its content

#### Scenario: English
- **WHEN** a page fails to load in the English interface
- **THEN** the heading, the text and the button are English

### Requirement: Refused save
A form SHALL show a refused save that no field explains as an `Alert` of the kind error. The alert SHALL stand in a region with `role="alert"` that exists before the failure. A field that the server marks SHALL carry `aria-invalid` and an edge of 2 px in the error colour.

#### Scenario: Server fails
- **WHEN** an organizer saves a member and the server answers with status 500
- **THEN** an error alert with its sign appears inside a region with `role="alert"` that was in the page before the save

#### Scenario: Invalid field
- **WHEN** the server refuses the mail address of a member
- **THEN** the field of the mail address has `aria-invalid="true"` and an edge of 2 px

### Requirement: Form while it saves
A form SHALL lock every field and button while a save runs, the pressed button as "Lock of the pressed button" says. After a save that keeps the form open, the form SHALL show the values the server reports.

#### Scenario: Locked fields
- **WHEN** a save of a gathering or a member runs
- **THEN** every field and every other button of the form is disabled and the pressed button is locked until the save has ended

### Requirement: Title of the browser tab
Every page SHALL name the browser tab with its title, " · " and the name the header shows. While the client does not yet know whether a name of the ensemble is set, the tab SHALL show the title of the page alone. When the request for the name fails, the tab SHALL name the title, " · " and "Adunata" from the first failure on.

#### Scenario: Tab with the name of the ensemble
- **WHEN** the operator set the name `Vocal Ensemble Lindenhall` and an organizer opens the list of members
- **THEN** the browser tab reads "Members · Vocal Ensemble Lindenhall", in German "Mitglieder · Vocal Ensemble Lindenhall"

#### Scenario: Tab without a name
- **WHEN** the operator set no name and an organizer opens the list of members
- **THEN** the browser tab reads "Members · Adunata", in German "Mitglieder · Adunata"

### Requirement: Side column of the overview summary
While its page is at least as wide as a list needs for columns, the summary of the overview of a gathering SHALL stand in two columns. The side column with beds, cars and rides SHALL take at most 40 % of the width of the summary and never more than the named width of the side column, and the left column SHALL take the rest. The share SHALL be a name defined in the one place that defines the named widths.

#### Scenario: Between phone and desktop
- **WHEN** an organizer opens the overview of a gathering at 704 px and at 768 px
- **THEN** the side column is at most 40 % of the width of the grid of the summary, and the left column is at least 21rem wide at 704 px and at least 23rem wide at 768 px

#### Scenario: Desktop
- **WHEN** an organizer opens the overview of a gathering at 1280 px
- **THEN** the side column is at most 40 % of the width of the grid and at most 26rem wide

#### Scenario: Named share
- **WHEN** someone reads `client/src/routes/_organizer/gatherings/$gatheringId/-components/OverviewSummary.tsx`
- **THEN** it states neither the share nor a width as a number, and the share is a variable defined in the `@theme` block of `client/src/index.css`

### Requirement: Action bar follows its section
A bar at the bottom of a section, or right after the card it ends, SHALL run from edge to edge of the page exactly when its section or that card does. The widths below which a section runs from edge to edge SHALL be stated once, and `Section`, `ActionBar` and the triggers that form the head of a card SHALL take them from there.

#### Scenario: Bar on a phone and on a desktop
- **WHEN** someone opens a page with a bar at the bottom of its section, such as the line-up of a project in the whole frame, or a page with a bar after the card it ends, such as the form of a section in the narrow column, at 390 px, at 600 px and at 1280 px
- **THEN** the left and the right edge of the bar each stand within 1 px of those of its section, or of the card it ends, and the page scrolls only vertically

#### Scenario: One breakpoint per page width
- **WHEN** someone searches `client/src` for `@max-reading/page`, for `usePageWidth` and for `staticData`
- **THEN** no file holds one of them, and `Section.tsx` and `ActionBar.tsx` name only the variant that `client/src/index.css` defines for running from edge to edge

### Requirement: Layout of a container settles on the first paint
A layout that follows the width of its container SHALL paint the form of its real width on the first paint and SHALL not switch to another form afterwards unless the container or the text size changes. A wide container SHALL never show its narrow form, not even for one frame. A container that has no width, such as a hidden one, SHALL show its narrow form, except that a day strip of up to 7 days shows one cell per day.

#### Scenario: Wide member list
- **WHEN** an organizer opens the member list in a container 1280 px wide at a root font size of 16 px
- **THEN** the chips of the group "Sections", in German "Register", stand open on the first paint and the page never shows the disclosure "More filters", in German "Weitere Filter"

#### Scenario: Wide overview of a gathering
- **WHEN** an organizer opens the overview of a gathering in a container 1280 px wide at a root font size of 16 px
- **THEN** the groups of sections, beds and cars stand open and the block "Staffing" stands in three columns on the first paint, and the page never shows the disclosure "More filters", in German "Weitere Filter"

#### Scenario: Wide line-up of a project
- **WHEN** an organizer opens the page of a project whose line-up has 24 or more members in a container 1280 px wide at a root font size of 16 px
- **THEN** the groups of the line-up stand side by side without a fold on the first paint

#### Scenario: Narrow container
- **WHEN** an organizer opens the member list, the overview of a gathering or the page of a project with a line-up of 24 or more members in a container 390 px wide at a root font size of 16 px
- **THEN** the page shows the narrow form on the first paint, with the disclosure "More filters", in German "Weitere Filter", closed and the groups of the line-up folded

#### Scenario: Measured before the observer reports
- **WHEN** a component that follows the width of its container is rendered into an element 1280 px wide at a root font size of 16 px, and no observer of a resize has reported yet
- **THEN** the DOM shows the wide form as soon as the render returns

#### Scenario: Day strip and day labels without width
- **WHEN** a day strip of a gathering of 3 days and day labels of a gathering of 14 days sit in a container that has no width, such as a hidden one
- **THEN** the strip shows one cell per day and the labels name only the first and the last day

### Requirement: Layout of a container follows the text size
A layout that follows the width of its container SHALL take its form again when the root font size changes, also when the width of the container in pixels stays the same.

#### Scenario: Larger text in the same container
- **WHEN** the member list stands in a container 1280 px wide at a root font size of 16 px and the root font size changes to 32 px while the container keeps its width in pixels and reports no resize
- **THEN** the group "Sections", in German "Register", moves into the closed disclosure "More filters", in German "Weitere Filter", because the container now measures 40rem

#### Scenario: Smaller text again
- **WHEN** the root font size of that page changes back from 32 px to 16 px without a resize of the container
- **THEN** the chips of the group "Sections", in German "Register", stand open again without the disclosure

### Requirement: Focus after a failed request
Once a request has failed unexpectedly, the pressed button SHALL be enabled again and have the focus. Neither the start nor the end of the request SHALL drop the focus to the body of the page.

In each scenario below the server answers the request with status 500.

#### Scenario: Send of the invitations
- **WHEN** an organizer presses "Send {count} invitations", in German "{count} Einladungen senden", in the step "Check" of the invite page of a gathering, and `POST` of the invitations fails
- **THEN** the step shows "This did not work. If it happens again, tell the operator the error {id}.", in German "Das hat nicht geklappt. Passiert es wieder, nenne dem Betreiber den Fehler {id}.", and "Send {count} invitations" is enabled and has the focus

#### Scenario: Save of a line-up
- **WHEN** an organizer ticks a member on the line-up page of a project, and once more on the line-up page of a gathering, presses "Save", in German "Speichern", and the save fails
- **THEN** each page shows "This did not work. If it happens again, tell the operator the error {id}.", in German "Das hat nicht geklappt. Passiert es wieder, nenne dem Betreiber den Fehler {id}.", and "Save" is enabled and has the focus

#### Scenario: Sign-in
- **WHEN** someone enters a mail address on the sign-in page and presses "Send sign-in link", in German "Anmeldelink senden", and the request fails, and someone presses "Sign in", in German "Anmelden", on the page of a sign-in link and the confirmation fails
- **THEN** each page shows "This did not work. If it happens again, tell the operator the error {id}." and the pressed button is enabled and has the focus

#### Scenario: Step "Check the change"
- **WHEN** an organizer presses "Save and add to the project", in German "Speichern und ins Projekt hängen", in the step "Check the change" and the save fails before the server took it
- **THEN** the step shows "This did not work. If it happens again, tell the operator the error {id}." and "Save and add to the project" is enabled and has the focus

#### Scenario: Controls of a gathering
- **WHEN** an organizer presses "Take back {name}" in the list "Taken out" of the overview, and "Revoke link", in German "Link widerrufen", on the page of an invitation, and each request fails
- **THEN** each control shows "This did not work. If it happens again, tell the operator the error {id}." and the pressed button is enabled and has the focus

#### Scenario: Controls of a member of a project
- **WHEN** an organizer presses "Add to the line-up", in German "Von Hand eintragen", on the page of an asked member, and "Revoke link" in the section "Link to the project", and each request fails
- **THEN** each section shows "This did not work. If it happens again, tell the operator the error {id}." and the pressed button is enabled and has the focus

#### Scenario: Send in a dialog
- **WHEN** an organizer presses "Notify", in German "Benachrichtigen", in the dialog of the overview of a gathering, "Send reminders", in German "Erinnerungen senden", in the dialog "Remind members?", in German "Mitglieder erinnern?", and "Send reminders" in the dialog "Remind the line-up?", and each send fails
- **THEN** each dialog stays open, shows "This did not work. If it happens again, tell the operator the error {id}." and its send button is enabled and has the focus

#### Scenario: Retry after a failed load
- **WHEN** a list fails to load, an organizer presses "Try again", in German "Erneut versuchen", in its alert and the load fails again, and a page fails to load, someone presses "Try again" on that page and the load fails again
- **THEN** the alert and the page still stand and the pressed "Try again" is enabled and has the focus

### Requirement: Limits of the focus after a failed request
The rule "Focus after a failed request" SHALL hold unless the person has moved the focus to another control, or to the main area with the skip link, during the request. A main area that already had the focus when the person pressed the button SHALL not count as moved. The requirements "Own focus rule of a control", "Focus after a retry whose page was left" and "Focus after retries of several parts" are exceptions to the rule.

#### Scenario: Focus moved during the request
- **WHEN** an organizer presses "Revoke link", in German "Link widerrufen", on the page of an invitation, moves the focus to another link of the page while the request runs and the request fails
- **THEN** the focus stays on that link

#### Scenario: Skip link during a save that fails
- **WHEN** an organizer presses "Save", in German "Speichern", in the form of a member, presses the skip link while the save runs and the save fails with status 500
- **THEN** the form shows "This did not work. If it happens again, tell the operator the error {id}.", in German "Das hat nicht geklappt. Passiert es wieder, nenne dem Betreiber den Fehler {id}.", "Save" is enabled and the main area has the focus

#### Scenario: Skip link during a retry that fails
- **WHEN** the list of members fails to load, an organizer presses "Try again", in German "Erneut versuchen", presses the skip link while the list loads and the load fails again
- **THEN** the alert stands, "Try again" is enabled and the main area has the focus

#### Scenario: Skip link during a retry that shows a new alert
- **WHEN** the line-up and the asked members of a project fail to load, an organizer presses "Try again" in the section "Line-up", in German "Mitwirkende", presses the skip link while they load and only the asked members fail again
- **THEN** the alert stands in the section "Asked", in German "Angefragt", and the main area has the focus

#### Scenario: Main area had the focus before a save that fails
- **WHEN** an organizer presses the skip link on the form of a member, "Save" is then pressed without taking the focus, as a click in Safari does, and the save fails with status 500
- **THEN** "Save" is enabled and has the focus

### Requirement: Own focus rule of a control
A control that moves the focus to a notice, a title or a refused field after a failure SHALL keep that rule instead of the rule "Focus after a failed request". A refused field SHALL not take the focus from a main area to which the person moved it during the request. After a request that succeeds, each control SHALL keep its own focus rule.

#### Scenario: Refusal keeps its own target
- **WHEN** the server refuses a save of the form of a member with 422 for the field "Mail address"
- **THEN** the focus is on the field "Mail address", not on "Save"

#### Scenario: Skip link during a save that is refused
- **WHEN** an organizer presses "Save" in the form of a member, presses the skip link while the save runs and the server refuses the save with 422 for the field "Mail address"
- **THEN** the field "Mail address" shows its error and the main area has the focus

### Requirement: Focus in menus and dialogs after a failed request
For an item of a menu, which closes with the press, the rules "Focus after a failed request" and "Focus after a refusal without a field" SHALL put the focus on the trigger of the menu. In an open dialog the focus SHALL never leave the dialog. The question before a destructive action follows "Failure in the question".

#### Scenario: Sign-out from the menu
- **WHEN** an organizer opens the menu "Account of {name}", in German "Konto von {name}", presses "Sign out", in German "Abmelden", and the server answers with status 500
- **THEN** "This did not work. If it happens again, tell the operator the error {id}." stands next to the trigger and the trigger has the focus

### Requirement: One request per press
A press while the request of a button runs SHALL start no second request.

#### Scenario: Second press while running
- **WHEN** an organizer presses "Notify" in the dialog of the overview of a gathering and presses it again before the server answers
- **THEN** exactly one `POST` of the notification goes out

### Requirement: Icon of the client
Every page SHALL name an icon for the browser tab and one for the home screen of a phone. The icon SHALL show a white, small "a" of the serif typeface on the primary colour of the light colour scheme, in both colour schemes. The server SHALL serve both without a sign-in.

#### Scenario: Browser tab
- **WHEN** a person without a session opens the sign-in page
- **THEN** the browser tab shows the icon

#### Scenario: Home screen of a phone
- **WHEN** a person adds a page of Adunata to the home screen of a phone
- **THEN** the home screen shows the icon and no picture of the page

### Requirement: Question before a destructive action
A press on a button that deletes a member, a section, a project or a gathering, removes a member from a line-up, stops asking a member, takes a member off a gathering or cancels a gathering SHALL not send the request of that action and SHALL open a modal dialog with the role `alertdialog`. The action SHALL happen only after a press on the confirming button of that dialog. No such action SHALL start a period in which it can be withdrawn.

#### Scenario: Press opens the question
- **WHEN** an organizer presses "Delete member", in German "Mitglied löschen", on the form of Anna Bergmann
- **THEN** no request to delete goes out and a dialog with the role `alertdialog` and the title "Delete Anna Bergmann?", in German "Anna Bergmann löschen?", is open

#### Scenario: Nothing to withdraw
- **WHEN** an organizer opens a page with one of these actions and presses its button
- **THEN** the page shows no withdraw button, no button that stops a time, no bar that runs down and no number of seconds

### Requirement: Title and description of the question
The title of the question SHALL be a question that names the person or the thing of the action. Its description SHALL be the sentence of consequence that the page shows for the action, and it SHALL be the accessible description of the dialog. An action without a sentence of consequence SHALL have a question without a description.

#### Scenario: Description from the page
- **WHEN** an organizer presses "Delete member" on the form of Anna Bergmann
- **THEN** the dialog has the accessible name "Delete Anna Bergmann?" and the accessible description "This also removes all invitations, responses and waiting mail of Anna Bergmann.", in German "Das entfernt auch alle Einladungen, Rückmeldungen und wartenden Mails von Anna Bergmann."

#### Scenario: No sentence of consequence
- **WHEN** an organizer presses "Delete gathering", in German "Treffen löschen", on a gathering whose section "Delete gathering" shows no sentence of consequence
- **THEN** the dialog shows its title and its two buttons and has no description

### Requirement: Text of an open question
An open question SHALL keep the title and the description it opened with, also when the data of the page loads again, changes or is gone, so the organizer confirms what they read. Only the question before cancelling a gathering SHALL change its description once, as "Number of mails in the question before cancelling a gathering" of `gatherings` describes. A page that gives way to "Page that does not load" or to another page, because its data answers with an error, closes the question with it.

#### Scenario: Data changes behind the question
- **WHEN** an organizer presses "Delete gathering" on a gathering whose sentence of consequence reads "12 members get the cancellation mail. All responses are lost." and the overview then loads again with 11 such members
- **THEN** the description of the open question still reads "12 members get the cancellation mail. All responses are lost."

#### Scenario: Data goes behind the question
- **WHEN** the question of a deletion is open and a new load of the data of the page gets no answer from the server
- **THEN** the question stays open with its title and its description

### Requirement: Buttons of the question
The question SHALL have exactly two buttons: "Back", in German "Zurück", with the variant `outline`, and a confirming button whose label equals the label of the button that opened the question. When the question opens, the focus SHALL be on "Back", so Enter right after the press confirms nothing.

#### Scenario: Labels
- **WHEN** an organizer presses "Remove from the line-up", in German "Aus den Mitwirkenden nehmen", on the page of Clara Grün
- **THEN** the question shows "Back", in German "Zurück", and "Remove from the line-up", in German "Aus den Mitwirkenden nehmen", and no button that closes it with a cross

#### Scenario: Enter after the press
- **WHEN** an organizer activates "Delete member" with the keyboard and presses Enter again once the question is open
- **THEN** the focus was on "Back", the question closes and no request to delete goes out

### Requirement: Closing the question
"Back" and Escape SHALL close the question, send nothing and put the focus on the button that opened it. A press outside the question SHALL not close it. While the question is open, the focus SHALL never move to an element outside it.

#### Scenario: Escape
- **WHEN** the question "Delete Anna Bergmann?" is open and the organizer presses Escape
- **THEN** the question closes, no request to delete goes out and "Delete member" has the focus

#### Scenario: Press outside
- **WHEN** the question "Delete Anna Bergmann?" is open and the organizer presses on the page behind it
- **THEN** the question stays open and no request goes out

#### Scenario: Tab stays inside
- **WHEN** the question is open and the organizer presses Tab three times
- **THEN** the focus is on "Back" or on the confirming button after each press

### Requirement: Question while its request runs
A press on the confirming button SHALL send the request of the action once. While that request runs, "Back" SHALL be disabled, the confirming button SHALL be locked and keep the focus, and neither Escape nor "Back" SHALL close it. After a success the question SHALL close and the page SHALL do what the action names as its outcome.

#### Scenario: Two quick presses
- **WHEN** an organizer presses the confirming "Delete member" twice before the server answers
- **THEN** exactly one request to delete goes out

#### Scenario: Escape during the request
- **WHEN** the request of the confirmed action runs and the organizer presses Escape
- **THEN** the question stays open, "Back" is disabled and the confirming button has `aria-disabled="true"` and the focus

### Requirement: Failure in the question
After a request that fails unexpectedly the question SHALL stay open, show the text that "Text of a failed action" gives, as an `Alert` of the kind error in a region with `role="alert"` inside the dialog, enable both buttons and put the focus on the confirming button. A new press on the confirming button SHALL send the request again. Closing and opening the question SHALL remove the alert.

#### Scenario: Server fails
- **WHEN** an organizer confirms each of the eight questions and the server answers each request with status 500
- **THEN** each question stays open, shows "This did not work. If it happens again, tell the operator the error {id}." inside the dialog and its confirming button is enabled and has the focus

#### Scenario: Failure is gone after a new opening
- **WHEN** a question shows "This did not work. If it happens again, tell the operator the error {id}.", the organizer presses "Back" and opens the question again
- **THEN** the question shows no alert

### Requirement: Look of the confirming button
The confirming button of the question SHALL be filled with the error colour. Its label SHALL reach a contrast of at least 4.5:1 against its fill in the light and in the dark colour scheme, at rest and on hover. While the operating system forces its own colours, both buttons of the question SHALL keep a visible edge and a readable label. The button on the page that opens the question SHALL keep the variant `outline` and carry no alert colour.

#### Scenario: Contrast in both schemes
- **WHEN** the question "Delete Anna Bergmann?" is open in the light and in the dark colour scheme and the pointer rests on the confirming button and then leaves it
- **THEN** the label of the confirming button reaches at least 4.5:1 against the fill of the button in each of the four states

#### Scenario: Forced colours
- **WHEN** the question is open while the operating system forces its own colours
- **THEN** "Back" and the confirming button each show an edge and their label

#### Scenario: Button on the page
- **WHEN** an organizer opens a page that offers one of the eight actions
- **THEN** the button of the action has the variant `outline` and no alert colour

### Requirement: Backdrop of a dialog
A dialog that locks the page behind it SHALL darken that page with half transparent black in the light and in the dark colour scheme, without a blur. The dialog SHALL have an edge of 1 px in the colour of the edge of a control, which sets it apart in the dark colour scheme, where its surface is close to the darkened page.

#### Scenario: Backdrop in both schemes
- **WHEN** an organizer opens the question "Delete Anna Bergmann?" or the dialog "Notify the line-up?" in the light and in the dark colour scheme
- **THEN** black at 50 % covers the whole page behind the dialog and the dialog has an edge of 1 px in the colour of the edge of a field

### Requirement: Narrow question
The question SHALL wrap a title, a name and a label without cutting them. At 320 px and at 390 px with text at 200 % it SHALL scroll only vertically, and both buttons SHALL be reachable with their whole label.

#### Scenario: Name of 100 characters
- **WHEN** an organizer opens the question of the deletion of a gathering, a project, a member and a section, each with a title or name of 100 characters without spaces, at 320 px and at 390 px with text at 200 %
- **THEN** each question shows the whole word in its title, scrolls only vertically and shows both buttons with their whole label

#### Scenario: Long label
- **WHEN** an organizer with a German interface opens the question of "Aus den Mitwirkenden nehmen" at 390 px with text at 200 %
- **THEN** the label of the confirming button wraps and is not cut

### Requirement: List controls on the page colour
Controls that act on a list, such as search, filters and sorting, SHALL stand on the page colour and be filled with it, also while they are disabled. The same controls inside a form SHALL keep the surface colour, except that a disabled search field there has the look of a disabled field. The buttons "Previous" and "Next", in German "Zurück" and "Weiter", that turn the pages of a list are no such controls and SHALL keep the surface colour and an edge.

#### Scenario: Controls of the member list
- **WHEN** an organizer opens the member list in light and in dark colours at 390 px with "More filters", in German "Weitere Filter", expanded
- **THEN** the search field, the trigger "More filters" and each of the chips "All", "Active" and "Inactive" and the section chips that is not chosen have the computed background colour of the page, and a chosen chip shows the selected surface

#### Scenario: Controls of the overview of a gathering
- **WHEN** an organizer opens the overview of a gathering in light and in dark colours at 390 px with "More filters", in German "Weitere Filter", expanded
- **THEN** the search field, the status chips, the trigger "More filters", each chip of sections, beds and cars that is not chosen and the selects "Sort by", in German "Sortieren nach", and "Group by", in German "Gruppieren nach", have the computed background colour of the page

#### Scenario: Order of the list of gatherings
- **WHEN** an organizer opens the list of gatherings in light and in dark colours
- **THEN** the chip "By project" or "By date", in German "Nach Projekt" or "Nach Datum", that is not chosen has the computed background colour of the page and the chosen one shows the selected surface

#### Scenario: Same controls inside a form
- **WHEN** an organizer opens the page "Set line-up", in German "Mitwirkende festlegen", of a project at `/projects/:id/line-up`
- **THEN** its search field and its chips that are not chosen have the computed background colour of a card, not of the page

#### Scenario: Paging buttons on the surface colour
- **WHEN** an organizer opens the second page of a member list longer than one page in light and in dark colours
- **THEN** the buttons "Previous" and "Next", in German "Zurück" and "Weiter", have the computed background colour of a card and an edge of 1 px

#### Scenario: Edge and forced colours stay
- **WHEN** the operating system forces its own colours and an organizer opens the member list
- **THEN** the search field, the chips and the trigger "More filters" still show their edge of 1 px, and a chosen chip its edge of 3 px in the colour of the system for a selection

### Requirement: Look of a disabled field
A field that is disabled or read-only SHALL have a fill and a solid edge of 1 px in the separator colour and its text in the text colour at full opacity. That holds for text fields, selects, search fields in a form, day fields and checkboxes. The chevron of a select SHALL have the soft text colour, and the check mark of a checkbox the text colour.

#### Scenario: Empty disabled field
- **WHEN** an organizer sees an empty disabled field next to an empty open one, in light and in dark colours
- **THEN** the disabled one is filled in the separator colour and the open one in the surface colour

#### Scenario: Contrast of a locked value
- **WHEN** the test of contrast measures the text of a read-only field in light and dark
- **THEN** it reaches at least 4.5:1 against the fill

#### Scenario: Form that saves
- **WHEN** a form disables its fields while it saves
- **THEN** each field has this look until the server answers and keeps its size

### Requirement: Disabled field with an error or under forced colours
A disabled field with an error SHALL keep its fill and have the edge of a field with an error. While the operating system forces its own colours, text and edge of a disabled field SHALL have the system colour for disabled text, and the check mark of a checkbox SHALL stay visible.

#### Scenario: Setting locked while its form is open
- **WHEN** the server refuses a setting because the operator set it meanwhile
- **THEN** its read-only field is filled in the separator colour and has an edge of 2 px in the colour of errors

### Requirement: Explanation at an icon
A button with only an icon that explains something SHALL show its explanation as a tooltip while a mouse is over it or over the tooltip, while it has the keyboard focus, also when the browser scrolls it into view, and after a tap. A tap beside it and Escape SHALL close the tooltip, and Escape SHALL leave the focus where it is. The accessible name of the button SHALL hold the explanation, and a screen reader SHALL not read it twice.

#### Scenario: Repeated taps
- **WHEN** someone taps such a button twice on a phone and then beside it
- **THEN** the tooltip stays open after the second tap and closes after the tap beside it

#### Scenario: Keyboard focus below the edge of the window
- **WHEN** someone moves the focus with Tab to such a button below the edge of the window and then presses Escape
- **THEN** the tooltip stands open after the scrolling, and Escape closes it while the button keeps the focus

### Requirement: Look of an explanation
The tooltip SHALL be inverted, with the text colour as its fill and the page colour as its text of 0.875rem, have an arrow in line with the icon on the side that faces it and cast no shadow. Where the value stands below its label, the tooltip SHALL stand below the value, or right above the icon when the window has no room there. It SHALL wrap inside the window with a distance of 16 px to its edges. It SHALL stand in the landmark `main`.

#### Scenario: Narrow window
- **WHEN** someone opens a tooltip at 390 px with text at 200 %
- **THEN** the whole sentence is inside the window

#### Scenario: No room below the value
- **WHEN** the explanation of a lock is open at 390 px and the value below the label ends at the lower edge of the window
- **THEN** the tooltip stands above the lock and its arrow touches the icon

### Requirement: Focus after a successful retry of a part
When "Try again", in German "Erneut versuchen", in the alert of a part of a page loads everything it asked for, the focus SHALL move to the heading of that part. A part without a heading of its own SHALL use the main heading of the page. The heading SHALL take the focus without being a stop in the Tab order. The focus SHALL not stay on the body of the page.

#### Scenario: Lists with only the main heading
- **WHEN** the list of members, the list of gatherings or the list of sections fails to load and an organizer presses "Try again", which succeeds
- **THEN** the list shows and the main heading, "Members", "Gatherings" or "Sections", in German "Mitglieder", "Treffen" or "Register", has the focus

#### Scenario: Choice of members to invite
- **WHEN** a list of the invite page of a gathering fails to load and an organizer presses "Try again", which succeeds
- **THEN** the choice shows and the main heading "Invite members", in German "Mitglieder einladen", has the focus

#### Scenario: Form of a section
- **WHEN** the members fail to load on the page that adds a section, and once more on the page that edits Alto, and an organizer presses "Try again" in the alert of the form, which succeeds
- **THEN** the list "Members" shows and the main heading, "Add section" or "Edit Alto", in German "Register hinzufügen" or "Alto bearbeiten", has the focus

#### Scenario: Deletion of a section
- **WHEN** the members fail to load on the page that edits Alto and an organizer presses "Try again" in the section "Delete section", in German "Register löschen", which succeeds
- **THEN** the section says how many members Alto has and its heading "Delete section" has the focus

#### Scenario: Gatherings and line-up of a project
- **WHEN** the gatherings of a project, and once more its line-up, fail to load and an organizer presses "Try again" in that section, which succeeds
- **THEN** the section shows what loaded and its heading, "Gatherings" or "Line-up ({count})", in German "Treffen" or "Mitwirkende ({count})", has the focus

#### Scenario: Asked members of a project
- **WHEN** only the asked members of a project fail to load, an organizer presses "Try again" in the section "Asked", in German "Angefragt", and the retry returns one asked member
- **THEN** the heading "Asked (1)", in German "Angefragt (1)", stands on the page and has the focus

#### Scenario: Asked members after a lost connection
- **WHEN** the request for the asked members of a project gets no answer at all, an organizer presses "Try again" in the section "Asked" and the retry returns one asked member
- **THEN** the heading "Asked (1)" stands on the page and has the focus

#### Scenario: Heading leaves the Tab order alone
- **WHEN** one of these headings has the focus after a retry
- **THEN** its `tabIndex` is -1

### Requirement: Focus when a retried part has nothing to show
When a part leaves the page after a successful "Try again", in German "Erneut versuchen", because it has nothing to show, the main heading of the page SHALL have the focus.

#### Scenario: Nobody is asked
- **WHEN** only the asked members of a project fail to load, an organizer presses "Try again" in the section "Asked", in German "Angefragt", and the retry returns no asked member
- **THEN** the section "Asked" is gone and the main heading with the name of the project has the focus

### Requirement: Limits of the focus after a retry of a part
The focus SHALL move to the heading only while it is still on "Try again", in German "Erneut versuchen", or on the body of the page, or on a main area that already had the focus when the person pressed "Try again". It SHALL stay on a main area to which the person moved it with the skip link during the load.

#### Scenario: Focus moved during the load
- **WHEN** an organizer presses "Try again" in the form of a section, moves the focus to "Save", in German "Speichern", while the members load and the load succeeds
- **THEN** the list "Members", in German "Mitglieder", shows and "Save" still has the focus

#### Scenario: Skip link during the load
- **WHEN** the list of members fails to load, an organizer presses "Try again", presses the skip link while the list loads and the load succeeds
- **THEN** the list shows and the main area has the focus

#### Scenario: Main area had the focus before the retry
- **WHEN** the list of members fails to load, an organizer presses the skip link, "Try again" is then pressed without taking the focus, as a click in Safari does, and the load succeeds
- **THEN** the list shows and the main heading "Members", in German "Mitglieder", has the focus

### Requirement: Focus after a retry that fails again
When the retry fails again, "Try again", in German "Erneut versuchen", SHALL have the focus, as "Focus after a failed request" describes. When that "Try again" has left the page, the one of the first alert that this retry made appear SHALL have it, and never the one of a part that had failed before or that this retry did not load. When no such alert appeared and the warning about the last state stands above the page, its "Try again" SHALL have the focus.

#### Scenario: Only the last state fails again
- **WHEN** the list of members failed to load, the sections are out of date, an organizer presses "Try again" in place of the list, the members load and the sections fail again
- **THEN** "Try again" in the warning above the page has the focus

#### Scenario: Retry fails again
- **WHEN** the list of members fails to load, an organizer presses "Try again" and the load fails again
- **THEN** the alert stands, "Try again" is enabled and has the focus, and the main heading does not have it

#### Scenario: Only the asked members fail again
- **WHEN** the line-up and the asked members of a project fail to load, an organizer presses "Try again" in the section "Line-up" and only the asked members fail again
- **THEN** "Try again" in the section "Asked", in German "Angefragt", has the focus

#### Scenario: Gatherings fail again beside the asked members
- **WHEN** the gatherings, the line-up and the asked members of a project fail to load, an organizer presses "Try again" in the section "Gatherings", in German "Treffen", and then in the section "Line-up", in German "Mitwirkende", the line-up loads, the gatherings fail again and then the asked members fail again
- **THEN** "Try again" in the section "Asked" has the focus and the one in the section "Gatherings" does not

#### Scenario: Gatherings fail for the first time during the retry
- **WHEN** the line-up and the asked members of a project fail to load while its gatherings still load, an organizer presses "Try again" in the section "Line-up", the gatherings fail, the line-up loads and then the asked members fail again
- **THEN** "Try again" in the section "Asked" has the focus and the one in the section "Gatherings" does not

### Requirement: Alert after the end of a retry
An alert that first appears after a retry is over SHALL not take the focus because of that retry.

#### Scenario: Another part fails long after the retry
- **WHEN** an organizer presses "Try again" in the section "Line-up", moves the focus to the main heading, only the asked members fail again and load later, the focus returns to the body of the page and then the gatherings fail to load
- **THEN** the focus stays on the body of the page and "Try again" in the section "Gatherings" does not have it

### Requirement: Focus after a retry whose page was left
When the person has left the page while "Try again", in German "Erneut versuchen", loads, the result SHALL not move the focus. This SHALL hold whether the retry succeeds or fails, and also when the person has come back to the page since. A person who presses "Try again" while another page is already opening SHALL count as having left the page.

#### Scenario: Page left during the retry
- **WHEN** an organizer presses "Try again" in the section "Line-up" of a project, opens another project while the line-up loads, the focus is on the body of the page and the line-up of the other project fails to load
- **THEN** the focus stays on the body of the page and "Try again" of the other project does not have it

#### Scenario: Retry succeeds after another project was opened
- **WHEN** an organizer presses "Try again" in the section "Line-up" of a project, opens another project whose section "Line-up" shows, the focus is on the body of the page and the retry of the first project succeeds
- **THEN** the focus stays on the body of the page and the heading "Line-up ({count})" of the other project does not have it

#### Scenario: Retry pressed while another project opens
- **WHEN** an organizer opens another project, presses "Try again" in the section "Line-up" of the first one, which still shows while the other one loads, the other project shows, the focus is on the body of the page and the retry succeeds
- **THEN** the focus stays on the body of the page and the heading "Line-up ({count})" of the other project does not have it

#### Scenario: Back on the page before the retry fails
- **WHEN** an organizer presses "Try again" in the section "Line-up" of a project, opens another project, goes back while the retry still loads, the focus is on the body of the page and the retry fails
- **THEN** the alert stands in the section "Line-up" and the focus stays on the body of the page

### Requirement: Focus after retries of several parts
While a "Try again", in German "Erneut versuchen", that was pressed later still loads, the focus SHALL wait for the result of that one, whether the earlier retry succeeds or fails. An earlier retry of the same part SHALL not end that wait.

#### Scenario: Another part retried afterwards
- **WHEN** the gatherings and the line-up of a project fail to load, an organizer presses "Try again" in the section "Gatherings" and then in the section "Line-up", in German "Mitwirkende", and the gatherings load before the line-up does
- **THEN** the focus moves to the heading "Line-up ({count})", in German "Mitwirkende ({count})", once the line-up has loaded, and not to the heading "Gatherings" before

#### Scenario: Earlier retry fails while a later one loads
- **WHEN** the gatherings and the line-up of a project fail to load, an organizer presses "Try again" in the section "Gatherings" and then in the section "Line-up", and the gatherings fail again before the line-up has an answer, once with status 500 and once without any answer
- **THEN** the focus stays off "Try again" in the section "Gatherings" while the line-up loads, moves to the heading "Line-up ({count})" when the line-up loads and to "Try again" in the section "Line-up" when it fails again

#### Scenario: Part retried twice
- **WHEN** the gatherings and the line-up of a project fail to load, an organizer presses "Try again" in the section "Gatherings" and then in the section "Line-up", the alert of the line-up appears anew while the sections still load, the organizer presses its "Try again" too, the first retry of the line-up ends and the gatherings fail again
- **THEN** the focus stays off "Try again" in the section "Gatherings" and moves to the heading "Line-up ({count})" once the line-up has loaded

### Requirement: Columns of the organizer area
The pages `/gatherings`, `/gatherings/<id>`, `/gatherings/<id>/line-up`, `/projects/<id>`, `/projects/<id>/line-up`, `/projects/<id>/members/<memberId>`, `/members`, `/settings` and `/settings/sections` SHALL use the whole frame. Every other page of the organizer area SHALL put its content below the heading row into a narrow column of at most 34rem at the left edge of the frame. The room beside the column SHALL stay empty, except for the second group that "Pages with two groups" allows.

#### Scenario: Form in the narrow column
- **WHEN** an organizer opens the form of a project, of a member, of a section or of a table of settings, or the choice of members to invite at 1280 px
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
- **WHEN** a signed-in organizer changes to another page of the organizer area and the request that checks the session again fails within 1 second after the press, without an answer or with an answer that reports an error of the server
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

### Requirement: No frame before the session is known
Until the session is known on the first load, a page of the organizer area and an unknown address SHALL show no frame, neither header nor main area nor footer. The spinner of "Sign of the start" or the lines of "Words of the start" MAY stand there meanwhile, because they belong to no frame.

#### Scenario: Session still loads
- **WHEN** someone opens `/members` and the request for the session has not answered yet
- **THEN** the page shows no header, no main area and no footer
- **AND** once the session is there, the frame of the organizer area shows without the narrow frame before it

#### Scenario: Session takes longer than 1 second
- **WHEN** someone opens `/members` or an unknown address, the texts are there and the session has no answer after 1 second
- **THEN** the window shows the spinner of the start and no header, no main area and no footer

### Requirement: Steady frame between pages
The left edge of the content and the top of the main heading SHALL stand at the same place on every page of the organizer area whose breadcrumbs fit on one line. The overview of a gathering SHALL keep the links to the previous and the next gathering where other pages have their main heading, with its place line below them and its main heading right below that line. While the next page loads, the frame SHALL stay.

#### Scenario: Change between pages
- **WHEN** an organizer opens the list of members, the form of a member, the page "Settings", the form of a table of settings, the form of a section and the form of a gathering one after another, at 1280 px and at 390 px
- **THEN** the left edge and the top of the main heading are the same on all six pages within 1 px, and so is the left edge of the name of the ensemble

#### Scenario: Overview of a gathering
- **WHEN** an organizer opens the overview of a gathering at 1280 px and at 390 px
- **THEN** the row of the links to the previous and the next gathering has the left edge and the top that the main heading has on the list of members, within 1 px, and the place line and then the main heading follow below it at the same left edge

#### Scenario: Next page loads
- **WHEN** an organizer chooses "Members" on the gathering list and the request for the members has not answered yet
- **THEN** sidebar, main area and footer of the frame stay the same elements

### Requirement: Row for the breadcrumbs
Above the main heading every page of the organizer area SHALL reserve a row of at least 2.75rem for the breadcrumbs, which SHALL stay empty on a page without them. In the wide form the row SHALL start 1rem below the edge of the window, at the height of the name of the ensemble in the sidebar. In the narrow form it SHALL stand directly below the header.

#### Scenario: Row on the first level
- **WHEN** an organizer opens the list of members at 1280 px and at 390 px
- **THEN** the row above the main heading is empty and 44 px high
- **AND** it starts 16 px below the edge of the window at 1280 px and at the lower edge of the header at 390 px, each within 1 px, and the main heading starts at its lower edge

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

### Requirement: Action bar and focus
A bar that sticks to the bottom of the window SHALL never cover the field that has the focus. In a window lower than 30rem, measured with the text size of the page, the bar SHALL not stick and SHALL stand at the end of its form.

#### Scenario: Focus near the bar
- **WHEN** an organizer moves with Tab through the form of a section with 22 members and through the form "Edit Contact" at 1280 by 800 px and at 390 by 844 px
- **THEN** each focused field stands fully above the bar

#### Scenario: Low window
- **WHEN** an organizer opens the form of a section with 22 members at 1280 by 470 px, and at 390 by 844 px with text at 200 %
- **THEN** the bar stands right below the last row and nowhere else while the page scrolls, and the page keeps no scroll padding for it

### Requirement: Fields follow the primary pointer
On a device whose primary pointer is coarse, a day field and a select SHALL be the native controls of the device. On every other device a day field SHALL open the calendar of Adunata and a select SHALL open a list in the look of its menus. The highlighted option of that list SHALL have an outline in the highlight colour while the operating system forces its own colours. The width of the window SHALL not matter. A field SHALL keep its kind while its form is open.

#### Scenario: Phone
- **WHEN** a member opens the response form on a phone and chooses "Only part of the time", in German "Nur zeitweise"
- **THEN** the days of arrival and departure are native day fields that carry the days of the gathering as their limits

#### Scenario: Narrow window on a computer
- **WHEN** an organizer with a mouse opens the form of a member in a window 390 px wide and opens the select "Section"
- **THEN** the list of Adunata opens

#### Scenario: Large tablet
- **WHEN** an organizer opens the form of a gathering on a tablet 1280 px wide that is used by touch
- **THEN** the first day is a native day field

#### Scenario: Option that stands for no value
- **WHEN** an organizer chooses "No section", in German "Kein Register", in either kind of select and saves the member
- **THEN** the member has no section

### Requirement: Native day field inside its form
A native day field SHALL have the look of the other fields and SHALL stay inside its form.

#### Scenario: Narrow screen
- **WHEN** a native day field stands in a form at 390 px, with the text at 100 % and at 200 %
- **THEN** no part of the field lies outside the form and the page does not scroll sideways

### Requirement: Calendar closes after a choice
Choosing a day in the calendar SHALL close it and move the focus to its field. Turning the month SHALL leave the calendar open.

#### Scenario: Choose a day
- **WHEN** an organizer opens the calendar of the first day and chooses a day
- **THEN** the calendar closes and the button of the first day has the focus

#### Scenario: Turn the month
- **WHEN** an organizer turns the calendar to the next month
- **THEN** the calendar stays open and the chosen day stays the same

### Requirement: Two forms of the organizer area
The organizer area SHALL have a wide form with a sidebar and a narrow form with a header. From 62rem the area SHALL show the wide form, below it the narrow one. The page SHALL paint the form of its real width on the first paint. The page SHALL hold the navigation of only one form at a time.

#### Scenario: Width of the change
- **WHEN** an organizer opens the list of members at 992 px and at 991 px, in a browser whose scroll bar takes no room
- **THEN** the page shows the sidebar and no button "Menu", in German "Menü", at 992 px, and the button and no sidebar at 991 px

### Requirement: Width that decides the form
The width of the room that the organizer area stands in SHALL decide its form, never the width of the window. It SHALL be measured in rem, without the scroll bar, without the safe area on the left and right and with the text size of the page. The area fills the rest of the window, so where a requirement of the organizer area names a width of the window, it SHALL mean the width of that room.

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
A destination SHALL be a link over the whole width of the sidebar or of the dialog without the safe area on the left, at least 2.75rem high, with its text at the left. A line of 1 px in the separator colour SHALL separate two destinations. A destination that is not the current one SHALL have the weight 500, the text colour and an underline of 1 px in the colour of the edge of a control.

#### Scenario: Other destinations
- **WHEN** an organizer is on the list of members
- **THEN** the destinations "Gatherings" and "Settings" show the weight 500, the text colour and an underline of 1 px in the colour of the edge of a control

### Requirement: Look of the current destination
The current destination SHALL have a bar of 3 px in the primary colour over its whole height at its left edge, the selected surface, the weight 600 and an underline of 2 px in the primary colour.

#### Scenario: Current destination
- **WHEN** an organizer is on the list of members, in the light and in the dark colour scheme
- **THEN** the destination "Members" shows bar, selected surface, weight 600 and underline of 2 px, and the other destinations show none of them

#### Scenario: Forced colours
- **WHEN** the operating system forces its own colours
- **THEN** the current destination still shows its bar, its weight and its thicker underline

### Requirement: Destination under the pointer and with the focus
Under the pointer the underline of a destination that is not the current one SHALL take the text colour, and its surface SHALL stay as it is. A destination runs from edge to edge of the sidebar or of the dialog without the safe area on the left, so its outline of the focus SHALL lie inside it, in place of the gap outside the control that "Focus indicator" asks for. Between the outline and the bar of the current destination SHALL be 2 px.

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
The button "Menu", in German "Menü", SHALL open a dialog of the same name at the left edge of the window. Its content SHALL be as high as the window and SHALL scroll in itself when it is higher. From top to bottom it SHALL hold the button "Close", in German "Schließen", with an icon and its text, the destinations and, at its lower end, the account menu.

#### Scenario: Open on a phone
- **WHEN** an organizer presses "Menu" at 390 by 844 px
- **THEN** a dialog with the accessible name "Menu" as wide as the window stands at the left edge with "Close", the three destinations and the account menu

#### Scenario: Open in a wider window
- **WHEN** an organizer presses "Menu" at 768 by 844 px and at 844 by 390 px
- **THEN** a dialog with the accessible name "Menu" of 288 px stands at the left edge with the same content, and black at 50 % covers the page beside it

#### Scenario: Content Security Policy
- **WHEN** an organizer opens the dialog, opens and closes the account menu in it and closes the dialog, on a page served with the policy of Adunata
- **THEN** the page fires no `securitypolicyviolation` event

### Requirement: Width of the dialog "Menu"
In a window that is at least as high as wide and narrower than 30rem, and in every window narrower than 19rem, the dialog "Menu", in German "Menü", SHALL be as wide as the window. In every other window it SHALL be 18rem wide plus the safe area on the left, at most as wide as the window.

#### Scenario: Limit of the full width
- **WHEN** an organizer opens the dialog at 479 by 844 px, at 480 by 844 px, at 470 by 400 px and at 300 by 250 px
- **THEN** it is as wide as the window at 479 px and at 300 px and 288 px wide in the other two windows

#### Scenario: Enlarged text on a small phone
- **WHEN** an organizer opens the dialog at 320 px with the text at 200 %
- **THEN** the dialog is no wider than the window, scrolls only vertically and every entry can be reached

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

### Requirement: Closing the dialog "Menu"
"Close", in German "Schließen", Escape, a press beside the dialog and every navigation SHALL close the dialog. The exception is a page that, while the dialog is open, changes only the search parameters of its address in the same entry of the history without a choice of the organizer. A window that reaches 62rem SHALL close it too. The dialog SHALL also close when a page that was still loading as it opened arrives, even if that page differs only in the search parameters of its address.

#### Scenario: Escape with the account menu open
- **WHEN** an organizer opens the account menu in the dialog and presses Escape twice
- **THEN** the first press closes the account menu alone and the second one the dialog

#### Scenario: Dialog opened again while the chosen page loads
- **WHEN** an organizer chooses "Members" in the dialog on the gathering list, opens the dialog again before the list of members has loaded and the list then loads
- **THEN** the dialog closes and the main heading of the list of members has the focus

#### Scenario: Dialog opened while the list with the chosen chip loads
- **WHEN** an organizer turns on the chip of a section in the list of members, opens the dialog before the list with that chip has loaded and the list then loads
- **THEN** the dialog closes

### Requirement: Navigation that closes the dialog "Menu"
As a navigation that closes the dialog "Menu", in German "Menü", SHALL count the choice of a destination, also of the page already shown, the choice of the own member entry, a step back or forward in the browser, also to the page still shown while another one loads, and the change to the sign-in page.

#### Scenario: Choose a destination
- **WHEN** an organizer chooses "Members", in German "Mitglieder", in the dialog on the gathering list
- **THEN** the dialog closes and the list of members opens

#### Scenario: Step back while the chosen page loads
- **WHEN** an organizer chooses "Members" in the dialog on the gathering list, opens the dialog again before the list of members has loaded and steps back in the browser
- **THEN** the dialog closes, the gathering list stays and "Menu" has the focus

#### Scenario: Same page without its filter
- **WHEN** an organizer chooses "Members" in the dialog on the list of members with a chosen section, opens the dialog again before the page has loaded and the page then loads
- **THEN** the dialog closes and "Menu" has the focus

#### Scenario: Session ends
- **WHEN** the dialog is open and a request shows that the session has ended
- **THEN** the sign-in page opens without the dialog and scrolls again

### Requirement: Dialog "Menu" that stays open
A page that loads its data again without a navigation SHALL leave the dialog "Menu", in German "Menü", open. So SHALL a page that, while the dialog is open, changes only the search parameters of its address in the same entry of the history without a choice of the organizer, and the choice of a language. The focus SHALL stay where it is in the dialog.

#### Scenario: Page loads again behind the dialog
- **WHEN** an organizer chooses "Try again" on a page that failed to load and opens the dialog before the answer arrives
- **THEN** the page shows its content and the dialog stays open

#### Scenario: Language whose texts still load
- **WHEN** an organizer chooses "Deutsch" in the dialog and the German texts take a while to load
- **THEN** the dialog stays open, the trigger of the account menu keeps the focus, and the texts turn German once they have loaded

#### Scenario: Page cleans its address behind the dialog
- **WHEN** the dialog is open on `/members?sections=none`, the list of members reloads and no member without a section is left
- **THEN** the address becomes `/members`, the dialog stays open and the focus stays where it was in the dialog

### Requirement: Dialog "Menu" while it slides out
A press or a key on the dialog "Menu", in German "Menü", or on the account menu in it SHALL choose nothing while the dialog slides out. The page behind SHALL stay locked until the dialog is gone, so until then neither a press nor Tab reaches it and it does not scroll.

#### Scenario: Press on the closing dialog
- **WHEN** motion is on, an organizer closes the dialog and presses a destination in it while it slides out
- **THEN** the page stays the same

#### Scenario: Enter in the closing dialog
- **WHEN** motion is on, a destination has the focus and an organizer presses Escape and then Enter while the dialog slides out
- **THEN** the page stays the same and "Menu" has the focus once the dialog is gone

#### Scenario: Press on the account menu in the closing dialog
- **WHEN** motion is on, the account menu is open in the dialog, an organizer steps back in the browser and presses "Sign out", in German "Abmelden", while the dialog slides out
- **THEN** the session stays

#### Scenario: Page behind the closing dialog
- **WHEN** motion is on, an organizer presses "Close" and then presses Tab while the dialog slides out
- **THEN** the focus stays in the dialog, and the computed `overflow` of `body` is `hidden` until the dialog is gone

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

### Requirement: Landmarks of the organizer area
A page of the organizer area SHALL have one banner, one main area and, with a legal link, one footer. In the wide form the banner SHALL be the whole sidebar with the navigation "Main navigation", in German "Hauptnavigation", in it. In the narrow form that navigation SHALL be in the dialog. The destinations SHALL be links in a list.

#### Scenario: Automatic check
- **WHEN** axe checks the list of members and the form of a gathering, each at 1280 px, at 390 px and at 390 px with the dialog open
- **THEN** it reports no violation

### Requirement: Landmark of the breadcrumbs
Breadcrumbs SHALL be a navigation of their own with the name "Parent pages", in German "Übergeordnete Seiten", that holds an ordered list and stands before the main area. A page without breadcrumbs SHALL have no such navigation.

#### Scenario: Page with and page without breadcrumbs
- **WHEN** an organizer opens the form of a gathering and then the list of members
- **THEN** the form has the navigation "Parent pages", in German "Übergeordnete Seiten", with an ordered list before the main area, and the list of members has no navigation of that name

### Requirement: Order of the focus in the organizer area
Tab SHALL reach the skip link, the destinations, the account menu, the breadcrumbs and then the content in the wide form, and the skip link, "Menu", in German "Menü", the breadcrumbs and then the content in the narrow form.

#### Scenario: Wide form
- **WHEN** an organizer presses Tab repeatedly from the start of the list of members at 1280 px
- **THEN** the focus goes to "Skip to main content", "Gatherings", "Members", "Settings", the trigger of the account menu and then to the first control of the main area

#### Scenario: Narrow form
- **WHEN** an organizer presses Tab repeatedly from the start of the list of members at 390 px
- **THEN** the focus goes to "Skip to main content", "Menu" and then to the first control of the main area

#### Scenario: Page with breadcrumbs
- **WHEN** an organizer presses Tab repeatedly from the start of the form of the gathering "Rehearsal weekend" at 1280 px and at 390 px
- **THEN** after the trigger of the account menu the focus goes to "Gatherings" and "Rehearsal weekend" of the breadcrumbs at 1280 px, and after "Menu" it goes to "Rehearsal weekend" at 390 px, and then to the first control of the main area

### Requirement: Link to the gatherings outside the organizer area
A page in the narrow frame SHALL show neither sidebar nor navigation nor account menu. With a valid session its header SHALL show the link "To the gatherings", in German "Zu den Treffen", before the language select. Without a valid session, and while the session is unknown, it SHALL not show the link.

#### Scenario: Response page with a session
- **WHEN** a signed-in organizer opens a personal link at 1280 px and at 390 px
- **THEN** the header shows the name of the ensemble, "To the gatherings" and the language select, and the link opens the gathering list

#### Scenario: Response page without a session
- **WHEN** a member without a session opens a personal link
- **THEN** the header shows the name of the ensemble and the language select and no link

### Requirement: Breadcrumbs
A page of the second or third level of the organizer area SHALL show breadcrumbs above its main heading. They SHALL start with the destination of the navigation and SHALL follow the fixed order of the pages, never the path a person clicked. Every step before the last SHALL be a link to the page it names. The last step SHALL be the page itself, as text and no link. A page of the first level, an unknown address and a page outside the organizer area SHALL show none.

#### Scenario: Third level
- **WHEN** an organizer opens the form of the gathering "Rehearsal weekend" at 1280 px
- **THEN** the breadcrumbs read "Gatherings", "Rehearsal weekend" and "Edit", in German "Treffen", "Rehearsal weekend" and "Bearbeiten"
- **AND** "Gatherings" leads to `/gatherings`, "Rehearsal weekend" to the overview of that gathering, and "Edit" is no link

#### Scenario: Page without breadcrumbs
- **WHEN** a signed-in organizer opens `/gatherings`, `/members`, `/settings`, `/no/such/page`, `/gatherings/5/no-such-page`, `/members/100/no-such-page` or a personal link
- **THEN** the page shows no breadcrumbs

#### Scenario: Name changes
- **WHEN** an organizer changes the title of a gathering on its form, saves and lands on its overview
- **THEN** the last step of the breadcrumbs shows the new title without a reload

### Requirement: Steps of each page
Each page below the first level SHALL show the steps that the scenarios of this requirement name, separated here by "›". Names in braces are titles and names from the data. No step SHALL lead to a page that does not exist, so there SHALL be no step for a list of projects. A gathering SHALL never show a project among its steps.

#### Scenario: Pages of gatherings
- **WHEN** an organizer opens the pages of gatherings below the first level at 1280 px
- **THEN** `/gatherings/new` shows "Gatherings › Create gathering"
- **AND** `/gatherings/<id>` shows "Gatherings › {gathering}"
- **AND** `/gatherings/<id>/edit` shows "Gatherings › {gathering} › Edit"
- **AND** `/gatherings/<id>/invite` shows "Gatherings › {gathering} › Invite members"
- **AND** `/gatherings/<id>/line-up` shows "Gatherings › {gathering} › Line-up", in German "Treffen › {gathering} › Mitwirkende"
- **AND** `/gatherings/<id>/invitations/<invitationId>` shows "Gatherings › {gathering} › Invitation of {first and last name}"

#### Scenario: Pages of projects
- **WHEN** an organizer opens the pages of projects at 1280 px
- **THEN** `/projects/new` shows "Gatherings › Create project"
- **AND** `/projects/<id>` shows "Gatherings › {project}"
- **AND** `/projects/<id>/edit` shows "Gatherings › {project} › Edit"
- **AND** `/projects/<id>/shortlist` shows "Gatherings › {project} › Shortlist members"
- **AND** `/projects/<id>/line-up` shows "Gatherings › {project} › Line-up"
- **AND** `/projects/<id>/members/<memberId>` shows "Gatherings › {project} › {first and last name}"

#### Scenario: Pages of members
- **WHEN** an organizer opens the pages of members below the first level at 1280 px
- **THEN** `/members/new` shows "Members › Add member"
- **AND** `/members/<memberId>` shows "Members › {first and last name}"

#### Scenario: Pages of settings
- **WHEN** an organizer opens the pages of settings below the first level at 1280 px
- **THEN** `/settings/ensemble` shows "Settings › Ensemble"
- **AND** `/settings/contact` shows "Settings › Contact"
- **AND** `/settings/legal` shows "Settings › Legal"
- **AND** `/settings/localization` shows "Settings › Language and time"
- **AND** `/settings/retention` shows "Settings › Retention periods"
- **AND** `/settings/sections` shows "Settings › Sections"
- **AND** `/settings/sections/new` shows "Settings › Sections › Add section"
- **AND** `/settings/sections/<sectionId>` shows "Settings › Sections › {section}"

#### Scenario: Gathering in a project
- **WHEN** an organizer opens a gathering of the project "Passion 2028" from the page of that project
- **THEN** the breadcrumbs show "Gatherings › {gathering}" and the line "Part of Passion 2028" stays below the day strip

### Requirement: Steps stay with the page
A step of a flow inside a page and the page a person came from SHALL not change the breadcrumbs. Links of a page, such as "Cancel", in German "Abbrechen", SHALL keep their targets.

#### Scenario: Check of an invitation
- **WHEN** an organizer continues from the choice of members to the step "Check" on `/gatherings/<id>/invite`
- **THEN** the breadcrumbs are the same as in the step before

#### Scenario: Check of a changed gathering
- **WHEN** an organizer saves a gathering and the page shows the step "Check the change"
- **THEN** the breadcrumbs still show "Gatherings › {gathering} › Edit"

#### Scenario: Page opened from elsewhere
- **WHEN** an organizer opens "Create gathering" from the page of a project, and the line-up of a project from the overview of a gathering
- **THEN** the breadcrumbs show "Gatherings › Create gathering" and "Gatherings › {project} › Line-up"
- **AND** "Cancel" still leads to the project and to the gathering

### Requirement: Breadcrumbs on a narrow page
On a page narrower than 34rem the breadcrumbs SHALL show only the last link, which leads to the level above, with an arrow to the left before it. That link SHALL be at least 2.75rem high. From 34rem on they SHALL show all steps without the arrow. The width of the room beside the sidebar SHALL decide, measured with the text size of the page.

#### Scenario: Phone
- **WHEN** an organizer opens the form of the gathering "Rehearsal weekend" at 390 px
- **THEN** the breadcrumbs show an arrow to the left and the link "Rehearsal weekend", at least 44 px high, and neither "Gatherings" nor "Edit" is visible or read by a screen reader

#### Scenario: Width of the change
- **WHEN** an organizer opens that form at 544 px and at 543 px, in a browser whose scroll bar takes no room
- **THEN** the breadcrumbs show all three steps at 544 px and only the link "Rehearsal weekend" at 543 px

### Requirement: Look of the breadcrumbs
The breadcrumbs SHALL have a size of 0.875rem and the sans-serif typeface. Their links SHALL follow "Links". The step of the page itself SHALL have the muted text colour. A small chevron SHALL separate two steps. A screen reader SHALL read neither chevron nor arrow, and the last step SHALL carry no `aria-current`. A long name SHALL wrap, also inside a word, and SHALL never be cut.

#### Scenario: Both colour schemes
- **WHEN** an organizer opens the form of a gathering at 1280 px in the light and in the dark colour scheme
- **THEN** the links have the text colour, the weight 500 and an underline, "Edit" has the muted text colour without an underline, and all steps are 14 px

#### Scenario: Screen reader
- **WHEN** a screen reader reads the breadcrumbs of the form of a gathering at 1280 px
- **THEN** it reads a list with the three steps and no sign between them

#### Scenario: Long title
- **WHEN** a gathering has a title of 100 characters without spaces and an organizer opens its form at 1280 px, at 390 px and at 390 px with the text at 200 %
- **THEN** the breadcrumbs show the whole title, the main heading starts below them and the page scrolls only vertically

### Requirement: Breadcrumbs while a page loads or fails
From the moment an organizer leaves for another page until that page shows, and while a page shows the notice of "Page that does not load", the breadcrumbs SHALL show only the pages above the opened one whose names are known, all as links. Nothing SHALL stand for a missing name. A narrow page SHALL show the last of these links. Once the page shows, the breadcrumbs SHALL be complete in the same row. A page that loads its data again without a navigation SHALL keep all its steps.

#### Scenario: Name still unknown
- **WHEN** an organizer opens the form of a gathering from the list of members at 1280 px and the request for that gathering has not answered yet
- **THEN** the breadcrumbs show only the link "Gatherings"
- **AND** once the page shows, they read "Gatherings › {gathering} › Edit" and the row keeps its place and its height

#### Scenario: Name known already
- **WHEN** an organizer opens the page of a member in a project from the page of that project and the request for the member has not answered yet
- **THEN** the breadcrumbs show the links "Gatherings" and "{project}" and nothing after them, and only "{project}" at 390 px

#### Scenario: Gathering does not load
- **WHEN** an organizer opens the form of a gathering and the server answers the request for it with status 500
- **THEN** the page shows "The page is not loading right now" with the link "Gatherings" above it as the only step, at 1280 px and at 390 px

#### Scenario: Part of the data does not load
- **WHEN** an organizer opens the page of one invitation, the gathering loads and the server answers the request for the overview with status 500
- **THEN** the breadcrumbs show the links "Gatherings" and "{gathering}" and nothing after them
- **AND** after a successful "Try again" they end with "Invitation of {first and last name}"

#### Scenario: Skeleton of a page
- **WHEN** an organizer opens the page of a gathering from the gathering list and the request for that gathering has no answer after 1 second
- **THEN** the breadcrumbs above the skeleton show only the link "Gatherings", also when the name of the gathering is known from an earlier visit

#### Scenario: Shown page fails later
- **WHEN** the form of a gathering shows, its data loads again and the server answers with status 500
- **THEN** the form stays with everything the organizer entered, and the breadcrumbs keep all their steps

#### Scenario: Session does not load
- **WHEN** a signed-in organizer opens the form of a member from the gathering list and the request that checks the session again fails within 1 second after the press
- **THEN** the error page in the frame of the organizer area shows the link "Members" as the only step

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
A press on the skip link SHALL move the focus to the main area and SHALL leave the address, the history and the state of the history entry unchanged. A main area that starts above the top of the window SHALL scroll to its start. A press with Ctrl, Cmd or Shift SHALL do what the browser does with every link.

#### Scenario: Scrolled page
- **WHEN** an organizer scrolls the list of members down until the main area starts above the window and presses Enter on the skip link
- **THEN** the main area has the focus and starts at the top of the window

#### Scenario: Press with a modifier key
- **WHEN** an organizer presses Enter on the skip link with Ctrl, Cmd or Shift held
- **THEN** the page leaves the press to the browser and the focus does not move to the main area

#### Scenario: Address and history
- **WHEN** an organizer presses Enter on the skip link
- **THEN** `location.href`, `history.length` and `history.state` are the same as before

#### Scenario: Notice after an action
- **WHEN** an organizer deletes a member, moves the focus from the notice on the list of members back to the skip link and presses Enter
- **THEN** the main area has the focus and the notice still stands

### Requirement: Main area after a press on the skip link
After a press on the skip link the main area SHALL show no outline. It SHALL be focusable only from the press until the focus moves to another element. When the window loses the focus, the main area SHALL keep it for the return.

#### Scenario: Jump over the navigation
- **WHEN** an organizer loads the list of members and the form of a gathering, each at 1280 px and at 390 px, and presses Tab, Enter and Tab
- **THEN** the first Tab focuses the skip link, Enter focuses the main area, whose computed `outline-style` is `none`, and the second Tab focuses an element inside the main area, which has no `tabindex` any more
- **AND** on the form of the gathering the focus skips the breadcrumbs too

#### Scenario: Change of the window
- **WHEN** an organizer presses Enter on the skip link, goes to another window and comes back
- **THEN** the main area still has the focus, and the next Tab focuses an element inside it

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
- **THEN** the focus passes every control of the response before the buttons of "Personal link"

#### Scenario: Tab through the page of a project
- **WHEN** an organizer presses Tab repeatedly from the main heading of the page of a project at 1920 px
- **THEN** the focus passes every control of the section "Gatherings" before the first one of the section "Shortlisted"

### Requirement: Check of a form before the request
Every form SHALL check each value in the client before it sends a request. When the client refuses a value, the form SHALL send no request, keep every value, show a message at the field, give the field `aria-invalid="true"` and move the focus to the first refused field. The client SHALL refuse a value for the same reason as the server and show the message that the form shows when the server refuses the field with that reason.

#### Scenario: Refused value
- **WHEN** an organizer saves a new project whose name has 101 characters
- **THEN** Adunata sends no request, the field "Name" has `aria-invalid="true"` and the focus, shows "This is too long.", in German "Das ist zu lang.", and still holds the 101 characters

#### Scenario: Several refused values
- **WHEN** an organizer saves a new member without a first name and without a last name
- **THEN** both fields show their message and the focus is on the field "First name", in German "Vorname"

#### Scenario: Value the server accepts
- **WHEN** an organizer saves a new project whose name has 100 characters
- **THEN** the form sends the request

### Requirement: Rule that only the server knows
A rule that needs stored data, such as a name that is taken, SHALL stay with the server. Its message SHALL appear at the same field and in the same place as a message of the client, and the form SHALL keep every value.

#### Scenario: Taken name
- **WHEN** an organizer saves a new project "weihnachtsoratorium" while a project "Weihnachtsoratorium" exists
- **THEN** the form sends the request, and the field "Name" then shows the message of the server below the field, where the message for a name that is too long stands

### Requirement: Moment of a field error
A form SHALL show the first error of a field when a person submits the form. Before the first submit it SHALL show no error while a person types and none when a person leaves a field, unless a requirement of a capability names an earlier moment for that field. A required field that is still empty SHALL show no error before the submit.

#### Scenario: Leaving an empty required field
- **WHEN** an organizer opens the form of a new project, moves the focus into the field "Name" and out of it again
- **THEN** the field shows no message and has no `aria-invalid`

#### Scenario: Typing a value that is too long
- **WHEN** an organizer types 101 characters into the field "Name" of a new project and has not pressed "Save", in German "Speichern"
- **THEN** the field shows no message

### Requirement: Field error after a correction
After a refused submit the message of a field SHALL stay while the client still refuses its value and SHALL go away, together with `aria-invalid`, as soon as the value is one the client accepts. The message of a rule that only the server knows SHALL go away as soon as the value of its field changes. The requirement "Field error outside of the general rule" names the exceptions.

#### Scenario: Corrected value
- **WHEN** the field "Name" of a project shows "This is too long." for 101 characters and the organizer deletes one character
- **THEN** the message is gone and the field has no `aria-invalid`, before the organizer saves again

#### Scenario: Value that is still refused
- **WHEN** the field "Name" of a project shows "This is too long." for 105 characters and the organizer deletes one character
- **THEN** the field still shows "This is too long."

#### Scenario: Rule over two fields
- **WHEN** the number of the deadline for responses shows the message for a last day to answer in the past and the organizer moves the first day so far that the last day to answer is no longer in the past
- **THEN** the message at the number is gone and the field has no `aria-invalid`, before the organizer saves again

#### Scenario: New refusal after a submit
- **WHEN** a save of a project was refused and the organizer then types a 101st character into the field "Name"
- **THEN** the field shows "This is too long.", in German "Das ist zu lang."

#### Scenario: Changed value after a refusal of the server
- **WHEN** the field "Name" of a project shows the message for a taken name and the organizer adds a character
- **THEN** the message is gone

### Requirement: Field error outside of the general rule
In the settings and in the request for a sign-in link the message of a field SHALL go away with the next change of the field, also while its value is still refused. A field that appears after a refused submit SHALL show no error before the next submit. Each refused submit SHALL move the focus to the first refused field, also when the submit before was refused for the same field.

#### Scenario: Sign-in link
- **WHEN** the field of the mail address on the sign-in page shows the message for the incomplete address `ada` and the person types one more letter
- **THEN** the message is gone

#### Scenario: Question that appears after a refused save
- **WHEN** a save of a response was refused because the question about beds was open and the member then chooses "I need a bed", in German "Ich brauche ein Bett"
- **THEN** the field for the number of beds appears without a message and without `aria-invalid`

#### Scenario: Second refused submit
- **WHEN** a member presses "Save response", in German "Antwort speichern", twice while the question about beds is open
- **THEN** the focus moves to the question about beds each time

### Requirement: Required state of a field
Every field that a form refuses when it is empty SHALL carry `aria-required="true"` and SHALL NOT carry the attribute `required`. A button that opens a calendar SHALL carry neither, because the role of a button allows no `aria-required`. The day and the time of an arrival or a departure may stay empty only together, so each of the two SHALL carry `aria-required="true"` while the other holds a value. An empty required field SHALL NOT be exposed as invalid before the first submit.

#### Scenario: Required field
- **WHEN** an organizer opens the form of a new member
- **THEN** the fields "First name", "Last name" and the field of the mail address have `aria-required="true"`, no attribute `required` and no `aria-invalid`

#### Scenario: Optional field
- **WHEN** an organizer opens the form of a new project
- **THEN** the field of the description has no `aria-required`

#### Scenario: Places of a gathering
- **WHEN** an organizer opens the form of a new gathering
- **THEN** the input of the places has no `aria-required`, and the title has `aria-required="true"`

### Requirement: Mark of an optional field
In a form that refuses at least one empty field, the label of every field that the form accepts empty SHALL end in "(optional)", in German "(freiwillig)". The label of a required field SHALL carry no mark. A checkbox, a group of choices with a preselected value, a list with an entry for no choice and a day or time that starts with a value SHALL carry no mark. A form whose fields may all stay empty, such as the settings, SHALL carry no mark.

#### Scenario: Optional field of a project
- **WHEN** an organizer opens the form of a new project
- **THEN** the label of the description reads "Description (optional)", in German "Beschreibung (freiwillig)", and the label of the name reads "Name"

#### Scenario: Optional fields of a gathering
- **WHEN** an organizer opens the form of a new gathering
- **THEN** the labels of the places, of the description and of the deadline for responses end in "(optional)", in German "(freiwillig)", and the labels of the title and the days do not

#### Scenario: List with an entry for no choice
- **WHEN** an organizer opens the form of a member
- **THEN** the label of the list of sections carries no "(optional)"

#### Scenario: Form without a required field
- **WHEN** an organizer opens the settings
- **THEN** no label carries "(optional)"

#### Scenario: Checkbox
- **WHEN** an organizer opens the form of a member
- **THEN** the label of the checkbox for an active member carries no "(optional)"

### Requirement: Length of a text
Client and server SHALL count the length of a text in characters, which are the code points of Unicode, after white space at both ends is dropped. A form SHALL send a text without the white space at its ends. The field for the comment of a response is an exception, as the requirement "Check of the comment in the client" of the capability `responses` describes.

#### Scenario: Characters outside the Basic Multilingual Plane at the limit
- **WHEN** an organizer saves a project whose name is 100 times the character U+1D11E
- **THEN** the form sends the request and the server stores the name

#### Scenario: Characters outside the Basic Multilingual Plane above the limit
- **WHEN** an organizer saves a project whose name is 101 times the character U+1D11E
- **THEN** Adunata sends no request and the field "Name" shows "This is too long.", in German "Das ist zu lang."

#### Scenario: White space at the ends
- **WHEN** an organizer saves a project whose name has 100 characters between two spaces
- **THEN** the form sends the name without the spaces and the server stores it

### Requirement: Whole product name in the header
On a page without navigation the header SHALL show the name of the product on one line and SHALL not break it inside the word. Without the link "To the gatherings", in German "Zu den Treffen", the language select SHALL stand beside the name on the same row from a width of 320 px on, with the text at 100 % and in the typeface of the client. Where the word needs more room than the row has beside the select, the select SHALL move to the next row.

#### Scenario: Product name on a narrow screen
- **WHEN** the operator set no name and a person without a session opens the sign-in page in English or in German at 320 px and at 360 px
- **THEN** the header shows "Adunata" on one line, the language select stands beside it on the same row and the page scrolls only vertically

#### Scenario: Product name with the link to the gatherings
- **WHEN** the operator set no name and a signed-in organizer opens a personal link in German on a phone at 412 px
- **THEN** the header shows "Adunata" on one line and the page scrolls only vertically

#### Scenario: Product name in wider letters
- **WHEN** the operator set no name, the typeface of the client does not load, the browser shows a wider one and a person without a session opens the sign-in page at 320 px
- **THEN** the header shows "Adunata" on one line, the whole language select stays in the window and the page scrolls only vertically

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

### Requirement: Time of day in a text
A time of day SHALL read as hours and minutes on a clock of 24 hours, such as 18:00, in every language and without a word for "o'clock". A page and a mail SHALL show the time as it holds in its own time zone and SHALL never convert it to the time zone of the reader.

#### Scenario: Reader in another time zone
- **WHEN** a member whose browser uses the time zone America/New_York opens a gathering that starts at 18:00 in Europe/Berlin
- **THEN** the page names 18:00

#### Scenario: English
- **WHEN** a member reads the start of that gathering in English
- **THEN** the page names 18:00 and not "6:00 PM"

### Requirement: Compact form of start and end
Where the days of a gathering stand visibly beside it, a start and an end with times SHALL read in the compact form: weekday and time of each end, joined by "to", in German "bis". A gathering of one day SHALL name only the two times. A gathering of 8 days or more SHALL also name day and month of each end, because its weekdays repeat.

#### Scenario: Three days
- **WHEN** a gathering starts on Friday 12 March 2027 at 18:00 and ends on Sunday 14 March 2027 at 15:00
- **THEN** the compact form reads "Fri 18:00 to Sun 15:00", in German "Fr., 18:00 bis So., 15:00"

#### Scenario: One day
- **WHEN** a gathering starts and ends on 19 June 2027, at 10:00 and at 17:00
- **THEN** the compact form reads "10:00 to 17:00", in German "10:00 bis 17:00"

#### Scenario: Seven days
- **WHEN** a gathering starts on Monday 5 July 2027 at 18:00 and ends on Sunday 11 July 2027 at 14:00
- **THEN** the compact form reads "Mon 18:00 to Sun 14:00", in German "Mo., 18:00 bis So., 14:00"

#### Scenario: Fourteen days
- **WHEN** a gathering starts on Monday 5 July 2027 at 18:00 and ends on Sunday 18 July 2027 at 14:00
- **THEN** the compact form reads "Mon, July 5, 18:00 to Sun, July 18, 14:00", in German "Mo., 5. Juli, 18:00 bis So., 18. Juli, 14:00"

### Requirement: Short form of start and end
In a line, a sentence or a subject that names a gathering without its days beside it, a start and an end with times SHALL read in the short form: short weekday, day, month and time of each end, with the year once at the last day. A gathering of one day SHALL name the day once and both times. A gathering across two years SHALL name the year at each end.

#### Scenario: Several days in one year
- **WHEN** a gathering starts on 12 March 2027 at 18:00 and ends on 14 March 2027 at 15:00
- **THEN** the short form reads "Fri, March 12, 18:00 – Sun, March 14, 2027, 15:00", in German "Fr., 12. März, 18:00 – So., 14. März 2027, 15:00"

#### Scenario: One day
- **WHEN** a gathering starts and ends on 19 June 2027, at 10:00 and at 17:00
- **THEN** the short form reads "Sat, June 19, 2027, 10:00–17:00", in German "Sa., 19. Juni 2027, 10:00–17:00"

#### Scenario: One day in two time zones
- **WHEN** a gathering on 19 June 2027 starts at 10:00 in Europe/Berlin and ends at 17:00 in Europe/Helsinki
- **THEN** the short form joins the times with "to", in German "bis", and reads "Sat, June 19, 2027, 10:00 (Berlin time) to 17:00 (Helsinki time)", in German "Sa., 19. Juni 2027, 10:00 (Ortszeit Berlin) bis 17:00 (Ortszeit Helsinki)"

#### Scenario: Two years
- **WHEN** a gathering starts on 30 December 2027 at 18:00 and ends on 2 January 2028 at 12:00
- **THEN** the short form reads "Thu, December 30, 2027, 18:00 – Sun, January 2, 2028, 12:00", in German "Do., 30. Dezember 2027, 18:00 – So., 2. Januar 2028, 12:00"

### Requirement: Full form of start and end
Below the day strip of a mail and in an entry of a mail that names a gathering with its full date, a start and an end with times SHALL read in the full form: full weekday, day, month and time of each end, joined by "to", in German "bis", with the year as in the short form.

#### Scenario: Several days in one year
- **WHEN** a gathering starts on 12 March 2027 at 18:00 and ends on 14 March 2027 at 15:00
- **THEN** the full form reads "Friday, March 12, 18:00 to Sunday, March 14, 2027, 15:00", in German "Freitag, 12. März, 18:00 bis Sonntag, 14. März 2027, 15:00"

#### Scenario: One day
- **WHEN** a gathering starts and ends on 19 June 2027, at 10:00 and at 17:00
- **THEN** the full form reads "Saturday, June 19, 2027, 10:00 to 17:00", in German "Samstag, 19. Juni 2027, 10:00 bis 17:00"

### Requirement: Gathering without times in a text
A gathering without times SHALL read at every place as it does without this requirement. No form SHALL add a time, a word or a mark to it, except the word "Probably" for days that are not fixed yet, as "Word for a mark" says.

#### Scenario: Whole days
- **WHEN** a gathering from 12 to 14 March 2027 has no times and its days are not marked
- **THEN** the list of gatherings, the overview, the response page and the mails name its days and no time

### Requirement: Time zone named in a text
A text SHALL name no time zone while both times lie in the time zone of the instance. It SHALL name the zone once after both times while both lie in one other zone. It SHALL name the zone of each time directly after that time while start and end lie in two different zones, also when one of them is the zone of the instance. Two zones SHALL count as different when their names differ.

#### Scenario: Zone of the instance
- **WHEN** the instance has the time zone Europe/Berlin and both times of a gathering lie in Europe/Berlin
- **THEN** the compact form reads "Fri 18:00 to Sun 15:00" and names no zone

#### Scenario: One other zone for both
- **WHEN** both times lie in Europe/Helsinki
- **THEN** the compact form reads "Fri 18:00 to Sun 15:00 (both Helsinki time)", in German "Fr., 18:00 bis So., 15:00 (beides Ortszeit Helsinki)"

#### Scenario: Two different zones
- **WHEN** the start lies in Europe/Berlin and the end in Europe/Helsinki
- **THEN** the compact form reads "Fri 18:00 (Berlin time) to Sun 15:00 (Helsinki time)", in German "Fr., 18:00 (Ortszeit Berlin) bis So., 15:00 (Ortszeit Helsinki)"

#### Scenario: Other name with the same clock
- **WHEN** the instance has the time zone Europe/Berlin and both times lie in Europe/Vienna
- **THEN** the text names "(both Vienna time)", in German "(beides Ortszeit Wien)"

### Requirement: City of a time zone
A text of a page or of a mail SHALL name a time zone by its city and never by an abbreviation or an offset. Only the field and the list of time zones show an offset beside the city. The city SHALL be the last part of the name of the zone with each underscore as a space. The German catalog SHALL hold the German name of a city whose German name differs, both catalogs SHALL hold a name for a zone whose last part misleads, and every other city SHALL keep the name of the zone.

#### Scenario: Name with an underscore
- **WHEN** a text names the zone America/New_York
- **THEN** it reads "New York time", in German "Ortszeit New York"

#### Scenario: Name with three parts
- **WHEN** a text names the zone America/North_Dakota/Center
- **THEN** it reads "Center, North Dakota time", in German "Ortszeit Center, North Dakota", from the catalogs

#### Scenario: City with a German name
- **WHEN** a German text names the zone Europe/Prague
- **THEN** it reads "Prague time", in German "Ortszeit Prag"

#### Scenario: City without a German name
- **WHEN** a German text names the zone Europe/Helsinki
- **THEN** it reads "Helsinki time", in German "Ortszeit Helsinki"

### Requirement: Same text of the times on a page and in a mail
A page and a mail SHALL write the same form of the same gathering with the same characters. No line break SHALL fall between a short weekday and the time that follows it, between a day and its month or directly before a time. Where a line is narrower than such a unit, the text SHALL break and SHALL NOT be cut or widen the page.

#### Scenario: Page and mail
- **WHEN** a member reads the short form of a gathering in the subject of the invitation mail and in a line of a page, both in German
- **THEN** both read "Fri, March 12, 18:00 – Sun, March 14, 2027, 15:00", in German "Fr., 12. März, 18:00 – So., 14. März 2027, 15:00"

#### Scenario: Narrow window
- **WHEN** the compact form breaks into two lines at 390 px
- **THEN** "Fri 18:00" stays on one line

#### Scenario: Long form in a narrow window
- **WHEN** the compact form of a gathering of 14 days breaks at 390 px
- **THEN** "July 18", in German "18. Juli", stays on one line and no line starts with a time

### Requirement: Field for a time zone
A field for a time zone SHALL be a button that opens a list with a search field, on every device, also where the primary pointer is coarse. The button SHALL show city and offset of the chosen zone, such as "Helsinki (UTC+2)". Its accessible name SHALL be its label and that text. The field SHALL always hold a zone and offer no way to clear it.

#### Scenario: Closed field
- **WHEN** an organizer has chosen Europe/Helsinki for a time on 12 March 2027
- **THEN** the button reads "Helsinki (UTC+2)" and a screen reader reads "Time zone of the end Helsinki (UTC+2)", in German "Zeitzone des Endes Helsinki (UTC+2)"

#### Scenario: Phone
- **WHEN** an organizer opens the field on a phone
- **THEN** the list of Adunata with its search field opens and not a native select

### Requirement: Offset in the field for a time zone
The field SHALL show the offset at the time of its field, at noon of its day while the time is empty and of today without a day. For a zone that the browser does not know it SHALL show the city without an offset.

#### Scenario: Offset in summer
- **WHEN** the day of that time changes to 5 July 2027
- **THEN** the button reads "Helsinki (UTC+3)"

#### Scenario: Zone that the browser does not know
- **WHEN** the field holds a zone that the browser does not know
- **THEN** the button and the entry of the list show its city and no offset, and the form still works

### Requirement: List of time zones
The list SHALL open with the focus in the search field "Search time zone", in German "Zeitzone suchen", and scrolled to the chosen zone. It SHALL name the time zone of the instance first with the note "Time zone of the instance", in German "Zeitzone der Instanz", and then every other zone by city. An entry SHALL show the city and below it, muted, the name of the zone and its offset. The list SHALL always hold the zone of the instance and the zones of both fields.

#### Scenario: Entry
- **WHEN** an organizer opens the list
- **THEN** the entry of Helsinki shows "Helsinki" and below it "Europe/Helsinki, UTC+2"

#### Scenario: Zone that the browser does not list
- **WHEN** the instance has the time zone UTC and the browser does not list UTC among its zones
- **THEN** the list starts with UTC and the note "Time zone of the instance"

#### Scenario: Keyboard
- **WHEN** an organizer moves with the arrow keys to an entry and presses Enter
- **THEN** the list closes, the field shows that zone and has the focus
- **AND** Escape instead closes the list without a change

### Requirement: Names left out of the list of time zones
Of the zones that the browser names, the list SHALL offer only those in the form `Area/City`. The zone of the instance and the chosen and stored zones of both fields SHALL stay in the list. The list SHALL leave out another zone of the browser with the same city as one of them, because browsers keep old names such as `Asia/Calcutta`.

#### Scenario: Name with a reversed sign
- **WHEN** the browser names `Etc/GMT+2`, which lies two hours behind UTC
- **THEN** the list does not offer it

#### Scenario: Old name of the same city
- **WHEN** the instance has the time zone Asia/Kolkata and the browser names Asia/Calcutta
- **THEN** the list names Kolkata once, as the time zone of the instance

### Requirement: Search in the list of time zones
The search SHALL find a zone by its city in the shown language, by the name of the zone and by its offset, and SHALL match only connected characters. Without a match the list SHALL read "No time zone matches “hel”. Try a larger city in the same country.", in German "Keine Zeitzone passt auf „hel“. Versuch es mit einer größeren Stadt im selben Land.", with the typed term.

#### Scenario: Three ways to one zone
- **WHEN** an organizer types "hel", "Europe/Hel" or "UTC+2"
- **THEN** each list holds Helsinki

#### Scenario: German name
- **WHEN** an organizer types "Prag" in the German interface
- **THEN** the list holds the zone Europe/Prague as "Prague", in German "Prag"

#### Scenario: No match
- **WHEN** an organizer types "xyz"
- **THEN** the list shows the sentence with "xyz" and no entry

### Requirement: Size of the list of time zones
The list SHALL be as wide as its field and at least 18rem, and never wider than the window. An entry SHALL be at least 44 px high and SHALL break its text instead of cutting it.

#### Scenario: Narrow window with enlarged text
- **WHEN** an organizer opens the list at 390 px with text at 200 %
- **THEN** the list fits into the window, every entry shows its whole text and the page does not scroll sideways

### Requirement: Reason of a refusal
Every form, dialog and button that sends a request SHALL show the reason that the server names, as a text of the catalog. A reason at a field of the form SHALL show at that field, where a message of the client stands. Any other reason SHALL show as an `Alert` of the kind error in the region with `role="alert"` where the control shows its failures. The same reason SHALL show the same text, unless a form has a more exact text for its field.

#### Scenario: Reminder after the deadline
- **WHEN** an organizer confirms "Send reminders", in German "Erinnerungen senden", for a gathering and the server refuses it with the code `deadlinePassed`
- **THEN** the dialog stays open and shows "The deadline for responses has passed in the meantime.", in German "Die Frist für Antworten ist inzwischen abgelaufen."

#### Scenario: Reminder after the first day began
- **WHEN** an organizer confirms "Send reminders" for a gathering and the server refuses it with the code `begun`
- **THEN** the dialog stays open and shows "This gathering has begun in the meantime.", in German "Dieses Treffen hat inzwischen begonnen."

#### Scenario: Resend for a cancelled gathering
- **WHEN** an organizer confirms "Send invitation", in German "Einladung senden", on the page of an invitation whose gathering was cancelled after the page opened
- **THEN** the question stays open and shows "This gathering was cancelled in the meantime.", in German "Dieses Treffen wurde inzwischen abgesagt.", and no mail goes out

#### Scenario: Cancellation of a gathering that is not cancelled
- **WHEN** an organizer confirms "Send cancellation", in German "Absage senden", at a failed cancellation mail in the overview and the server refuses it with the code `notCancelled`
- **THEN** the question stays open and shows "This gathering is not cancelled, so no cancellation goes out.", in German "Dieses Treffen ist nicht abgesagt, also geht keine Absage hinaus."

#### Scenario: Taking off an ended gathering
- **WHEN** an organizer confirms "Take off this gathering", in German "Von diesem Treffen nehmen", and the server refuses it with the code `ended`
- **THEN** the question shows "This gathering has ended and can no longer change.", in German "Dieses Treffen ist vorbei und lässt sich nicht mehr ändern."

#### Scenario: Reason at a field and reason without a field
- **WHEN** the server refuses a save of a gathering at the field `title` with `tooLong` and a save of another gathering at `gathering` with `ended`
- **THEN** the first form shows "This is too long." at the field "Title" and the second shows "This gathering has ended and can no longer change." in its alert region

### Requirement: Something that no longer exists
When the server answers an action with status 404 because its subject no longer exists, the control SHALL say what no longer exists and SHALL NOT ask to try again. When the record above it is gone too, it SHALL name that one. The control SHALL stay where it is with its input and SHALL open no other page. Only a deletion SHALL count as done. The download of the calendar file SHALL ask to reload the page instead, because the page then says what became of the link.

#### Scenario: Save of a deleted gathering
- **WHEN** an organizer saves the form of a gathering that another organizer deleted meanwhile
- **THEN** the form keeps every value and its alert region shows "This gathering no longer exists.", in German "Dieses Treffen gibt es nicht mehr."

#### Scenario: Save of a deleted member and of a deleted section
- **WHEN** an organizer saves the form of a member, and once more the form of a section, and the server answers with status 404
- **THEN** the forms show "This member no longer exists.", in German "Dieses Mitglied gibt es nicht mehr.", and "This section no longer exists.", in German "Dieses Register gibt es nicht mehr."

#### Scenario: Actions of a deleted project
- **WHEN** an organizer sends the invitation to a project, and once more confirms "Send reminders" for its line-up, after another organizer deleted the project
- **THEN** each control shows "This project no longer exists.", in German "Dieses Projekt gibt es nicht mehr."

#### Scenario: Link of a member who left the project
- **WHEN** an organizer presses "Revoke link", in German "Link widerrufen", on the page of the asked member Mia Zander and the server answers with status 404
- **THEN** the section shows "Mia Zander no longer belongs to this project.", in German "Mia Zander gehört nicht mehr zu diesem Projekt."

#### Scenario: Resend to a member taken out
- **WHEN** an organizer confirms "Send invitation", in German "Einladung senden", on the page of an invitation whose member was taken out at the gathering meanwhile
- **THEN** the question stays open and shows "This member no longer stands at this gathering.", in German "Dieses Mitglied steht nicht mehr an diesem Treffen."

#### Scenario: Action below a deleted record
- **WHEN** an organizer confirms "Send invitation" or presses "Revoke link" or "Save response" on the page of an invitation whose gathering was deleted, and once more "Revoke link" on the page of a member in a deleted project
- **THEN** the control shows "This gathering no longer exists.", and for the member "This project no longer exists.", each with the link "To the gatherings"

#### Scenario: Deletion of something deleted
- **WHEN** an organizer confirms "Delete gathering", in German "Treffen löschen", and the server answers with status 404
- **THEN** the gathering list opens as after a deletion

#### Scenario: Save of the line-up of a deleted project
- **WHEN** an organizer changes ticks on the line-up page of a project, and once more of a gathering, presses "Save" and the server answers with status 404
- **THEN** every tick stays and the bar shows "This project no longer exists.", and for the gathering "This gathering no longer exists.", each with the link "To the gatherings"

#### Scenario: Save of a deleted project
- **WHEN** an organizer saves the form of a project that another organizer deleted meanwhile
- **THEN** the form keeps every value and its alert region shows "This project no longer exists." with the link "To the gatherings"

#### Scenario: Removal from the line-up of a deleted project
- **WHEN** an organizer confirms "Remove from the line-up" and the server answers with status 404
- **THEN** the question stays open with "This project no longer exists." and the link "To the gatherings"

### Requirement: Text of a failed action
When the request of an action fails, the control SHALL show the text of the first of these requirements that fits: "Reason of a refusal", "Something that no longer exists", "Refusal because of the address", "Error inside Adunata", "Request without a usable answer", "Refusal without a reason". After an answer with status 401 to an organizer, "Failure after the session ended" SHALL apply instead. The control SHALL keep the rest of its behaviour, such as its ticks.

#### Scenario: Refused save of the line-up at a gathering
- **WHEN** an organizer unticks a member on the line-up page of a gathering, presses "Save", in German "Speichern", and the server refuses it with the code `cancelled`
- **THEN** the bar shows "This gathering was cancelled in the meantime.", every tick stays and ticking a row hides the alert

### Requirement: Text of a failed load
A list or a page that fails to load SHALL show the text of "Request without a usable answer" for every status. A record that does not exist is no failed load. "Page for a missing record" describes it.

#### Scenario: List that fails to load
- **WHEN** an organizer opens the member list and the server answers `GET /api/members` with status 500
- **THEN** the page shows "The server did not answer. Try again in a moment."

### Requirement: Unexpected failure of an action
Only "Error inside Adunata" and "Request without a usable answer" SHALL count as an unexpected failure of an action. Every other answer SHALL count as a refusal, also one without a known reason.

#### Scenario: Question refused without a known reason
- **WHEN** an organizer confirms "Take off this gathering" and the server refuses it with a code that the open page does not know
- **THEN** the question stays open with "This was not accepted. Reload the page and try again." and "Back" has the focus

### Requirement: Error inside Adunata
An answer with status 500 and an identifier SHALL show "This did not work. If it happens again, tell the operator the error {id}.", in German "Das hat nicht geklappt. Passiert es wieder, nenne dem Betreiber den Fehler {id}.", with that identifier. The text SHALL show no other detail of the error.

#### Scenario: Identifier of the log
- **WHEN** an organizer saves a project and the server answers with status 500 and the identifier `k3Jx9QmT2vLp7RaB`
- **THEN** the form shows "This did not work. If it happens again, tell the operator the error k3Jx9QmT2vLp7RaB." and keeps every value

### Requirement: Request without a usable answer
A request without an answer, with a status from 500 without an identifier or with an answer that the client cannot read SHALL show "The server did not answer. Try again in a moment.", in German "Der Server hat nicht geantwortet. Versuch es in einem Moment noch einmal.", which the catalog holds as `error-unexpected`.

#### Scenario: No answer
- **WHEN** an organizer saves a project while the server does not answer
- **THEN** the form shows "The server did not answer. Try again in a moment." and keeps every value

#### Scenario: Answer of a proxy
- **WHEN** an organizer saves a project and a proxy answers with status 502 and an HTML page
- **THEN** the form shows "The server did not answer. Try again in a moment."

### Requirement: Refusal without a reason
A refusal without a known reason SHALL show "This was not accepted. Reload the page and try again.", in German "Das wurde nicht angenommen. Lade die Seite neu und versuch es noch einmal." A form SHALL show "This was not accepted. Note your entries and reload the page, because it then loses them.", in German "Das wurde nicht angenommen. Notiere deine Eingaben und lade die Seite neu, denn dabei gehen sie verloren.", instead.

#### Scenario: Request the server cannot read
- **WHEN** an organizer saves a project, a member, a section, a gathering, the settings or a response and the server answers with status 422 and an empty list of errors
- **THEN** each form shows the text for a form and keeps every value

#### Scenario: Reason the client does not know
- **WHEN** the server refuses "Send reminders" with a code that the open page does not know yet
- **THEN** the dialog shows "This was not accepted. Reload the page and try again."

### Requirement: Refusal because of the address
An answer with status 403 SHALL show "Nothing is accepted from the address of this page. Tell the operator.", in German "Von der Adresse dieser Seite wird nichts angenommen. Sag dem Betreiber Bescheid." The text SHALL NOT ask to reload the page, because a reload keeps the address.

#### Scenario: Wrong address of the instance
- **WHEN** the server answers an action with status 403, because the page has another address than the one the operator set
- **THEN** the control shows "Nothing is accepted from the address of this page. Tell the operator.", in German "Von der Adresse dieser Seite wird nichts angenommen. Sag dem Betreiber Bescheid."

### Requirement: Failure after the session ended
When the server answers a request of an organizer with status 401, the sign-in page SHALL open at once, after a load as after a write and also when the organizer has left the page that sent the request. It SHALL not wait for a check of the session and MAY open before a spinner has shown for its shortest time. "Open page before the press" limits this for a request that went out before the press. "Answer from before a new sign-in" limits it for a request of an earlier session.

#### Scenario: Button after the session ended
- **WHEN** an organizer presses "Take back", in German "Wieder aufnehmen", after the session ended
- **THEN** the sign-in page opens without waiting for a check of the session, and the section shows no alert before

#### Scenario: Load after the session ended
- **WHEN** an organizer opens the list of members and the server answers `GET /api/members` with status 401
- **THEN** the sign-in page opens

#### Scenario: Settings read again after a refused save
- **WHEN** an organizer ticks two members for a gathering and enters a search, opens a settings form, the server refuses "Save" with status 422 and the code `locked` or `unconfirmed` and answers the following `GET /api/settings` with status 401
- **THEN** the sign-in page opens each time, and the session storage holds neither the ticked members nor the search

#### Scenario: Several requests after the session ended
- **WHEN** three requests of one page are answered with status 401 one after another
- **THEN** the sign-in page opens once, with one new entry in the history of the browser

#### Scenario: Other navigation while the sign-in page loads
- **WHEN** a save is answered with status 401 and the organizer opens the list of gatherings before the sign-in page shows
- **THEN** the sign-in page opens in the end, also when the server still answers `GET /api/gatherings` with status 200

#### Scenario: Invalid personal link
- **WHEN** a signed-in organizer opens a personal link that is not valid
- **THEN** the page for an invalid link shows and the sign-in page does not open

### Requirement: No text about the end of a session
When the server answers a request of an organizer with status 401, the control SHALL show no text about it, also not after a new sign-in.

#### Scenario: Form after the session ended
- **WHEN** an organizer saves a project, a member, a section, a gathering, the settings or the response of a member and the server answers with status 401
- **THEN** the sign-in page opens each time and the form shows no alert before

### Requirement: Focus after a refusal without a field
After a refusal that no field explains, the focus SHALL lie on the pressed button once it is enabled again, under the limits of "Limits of the focus after a failed request". In a question before a destructive action the focus SHALL lie on "Back", in German "Zurück", unless "Failure in the question" applies, because a second confirmation cannot succeed.

#### Scenario: Refused form
- **WHEN** an organizer presses "Save" in the form of a gathering and the server refuses it with the code `ended` at `gathering`
- **THEN** the alert region shows the reason and "Save" has the focus

#### Scenario: Refused question
- **WHEN** an organizer confirms "Take off this gathering" and the server refuses it with the code `cancelled`
- **THEN** the question stays open with the reason and "Back" has the focus

### Requirement: Lock of the pressed button
From the press until its action has ended, a button that sends a request SHALL carry `aria-disabled="true"`, SHALL not carry `disabled` and SHALL keep the colours it had before the press. Every other button and field of the same form, dialog or group of actions SHALL be disabled at once. Where another requirement calls the pressed button disabled while its request runs, it means this lock.

#### Scenario: Colours of the pressed button
- **WHEN** an organizer presses "Save", in German "Speichern", in the form of a member and the server holds the answer
- **THEN** "Save" has `aria-disabled="true"`, no attribute `disabled` and the same fill, text and edge as before the press, and every field and "Cancel", in German "Abbrechen", are disabled

### Requirement: Focus during a request
The pressed button SHALL keep the focus while its request runs. When the lock disables the control that has the focus, or when no control has it, the focus SHALL move to the pressed button at once. A person SHALL still be able to move the focus elsewhere.

#### Scenario: Press on a button
- **WHEN** someone presses "Try again", "Save", the confirming "Send invitation", an arrow that moves a section or "Send reminders", in German "Erneut versuchen", "Speichern", "Einladung senden" and "Erinnerungen senden", and the server holds the answer
- **THEN** the pressed button has the focus each time

#### Scenario: Enter in a field
- **WHEN** an organizer presses Enter in the field "Last name", in German "Nachname", of the form of a member and the server holds the answer
- **THEN** "Save" has the focus

### Requirement: Sign of a running request
A request that ends within 1 second of the press SHALL show no sign beyond the lock. From 1 second on the pressed button SHALL show a spinner, except for the delay that "Spinners of two actions" allows. A spinner that has appeared SHALL stay for at least 500 milliseconds, and the result SHALL appear after that. The running text of "Running text under reduced motion" follows the same times.

#### Scenario: Fast answer
- **WHEN** the server answers a save 900 milliseconds after the press
- **THEN** no spinner appears and the result shows at once

#### Scenario: Answer right after the spinner appeared
- **WHEN** the server answers a request 1100 milliseconds after the press, once for a save that fails, once for "Send reminders" and once for "Try again" of a list
- **THEN** the spinner stays until 1500 milliseconds after the press, and only then the error alert shows, the dialog closes or the list replaces its alert

### Requirement: Spinners of two actions
A spinner of one action SHALL not start the spinner of another action whose answer has arrived. While an answer is held back for a spinner that shows, no further spinner SHALL appear, so the spinner of an action that still runs can appear up to 500 milliseconds later.

#### Scenario: Fast answer beside a spinner
- **WHEN** an organizer presses "Download CSV", presses "Take back {name}" in the list "Taken out" 200 milliseconds later, the server refuses that action 900 milliseconds after its press and the download still runs
- **THEN** the list "Taken out" shows the error at once and "Take back {name}" shows no spinner

### Requirement: Place of the spinner
The spinner SHALL take the place of the icon of the button. In a button without an icon it SHALL stand in the middle in place of the label. The label SHALL stay the accessible name of the button, and the spinner SHALL be hidden from a screen reader.

#### Scenario: Button without an icon
- **WHEN** a save has run for more than 1 second
- **THEN** a spinner stands in the middle of "Save", the label is not visible and the accessible name is still "Save"

#### Scenario: Button with an icon
- **WHEN** the download behind "Download CSV" has run for more than 1 second
- **THEN** the spinner stands where the icon stood and the label is visible

### Requirement: Width of a button that sends a request
A button with a label that sends a request SHALL at all times be as wide as the longer of its label and its running text needs, up to the width of its container. Neither the button nor anything around it SHALL move when the sign appears or goes.

#### Scenario: Short label
- **WHEN** an organizer saves the form of a member, once with and once without reduced motion, and the sign appears
- **THEN** position and size of "Save" and of "Cancel" are the same before the press and while the sign shows

### Requirement: Running text under reduced motion
While the operating system asks for reduced motion, the pressed button SHALL show its running text instead of the spinner. The text SHALL take the place of the label, and of the icon beside the label, and SHALL then be the accessible name. A button that shows only an icon SHALL keep its icon and its name, and the text SHALL stand next to it.

#### Scenario: Save
- **WHEN** the operating system asks for reduced motion and a save has run for more than 1 second
- **THEN** the button reads "Saving …", in German "Speichert …", which is also its accessible name, and shows no spinner

### Requirement: Announcement of a running request
Next to a button that sends a request a region with `role="status"` SHALL exist before the press. It SHALL say the running text from the moment the sign appears until the sign goes, with and without reduced motion. The region of a button in a dialog SHALL stand inside the dialog.

#### Scenario: Send in a dialog
- **WHEN** "Send reminders" in the dialog "Remind members?" has run for more than 1 second
- **THEN** a region with `role="status"` inside the dialog reads "Sending …", in German "Sendet …"

#### Scenario: Fast answer
- **WHEN** the server answers within 1 second
- **THEN** the region stays empty

### Requirement: Running texts
The running text SHALL name the kind of the action. An action that changes stored data and is named in none of the other scenarios, such as "Revoke link" or "Remove from the line-up", SHALL use the text of a save.

#### Scenario: Save
- **WHEN** a form saves, a section moves, "Take back" runs or another change runs that no other scenario names
- **THEN** the running text is "Saving …", in German "Speichert …"

#### Scenario: Send
- **WHEN** a reminder, a notification, invitations, "Invite again", "Send invitation", "Send cancellation", "Send reminder" or a sign-in link is being sent
- **THEN** the running text is "Sending …", in German "Sendet …"

#### Scenario: Load
- **WHEN** "Try again" or a preselection loads
- **THEN** the running text is "Loading …", in German "Lädt …"

#### Scenario: Cancellation
- **WHEN** the cancellation of a gathering runs
- **THEN** the running text is "Cancelling gathering …", in German "Treffen wird abgesagt …"

#### Scenario: Deletion
- **WHEN** a gathering, a project, a member or a section is being deleted
- **THEN** the running text is "Deleting …", in German "Löscht …"

#### Scenario: Download
- **WHEN** the list of a gathering or the calendar entry is being downloaded
- **THEN** the running text is "Downloading …", in German "Lädt herunter …"

#### Scenario: Sign-in
- **WHEN** the confirmation of a sign-in link runs
- **THEN** the running text is "Signing in …", in German "Anmeldung läuft …"

### Requirement: Cancel while a form saves
"Cancel", in German "Abbrechen", SHALL have the variant `outline` and the same size on every form, and SHALL keep both while the form saves. It SHALL be locked during that time and open nothing.

#### Scenario: Save of the settings and of a line-up
- **WHEN** an organizer saves a form of the settings, the line-up of a project and the line-up at a gathering, the server holds the answer and the organizer presses "Cancel"
- **THEN** each page stays, and "Cancel" has the same position and size as before the save and `aria-disabled="true"` or `disabled`

### Requirement: Sign until the next page
When an action opens another page, the lock and the sign SHALL stay until that page shows.

#### Scenario: Next page still loads
- **WHEN** the server has saved a member, the list of members takes longer than 1 second to load and the form still shows
- **THEN** "Save" shows its spinner until the list of members shows

### Requirement: Sign of an action in a dialog
In a dialog only the pressed button SHALL show the sign. The button on the page that opened the dialog SHALL show none while the dialog is open. When the page still loads the result after the dialog has closed, that button SHALL be locked and SHALL show the sign, counted from the press in the dialog, until the message of success stands.

#### Scenario: Send runs
- **WHEN** "Notify", in German "Benachrichtigen", in the dialog of the overview has run for more than 1 second
- **THEN** only "Notify" shows a spinner, "Back", in German "Zurück", is disabled, and Escape and a press outside leave the dialog open

#### Scenario: Overview loads after the send
- **WHEN** the send has succeeded more than 1 second after the press, the dialog has closed and the overview still loads
- **THEN** the button "Notify line-up ({count})" shows the spinner until the notice of success stands, and a press on it opens nothing

### Requirement: One step for a fast page
A press that opens a page SHALL start one clock, also for a page it leads on to, and the requests of the page, all at once as soon as the session is known. Until 1 second after the press the page that is already shown SHALL stay. When all data arrive before that, the new page SHALL appear complete and without a skeleton. A page without a skeleton of its own SHALL keep the shown page until the data that its loader waits for are there.

#### Scenario: Everything arrives in time
- **WHEN** an organizer opens a gathering from the gathering list, the gathering has its answer and the responses get theirs before 1 second has passed
- **THEN** the gathering list stays until both are there, and the page then appears with its responses and never shows a skeleton

#### Scenario: Requests start together
- **WHEN** an organizer opens a gathering and no request has an answer yet
- **THEN** the requests for the gathering and for its responses have both gone out

#### Scenario: Notice starts a second navigation
- **WHEN** an organizer invites members, the page of the gathering opens with the notice about them after more than 1 second and the responses are still missing
- **THEN** the skeleton of the responses stays without a gap, and the clock does not start again

#### Scenario: Pressed page leads to another page
- **WHEN** an organizer opens the page to invite members to a gathering, the gathering answers after 0.9 seconds as cancelled and the responses have no answer
- **THEN** the page of the gathering appears 1 second after the press with a skeleton in place of the responses

#### Scenario: Page without a skeleton
- **WHEN** an organizer presses "Invite members", in German "Mitglieder einladen", on the page of a gathering and the members have no answer after 1 second
- **THEN** the page of the gathering stays until they have one, and the page to invite then appears with its title and its choice together

### Requirement: Page after 1 second
From 1 second after the press a page with a skeleton of its own SHALL appear with what is there, and each missing area SHALL show its skeleton. While critical data are missing, the whole page SHALL appear as a skeleton, except a title that needs no data. Critical data are those that the title or the main content needs, except a list whose title needs no data. All others are secondary and belong to an area or a field, except data that only give a link its target or a field its suggestions.

#### Scenario: Area is missing
- **WHEN** an organizer opens a gathering, the gathering has its answer and the responses have none after 1 second
- **THEN** the head of the page shows with real data and a skeleton stands in place of the responses

#### Scenario: Critical data are missing
- **WHEN** an organizer opens a gathering and the gathering has no answer after 1 second
- **THEN** the frame stays and the main area shows the skeleton of the page

### Requirement: Links and fields that wait for their data
A link whose target needs data that are not there yet SHALL be disabled until they are there, and a field whose suggestions need such data SHALL work without suggestions until then.

#### Scenario: Data that only give a link its target
- **WHEN** an organizer opens a gathering and only the list of gatherings has no answer after 1 second
- **THEN** the page appears without a skeleton, and the links to the previous and the next gathering are disabled

#### Scenario: Data that only give a field its suggestions
- **WHEN** an organizer opens the form of a new gathering and only the list of gatherings has no answer after 1 second
- **THEN** the form appears without a skeleton and every field can be filled

### Requirement: Slow check of a known session
A check of a session that the client already knows SHALL not hold the page back for longer than 1 second after the press. When that check fails later, the page SHALL show and stay without a notice, and the next press SHALL check the session again. A navigation to the address that shows already SHALL not wait for the check. One that changes only the search of the page that shows SHALL wait for it.

#### Scenario: Check of the session is slow
- **WHEN** a signed-in organizer opens a gathering, the client checks the session again and that check has no answer after 1 second
- **THEN** the main area shows the skeleton of the page

#### Scenario: Slow check of the session fails
- **WHEN** that check then gets no answer or an answer with status 500, and the data of the gathering arrive
- **THEN** the page of the gathering shows in the frame of the organizer area and stays, and no error page shows

#### Scenario: Slow check fails on a page with a notice
- **WHEN** a page opens with a notice after 1 second, such as the one about a member who was taken off a gathering, and the check of the session then fails
- **THEN** the page stays with its notice and no error page shows

#### Scenario: Late redirect during a slow check
- **WHEN** an organizer opens the page to invite members to a gathering, the check of the session has no answer and the gathering answers after 1.2 seconds as cancelled
- **THEN** the page of the gathering appears without the answer of that check

### Requirement: Failure of critical data
When critical data fail, the page SHALL show the notice of "Page that does not load" without waiting for the other data. A skeleton that already stands SHALL first stay for its shortest time. While "Try again", in German "Erneut versuchen", runs on that notice, the notice SHALL stay and no skeleton SHALL come back. "Try again" SHALL also load the failed data of the frame around the notice, such as the legal links, and SHALL not wait for them.

#### Scenario: Gathering fails while the responses load
- **WHEN** an organizer opens a gathering, the server answers the request for the gathering with status 500 and the request for the responses has no answer
- **THEN** the page shows "The page is not loading right now", in German "Die Seite lädt gerade nicht", at once

#### Scenario: Retry of the page
- **WHEN** the organizer presses "Try again" on that notice and the gathering has no answer after 1 second
- **THEN** the notice still stands and no skeleton shows
- **AND** once the gathering answers, the page of the gathering shows

#### Scenario: Second retry of the page
- **WHEN** "Try again" on that notice failed and the organizer presses it again
- **THEN** the failed requests go out again and the notice stays until they have their answers

#### Scenario: Legal links failed too
- **WHEN** the requests for the legal links and for the gathering failed, the server answers again and the organizer presses "Try again"
- **THEN** the footer shows the legal links again

#### Scenario: Another page during a retry
- **WHEN** "Try again" on that notice runs, the organizer opens another page and its critical data have no answer 1 second after that press
- **THEN** the main area shows the skeleton of the other page

### Requirement: Shortest time of a skeleton
A skeleton that has appeared SHALL stay for at least 500 milliseconds, also when it returns after the content of its area. The content or the failure SHALL then replace it without a transition. When a skeleton is ready while the spinner of "Sign of the start" still has to stay, its 500 milliseconds SHALL count from that moment, so it MAY be visible for a shorter time.

#### Scenario: Answer right after the skeleton appeared
- **WHEN** the responses of a gathering arrive 100 milliseconds after their skeleton appeared
- **THEN** the skeleton stays until 500 milliseconds after it appeared and the responses then replace it

#### Scenario: Skeleton after the content
- **WHEN** the section of the invitations shows its content, a reload shows that the gathering is in a project now and the line-up arrives right after the skeleton appeared
- **THEN** the skeleton stays until 500 milliseconds after it appeared

### Requirement: Data of a link before the press
The client SHALL request the data of the page behind a link of the client when the pointer rests on the link or a finger touches it. A press SHALL use these requests and SHALL still start its own clock. When the page behind the link holds a form, the form SHALL open with the values that the press loaded.

#### Scenario: Pointer rests on a link
- **WHEN** an organizer rests the pointer on a gathering in the gathering list without a press
- **THEN** the request for that gathering goes out and the gathering list stays

#### Scenario: Press while the data load
- **WHEN** the organizer then presses the link, the gathering has answered and the responses arrive before 1 second after the press
- **THEN** the page appears in one step with its responses, and no request went out twice

### Requirement: Open page before the press
A request that went out for a link before its press SHALL leave the open page as it is until the next navigation, also one that the client starts on its own, or the next press on "Try again". Until then its failure SHALL show nothing, an answer with status 401 SHALL not lead to the sign-in page, and the open page SHALL keep its content, its input and its alerts. A value that was saved while such a request ran SHALL stay, also when the request answers after the save.

#### Scenario: Request before the press failed
- **WHEN** the request that went out before the press failed and the organizer then presses the link
- **THEN** the request goes out again and the page shows its answer

#### Scenario: Request before the press fails on an open form
- **WHEN** an organizer has changed a field of a settings form, rests the pointer on "Cancel" without a press and the request for the settings fails
- **THEN** the form stays with the changed field and no failure shows

#### Scenario: Session ended before the press
- **WHEN** the session has ended and an organizer with a changed field in a settings form rests the pointer on "Cancel" without a press
- **THEN** the form stays with the changed field
- **AND** a press on "Cancel" leads to the sign-in page

#### Scenario: Save while the request runs
- **WHEN** the organizer rests the pointer on "Cancel", saves the form and the request for the settings answers after that with the old value
- **THEN** the client keeps the saved value

#### Scenario: Request before the press for data that failed
- **WHEN** a list of the open page shows its alert and the organizer rests the pointer on a link whose page needs the same data
- **THEN** the alert with "Try again" stays while the request runs

### Requirement: Request of a link after a press
After a navigation, also one that the client starts on its own, or a press on "Try again", a request that went out for a link before SHALL count as any other request, also when nobody pressed its link. An answer with status 401 SHALL lead to the sign-in page, and a failure can show on the open page. That an input in an open form is lost in rare cases is a known limit.

#### Scenario: Press on the same page with another search
- **WHEN** a link to the page that shows has another search, its request for the session still runs, the organizer presses the link and the request answers with status 401
- **THEN** the sign-in page shows

#### Scenario: Second press while the page still loads
- **WHEN** an organizer has pressed a link to the member list, which still loads, then presses a link to it with another search whose request for the session already runs, and the request answers with status 401
- **THEN** the sign-in page shows

#### Scenario: Request of another link after a press
- **WHEN** the request for the gathering list went out for a link on the member list, the organizer then presses "Settings", whose page still loads, and the request for the gathering list answers with status 401
- **THEN** the sign-in page shows

#### Scenario: Request of a link after "Try again"
- **WHEN** the request for the gathering list went out for a link on a page with a failed section, the organizer then presses "Try again" and the request for the gathering list answers with status 401
- **THEN** the sign-in page shows

### Requirement: No silent retry
A request that loads data SHALL fail at its first failure and SHALL not repeat on its own before the failure shows. While the browser reports that the device is offline, such a request SHALL still go out and fail at once. Two requests are exceptions and SHALL repeat up to three times when they fail. The one for the interface texts SHALL also wait for the connection, because the client can show no page without them. The one for the legal links repeats, because no page shows that it failed.

#### Scenario: No answer
- **WHEN** an organizer opens a gathering and the request for its responses fails without an answer
- **THEN** the failure of the responses shows after one request

#### Scenario: Device offline
- **WHEN** the browser reports that the device is offline and an organizer opens a gathering whose data the client does not hold
- **THEN** the notice of "Page that does not load" shows and no skeleton waits for the connection

#### Scenario: Legal links without an answer
- **WHEN** the request for the legal links gets no answer once and the server then answers
- **THEN** the footer shows the legal links without a press

### Requirement: One request after a failure
A page that opens after a request for its data failed since the press SHALL not send that request again on its own, also when it shows older data.

#### Scenario: Older data fail to load again
- **WHEN** the client holds older data of a page, an organizer presses its link and the request for these data fails
- **THEN** the page shows the older data after one request

### Requirement: Refused section while the sections fail to load
When the server refuses the section of a member and the form shows the notice of sections that failed to load, the error of the section SHALL stand below that notice and SHALL have the focus. This SHALL also hold when the sections fail while the save runs or after the refusal. While the sections still load after a refusal, the error SHALL stand without the select.

#### Scenario: Section refused without a list
- **WHEN** an organizer saves a member with a section that was deleted meanwhile, the server refuses it and the form shows no sections because they failed to load
- **THEN** the field "Section" shows "Try again" and "This section no longer exists. Choose another one.", in German "Dieses Register gibt es nicht mehr. Wähle ein anderes.", and this error has the focus

#### Scenario: Sections fail during the save
- **WHEN** an organizer presses "Save" while the sections still load, the sections then fail to load and the server refuses the section
- **THEN** the error of the section stands below "Try again" and has the focus

#### Scenario: Sections fail after the refusal
- **WHEN** the server refuses the section while the sections still load, and the sections then fail to load
- **THEN** the error of the section keeps the focus below "Try again"

### Requirement: Saved response whose overview does not load again
When a response is saved and the data of the invitation then fail to load again, the page SHALL show the answer of the server to the save. When several saves are answered in the order in which they were sent, the answer to the last one SHALL stay. The next page that uses these data SHALL load them again.

#### Scenario: Two saves without a reload
- **WHEN** two saves of a response succeed, their answers arrive in the order of the saves and no reload succeeds
- **THEN** the page shows the later response

#### Scenario: Gathering after the save
- **WHEN** an organizer saves a response, the overview does not load again and the organizer opens the gathering
- **THEN** the overview loads again

### Requirement: Content stays after a failed reload
When data that already show load again and that load ends without an answer or with a status other than 200, 401 and 404, a page or an area that uses them SHALL keep its content and show the warning of "Warning about the last state". An alert in place of a list SHALL show only while the list has never loaded or while "Alert in place of old settings" asks for it, and SHALL stay while "Try again" runs.

#### Scenario: Responses fail to load again
- **WHEN** the page of a gathering shows its responses, they load again and the server answers with status 500
- **THEN** the page still shows the responses, with the warning about the last state below their heading

#### Scenario: Address that shows is opened again
- **WHEN** the step "Check the invitation" shows, a navigation leads to the same address and the gathering fails to load again
- **THEN** the step stays with the warning about the last state above the page and no error page shows

#### Scenario: List with an alert
- **WHEN** an organizer opens the list of members for the first time and the server answers with status 500
- **THEN** the alert "The server did not answer. Try again in a moment." stands in place of the list

#### Scenario: Retry of a list
- **WHEN** the organizer presses "Try again" in that alert and the request has no answer yet
- **THEN** the alert stays and its button is locked

### Requirement: Shape of a skeleton
A skeleton SHALL have the shape of the content it stands for: the same cards, and each bar with the line height of the text it stands for. On a visit after the first on a device, its parts down to the start of the first list SHALL not move when the data arrive, except below a line that "Known and unknown lines of a skeleton" lets come later and below the actions of the summary where the estimate of "Place of the actions in the skeleton of the summary" is wrong.

#### Scenario: Cards stay in place
- **WHEN** an organizer has opened an open gathering without a project and with pending members who can be reminded before, opens it again in a new session of the browser at 1280 px and at 390 px and the responses arrive after their skeleton and after the gathering list
- **THEN** the card of the summary, the staffing block, the search field, the filters, the choices "Sort by" and "Group by", the line with the number of members, the heading of the first group and its card have the same top edge before and after, within 1 px

#### Scenario: Page opened from the gathering list stays in place
- **WHEN** an organizer has opened the responses of a gathering on the device before and opens an open gathering with a deadline, a title and a description that take several lines on a phone, no project and pending members who can be reminded from the gathering list at 1280 px and at 390 px, and the gathering arrives after the skeleton of the page
- **THEN** the links to the previous and the next gathering, the place, the title, the day strip, the deadline, the description and the parts of the responses have the same top edge before and after, within 1 px

### Requirement: Pulse of a skeleton
All skeletons of a page SHALL pulse together, also one that appears later. One pulse SHALL take 1.8 seconds and lower the opacity to 45 percent.

#### Scenario: Skeleton that appears later
- **WHEN** two skeletons of a page appeared at different times
- **THEN** both have the same opacity at any moment

### Requirement: Skeleton without motion
While the operating system asks for reduced motion, a skeleton SHALL stand still and show the word "Loading …", in German "Lädt …", in a free place at its upper right edge. The word SHALL take no room and cover no bar. Without reduced motion the word SHALL not show.

#### Scenario: Reduced motion
- **WHEN** the operating system asks for reduced motion and the skeleton of the responses shows at 1280 px and at 390 px
- **THEN** no bar changes its opacity, "Loading …" stands at the upper right edge and overlaps no bar, and the bars stand where they stand without the word

### Requirement: Skeleton under forced colours
With forced colours the bars of a skeleton SHALL stay visible against the page and the cards.

#### Scenario: Forced colours
- **WHEN** forced colours are on and a skeleton shows
- **THEN** each bar has the colour `GrayText`

### Requirement: Remembered shape
The device SHALL remember from the last load what a skeleton cannot know: the number of sections, whether projects exist and the size of the last line-up. The record SHALL hold only these three values and never a name, an id or an address. A missing or invalid record SHALL count as a first visit, on which the content may move.

#### Scenario: Sections known
- **WHEN** the device has loaded the responses of a gathering of an ensemble with 4 sections and an organizer opens a gathering whose responses are missing after 1 second
- **THEN** the skeleton holds a staffing block with 4 rows

#### Scenario: First visit
- **WHEN** the device holds no record, or one that is no valid record, and the skeleton of the responses shows
- **THEN** it holds no staffing block and the page works as usual

#### Scenario: Nothing personal
- **WHEN** an organizer has opened a gathering in a project with invited members
- **THEN** the record in the local storage holds two numbers and one yes or no value and nothing else

#### Scenario: Project of a cancelled gathering
- **WHEN** an organizer has opened a cancelled gathering in a project and the line-up has no answer
- **THEN** the record says that projects exist

### Requirement: States of an area
An area is a part of a page that has a heading and may fail on its own. It SHALL show exactly one of its skeleton, its content, its empty state or its failure. An empty state SHALL show only after an answer. The other areas SHALL stay usable while one loads or has failed. An area that only some records have SHALL show nothing until an answer says that the record has it, or until its data fail.

#### Scenario: One area fails
- **WHEN** the line-up of an open gathering in a project fails and its responses load
- **THEN** the section "At this gathering", in German "An diesem Treffen", shows its failure, and the responses show their content

#### Scenario: Two areas need the data that fail
- **WHEN** the overview of an open gathering in no project fails
- **THEN** the responses and the section "Invitations", in German "Einladungen", each show their failure, and "Cancel gathering", in German "Treffen absagen", and "Delete gathering", in German "Treffen löschen", stay usable

#### Scenario: Area that only some records have
- **WHEN** an organizer opens the invitation of a member to a gathering in a project and the request for the line-up fails
- **THEN** the page stays usable and the section "This gathering", in German "Dieses Treffen", shows the failure with "Try again", which loads only the line-up

### Requirement: Failure of an area
A failed area SHALL show in its place "The server did not answer. Try again in a moment.", in German "Der Server hat nicht geantwortet. Versuch es in einem Moment noch einmal.", with "Try again", in German "Erneut versuchen", which loads only this area. Data that another area needs too SHALL load for both. The failure SHALL stay while the retry runs, without a skeleton. The focus after the retry follows "Focus after a successful retry of a part" and "Focus after a retry that fails again".

#### Scenario: Retry runs
- **WHEN** an organizer presses "Try again" in a failed area and the request has no answer after 1 second
- **THEN** the failure still stands, "Try again" is locked and no skeleton shows

#### Scenario: Retry works
- **WHEN** that request then succeeds
- **THEN** the content stands in place of the failure and the heading of the area has the focus

#### Scenario: Retry fails
- **WHEN** that request then fails
- **THEN** the failure stands and "Try again" is enabled and has the focus

#### Scenario: Two failed areas
- **WHEN** two areas of a page that need different data failed and an organizer presses "Try again" in one of them
- **THEN** only the requests of that area go out and the failure of the other area stays

#### Scenario: Retry of data that two areas need
- **WHEN** the overview of an open gathering in no project failed and an organizer presses "Try again" in the section "Invitations", in German "Einladungen", and the request succeeds
- **THEN** exactly one request for the overview went out, the responses and the section show their content and the heading of the section has the focus

### Requirement: Failure of an area for a screen reader
The failure of an area SHALL appear in a region with `role="alert"` that stood on the page before the text. The name of the area SHALL precede the text for a screen reader only. The region SHALL hold neither the button nor the skeleton.

#### Scenario: Name before the text
- **WHEN** the responses of a gathering fail
- **THEN** the region with `role="alert"` reads "Responses: The server did not answer. Try again in a moment.", in German "Rückmeldungen: Der Server hat nicht geantwortet. Versuch es in einem Moment noch einmal.", and the visible text has no name in front

#### Scenario: Section that needs its own data
- **WHEN** the gatherings fail on the page of a member in a project
- **THEN** the region with `role="alert"` reads "Link to the project: The server did not answer. Try again in a moment."

#### Scenario: Area failed before the page appeared
- **WHEN** the responses fail 0.2 seconds after the press and the gathering answers after 0.5 seconds
- **THEN** the region with `role="alert"` is empty when the page appears and receives the text afterwards

### Requirement: Announcement of the loading
One region with `role="status"` SHALL exist from the start and stay the same element when the page changes. From 1 second after the press it SHALL say "The page is loading.", in German "Die Seite lädt.", while the skeleton of a page stands and "Part of the page is still loading.", in German "Ein Teil der Seite lädt noch.", while only areas are missing. Skeletons SHALL be hidden from assistive technology.

#### Scenario: Fast page
- **WHEN** all data of a page arrive before 1 second after the press
- **THEN** the region stays empty

#### Scenario: Page, then area
- **WHEN** a gathering answers after 2 seconds and its responses are still missing
- **THEN** the region says "The page is loading." and then "Part of the page is still loading."

#### Scenario: Skeleton in the accessibility tree
- **WHEN** a skeleton shows
- **THEN** neither its bars nor the word "Loading …" are in the accessibility tree

### Requirement: Announcement of the end of the loading
Once the last missing area has arrived, the region SHALL say "Everything is loaded.", in German "Alles ist geladen.", but only after it said that the page or a part of it loads. It SHALL not say so when an area failed, on the notice of "Page that does not load", on the page for a missing record and on the page for an invalid link. Opening another page SHALL empty the region. A return to the page that still shows SHALL let the region speak for that page again.

#### Scenario: Last area arrives
- **WHEN** the region said "Part of the page is still loading." and the last missing area arrives
- **THEN** it says "Everything is loaded."

#### Scenario: Page ends in an error
- **WHEN** the region said "The page is loading." and the critical data then fail
- **THEN** the notice of "Page that does not load" shows and the region is empty

#### Scenario: One area fails
- **WHEN** the region said "Part of the page is still loading.", one area arrives and the other one fails
- **THEN** the region does not say "Everything is loaded."

#### Scenario: Return before the other page appeared
- **WHEN** an area of a gathering is missing, the organizer presses "Members" and goes back before that page appeared
- **THEN** the region says "Part of the page is still loading." again and "Everything is loaded." once the area has arrived

### Requirement: Focus while a page loads
When the skeleton of a page appears and the pressed link is gone, the focus SHALL go to the main area, which shows no outline and is focusable only until the focus leaves it. A control that is still on the page SHALL keep the focus. Once the title is there, it SHALL take the focus as after any change of the page. An area that arrives later SHALL never move the focus. The first page of a visit SHALL move no focus.

#### Scenario: Pressed link is gone
- **WHEN** an organizer presses a gathering in the gathering list and the skeleton of its page appears
- **THEN** the main area has the focus
- **AND** once the gathering answers, its title has the focus

#### Scenario: Area arrives later
- **WHEN** the title has the focus, the organizer moves it to "Edit gathering", in German "Treffen bearbeiten", and the responses arrive
- **THEN** "Edit gathering" still has the focus

### Requirement: One label per action
Every button and every link that starts an action or opens a page to do so SHALL have the same label for the same action on every page. A label SHALL stand for one action only, so two different actions never share a label. The label SHALL not depend on the data that the action finds, such as an empty line-up.

#### Scenario: Line-up of a project from two pages
- **WHEN** an organizer opens the page of a project and the overview of an open gathering that is only in this project
- **THEN** both offer a link with the label "Set line-up", in German "Mitwirkende festlegen", and both links open the page `/projects/<id>/line-up` of this project

#### Scenario: Empty line-up and line-up with members
- **WHEN** an organizer opens the page of a project without members in the line-up and the page of a project with 25 members in it
- **THEN** both pages offer "Set line-up" without an explaining text next to it

#### Scenario: "Add member" means a new person
- **WHEN** an organizer opens the member list, the page of a project and the overview of an open gathering in a project
- **THEN** only the member list offers "Add member", in German "Mitglied hinzufügen", and it opens the form for a new member at `/members/new`

### Requirement: Object in the label of an action
An action SHALL take the object of its page, so its label MAY leave that object out. Where the page does not make the object clear, the label SHALL name it.

#### Scenario: Page of a project
- **WHEN** an organizer opens the page of the project Weihnachtsoratorium
- **THEN** the link to the page of its line-up reads "Set line-up", without the name of the project

#### Scenario: Gathering in two projects
- **WHEN** an organizer opens the overview of an open gathering in the projects Weihnachtsoratorium and Passion
- **THEN** the links read "Set line-up of Weihnachtsoratorium" and "Set line-up of Passion", in German "Mitwirkende im Projekt Weihnachtsoratorium festlegen" and "Mitwirkende im Projekt Passion festlegen"

### Requirement: Same action on another object
The label of the same action on another object SHALL keep the verb, the word for the people and the place of a number. A question before the action SHALL name the object. A new label SHALL take the words that the texts of Adunata already use for the action.

#### Scenario: Line-up of a project and of one gathering
- **WHEN** an organizer opens the overview of an open gathering in one project
- **THEN** it offers "Set line-up" for the project and "Set the line-up at this gathering", in German "Mitwirkende an diesem Treffen festlegen", for this gathering only, with the same verb and the same word for the people

#### Scenario: Question names the object
- **WHEN** an organizer presses "Delete member" on the form of Anna Bergmann and "Delete project" on the form of the project Passion
- **THEN** both labels have the verb "Delete" and the questions read "Delete Anna Bergmann?" and "Delete Passion?"

### Requirement: One form per kind of empty state
A page without any entry of its main content SHALL show a card with a title and one sentence, aligned left and without an icon, and one button with the variant `primary`, which then stands only in the card. A part of a page without an entry SHALL show one sentence, below its heading where it has one. When nothing is left to do, one sentence SHALL say so without a button. The sentence of every kind SHALL have the muted text colour.

#### Scenario: Main content of a page
- **WHEN** an organizer opens the list of sections while no section exists
- **THEN** a card shows the title "No sections yet", in German "Noch keine Register", as `h2`, one muted sentence and the link "Add section", in German "Register hinzufügen", with the variant `primary`, all aligned left and without an icon, and the head of the page holds no "Add section"

#### Scenario: Part of a page
- **WHEN** an organizer opens the page of a project whose line-up is empty
- **THEN** below the heading of the section "Line-up" one muted sentence reads "Nobody is in the line-up yet.", in German "Noch niemand wirkt mit."

#### Scenario: Nothing left to do
- **WHEN** every active member is invited to an open gathering in no project
- **THEN** the section "Invitations" shows "Every active member is invited.", in German "Alle aktiven Mitglieder sind eingeladen.", muted and without a link to invite

### Requirement: Place and time of an empty state
An empty state SHALL replace the element it stands for, so no heading, control or frame of the empty list stays, unless the text of its page keeps it. It SHALL appear only after the server has answered, never while the data load or after they failed.

#### Scenario: Answer is missing
- **WHEN** the gathering list has not loaded yet or its load failed
- **THEN** the page shows no "No gatherings yet" and no "No upcoming gatherings.", and "Create gathering" stands in the head of the page

### Requirement: Optional value that is not set
A page that shows a record SHALL leave out an optional value that is not set. The settings SHALL show "Not set", in German "Nicht gesetzt", in its place.

#### Scenario: Gathering without a description
- **WHEN** an organizer opens a gathering without a description
- **THEN** the page shows neither a text nor a heading in place of the description

#### Scenario: Setting without a value
- **WHEN** an organizer opens the settings while an optional setting without a default has no value
- **THEN** its row reads "Not set"

### Requirement: Label of the button that resets
The button that resets SHALL read "Reset search and filters", in German "Suche und Filter zurücksetzen", where the list has a search and filters or views, whichever of them emptied it. Where a list has only a search, it SHALL read "Reset search", in German "Suche zurücksetzen".

#### Scenario: Search with views
- **WHEN** an organizer searches the page "Set line-up", which has the views "All" and "Line-up", for "xyz" and no member matches
- **THEN** the button reads "Reset search and filters"

### Requirement: Focus after a reset
The button that resets leaves the page, so the focus SHALL move. It SHALL move to the search field where a form or a step lets a person tick members. On the overview of a gathering and on the list of members it SHALL move to the line with the number of rows. It SHALL never stay on the body of the page.

#### Scenario: Overview of a gathering
- **WHEN** an organizer presses "Reset search and filters" on the overview of a gathering with 14 invitations
- **THEN** the line "14 invitations", in German "14 Einladungen", has the focus

#### Scenario: List of members
- **WHEN** an organizer presses "Reset search and filters" on the list of 97 members
- **THEN** the line "1 to 25 of 97 members", in German "1 bis 25 von 97 Mitgliedern", has the focus

#### Scenario: Reset after a return
- **WHEN** an organizer searches the overview for "xyz", opens "Edit gathering", in German "Treffen bearbeiten", returns with "Cancel", in German "Abbrechen", presses "Reset search and filters", opens "Edit gathering" and returns once more
- **THEN** the search is empty, every filter is off and the list shows every row

### Requirement: Answer from before a new sign-in
An answer with status 401 to a request that went out before the organizer signed in again in the same tab SHALL neither open the sign-in page nor clear state nor show a warning. An answer with status 401 to a request of the new session SHALL still open the sign-in page.

#### Scenario: Save that answers after a new sign-in
- **WHEN** an organizer signs out while a save still runs, signs in again in the same tab without a reload, and the server then answers the save with status 401
- **THEN** the list of gatherings stays open

### Requirement: Overlays under the Content Security Policy
Opening and closing a dialog, popover or menu SHALL make the browser report no violation of the Content Security Policy and drop no style. While a dialog is open, the page behind it SHALL not scroll. A dialog SHALL look and behave as it does in a browser without the policy.

#### Scenario: Dialog "Notify the line-up?"
- **WHEN** an organizer opens and closes the dialog "Notify the line-up?", in German "Mitwirkende benachrichtigen?", on the overview of a gathering served with the policy of Adunata
- **THEN** the page fires no `securitypolicyviolation` event

#### Scenario: Dialog of the reminder
- **WHEN** an organizer opens and closes the dialog "Remind members?", in German "Mitglieder erinnern?", on the overview of a gathering with pending members, served with the policy of Adunata
- **THEN** the page fires no `securitypolicyviolation` event

#### Scenario: Popovers and menu
- **WHEN** an organizer opens and closes the calendar of a day field, the list of a select, the preselection "Apply a preselection" with its list of choices and the menu of the account, on pages served with the policy of Adunata
- **THEN** the pages fire no `securitypolicyviolation` event

#### Scenario: Page behind an open dialog
- **WHEN** an organizer opens a dialog on a page that is taller than the window and turns the mouse wheel over the page behind it
- **THEN** the page does not scroll and the computed `overflow` of `body` is `hidden`
- **AND** once the dialog closes, the computed `overflow` of `body` is what it was before the dialog opened

### Requirement: Question before a mail to somebody else
An action of an organizer that sends a mail to somebody else SHALL ask before it sends. Going back SHALL send nothing. The step "Check" of an invitation SHALL count as the question. An action that already asks for another reason SHALL ask only once and name the mail in that question. A mail that people request for themselves, such as the one with a sign-in link, SHALL need no question.

#### Scenario: Mail to one member
- **WHEN** an organizer presses "Send invitation" on the page of an invitation, "Send invitation" or "Send cancellation" in a row of the overview, or "Invite again", "Send invitation" or "Send reminder" on the page of a member of a project
- **THEN** no request goes out and a question is open each time

#### Scenario: Going back
- **WHEN** an organizer presses "Back", in German "Zurück", in one of these questions
- **THEN** the question closes, no request goes out and the outbox holds no new mail

#### Scenario: Step "Check" of an invitation
- **WHEN** an organizer presses "Send 2 invitations", in German "2 Einladungen senden", in the step "Check"
- **THEN** the invitations go out without a dialog

#### Scenario: Action that asks for another reason
- **WHEN** an organizer confirms the question of "Cancel gathering", which names the mail
- **THEN** the gathering is cancelled without a second question

#### Scenario: Sign-in link
- **WHEN** someone presses "Send sign-in link", in German "Anmeldelink senden"
- **THEN** the request goes out without a question

### Requirement: Content of the question before a mail
The question before a mail SHALL say who gets the mail and what the mail is about. An action for one member SHALL name the member, or the new mail address when the action is about that address. An action for a group SHALL give the number of members, also when the group holds only one. While the number is not known, the question SHALL describe the members in words. The question SHALL name further consequences, such as a link that stops working.

#### Scenario: One member
- **WHEN** the question of "Send invitation" for Clara Grün, whose link works, is open
- **THEN** it names Clara Grün, the invitation and the gathering and says that the old link stops working

#### Scenario: Several members
- **WHEN** the dialog "Remind members?", in German "Mitglieder erinnern?", opens for 2 members
- **THEN** it says that 2 members receive a reminder by mail and that their old link stops working

#### Scenario: Unknown number
- **WHEN** the question of "Cancel gathering" opens before the overview has loaded
- **THEN** it says "Everyone who has a mail about it is informed by mail."

### Requirement: Actions that may ask
Only an action that changes several things at once, a destructive action and an action that cannot be undone, such as one that sends a mail, SHALL be allowed to ask the organizer first. Every other action SHALL happen without a question. An action that changes several things at once MAY leave the question out when it can be undone.

#### Scenario: Action that can be undone
- **WHEN** an organizer presses "Take back {name}" in the list "Taken out" of a gathering
- **THEN** the member stands at the gathering again and no question opens

### Requirement: Look and behavior of the question before a mail to one member
The question of "Send invitation", "Send cancellation", "Invite again" for one member and "Send reminder" SHALL follow the requirements for a question before a destructive action, with two exceptions. Its confirming button SHALL have the primary variant and carry no alert colour. Its description SHALL be the text that the capability of the action names.

#### Scenario: Look
- **WHEN** an organizer opens the question of "Send invitation" in the light and in the dark colour scheme
- **THEN** a dialog with the role `alertdialog` shows "Back" with the variant `outline` and the focus, and "Send invitation" filled with the primary colour

#### Scenario: Escape
- **WHEN** the question is open and the organizer presses Escape
- **THEN** the question closes, no request goes out and the button that opened it has the focus

#### Scenario: Server fails
- **WHEN** an organizer confirms each of these questions and the server answers with status 500
- **THEN** each question stays open, shows "This did not work. If it happens again, tell the operator the error {id}." inside the dialog and its confirming button is enabled and has the focus

#### Scenario: Refusal
- **WHEN** an organizer confirms the question of "Send invitation" and the server refuses it with the code `ended`
- **THEN** the question stays open with "This gathering has ended and can no longer change." and "Back" has the focus

### Requirement: Focus after a question before a mail whose button is gone
When the page loads new data while the question before a mail to one member is open, the question SHALL stay open, also when the page no longer offers its button. When such a question then closes without a mail, the focus SHALL be on the main heading of the page.

#### Scenario: Button gone behind the question
- **WHEN** the question of "Send cancellation" in a row of the overview shows a failure, the overview loads again with the mail of that row waiting and the organizer presses "Back"
- **THEN** the question stayed open until then, the row shows no "Send cancellation" and the main heading has the focus

### Requirement: Page for a missing record
A page of the organizer area whose record does not exist SHALL look like the page for an unknown address and SHALL keep the address. Its main heading SHALL be "This page does not exist", in German "Diese Seite gibt es nicht". Its sentence and its link SHALL name the record as the scenarios say. Every page below a record SHALL show it too. When a record above the one of the page is missing, the page SHALL name the one above.

#### Scenario: Missing gathering
- **WHEN** an organizer opens `/gatherings/99`, `/gatherings/99/edit`, `/gatherings/99/invite`, `/gatherings/99/line-up` and `/gatherings/99/invitations/3`, and no gathering has the id 99
- **THEN** each page reads "Perhaps the gathering was deleted.", in German "Vielleicht wurde das Treffen gelöscht.", the link "To the gatherings", in German "Zu den Treffen", leads to `/gatherings` and the address stays

#### Scenario: Missing project
- **WHEN** an organizer opens `/projects/99`, `/projects/99/edit`, `/projects/99/shortlist`, `/projects/99/line-up` and `/projects/99/members/3`, and no project has the id 99
- **THEN** each page reads "Perhaps the project was deleted.", in German "Vielleicht wurde das Projekt gelöscht.", the link "To the gatherings", in German "Zu den Treffen", leads to `/gatherings` and the address stays

#### Scenario: Missing member
- **WHEN** an organizer opens `/members/99` and no member has the id 99
- **THEN** the page reads "Perhaps the member was deleted.", in German "Vielleicht wurde das Mitglied gelöscht.", and the link "To the members", in German "Zu den Mitgliedern", leads to the member list

#### Scenario: Missing section
- **WHEN** an organizer opens `/settings/sections/99` and no section has the id 99
- **THEN** the page reads "Perhaps the section was deleted.", in German "Vielleicht wurde das Register gelöscht.", and the link "To the sections", in German "Zu den Registern", leads to `/settings/sections`

#### Scenario: Missing invitation
- **WHEN** an organizer opens `/gatherings/5/invitations/99`, the gathering exists and the overview holds no invitation with the id 99
- **THEN** the page reads "Perhaps the member no longer stands at this gathering.", in German "Vielleicht steht das Mitglied nicht mehr an diesem Treffen.", and the link "To the gathering", in German "Zum Treffen", leads to `/gatherings/5`

#### Scenario: Missing member of a project
- **WHEN** an organizer opens `/projects/7/members/99`, the project exists and the member is neither in its line-up nor asked for it
- **THEN** the page reads "Perhaps the member no longer takes part.", in German "Vielleicht wirkt das Mitglied nicht mehr mit.", and the link "To the project", in German "Zum Projekt", leads to `/projects/7`

#### Scenario: Project deleted a moment after it loaded
- **WHEN** the page of a project shows, somebody else deletes the project and the organizer opens the page of one of its members within 10 seconds
- **THEN** the page reads "Perhaps the project was deleted." with the link "To the gatherings"

#### Scenario: Only a list knows that the record is gone
- **WHEN** an organizer opens the page "Shortlist members" of a project, the project loads and a list of it answers with status 404 before the members have shown
- **THEN** the page for a missing record shows and names the project

#### Scenario: Closed gathering exists
- **WHEN** an organizer opens the invite page, and once more the line-up page, of a gathering that is cancelled or has ended
- **THEN** the page of that gathering opens, as before

### Requirement: Focus and breadcrumbs on the page for a missing record
Once the page for a missing record shows, the focus SHALL stand on its main heading, also when it is the first page that the browser loads. The breadcrumbs SHALL show only the pages above whose names are known, all as links, as on a page that does not load.

#### Scenario: First load
- **WHEN** an organizer opens `/settings/sections/99` in the address bar and no section has the id 99
- **THEN** the main heading has the focus and the breadcrumbs show the links "Settings" and "Sections" and nothing after them

#### Scenario: Automatic check
- **WHEN** axe checks the page for a missing record at 1280 px and at 390 px, in light and dark
- **THEN** it reports no violation, and the page scrolls only vertically

### Requirement: Record that disappears from a page without input
When a reload says that the record of an open page without input no longer exists, the page for a missing record SHALL show in its place. This SHALL hold for the page of a gathering, of a project and of one member in a project. After a deletion that the organizer confirmed on the page, the list SHALL open as before and neither that page nor a failure SHALL show in between.

#### Scenario: Gathering deleted by somebody else
- **WHEN** the page of a gathering shows, it loads again and the server answers the gathering with status 404
- **THEN** the page reads "Perhaps the gathering was deleted." with the link "To the gatherings" at the same address

### Requirement: Form whose record no longer exists
When a reload says that the record of an open page with input no longer exists, the page SHALL keep every input. Above its main heading it SHALL show the text and the link of "Something that no longer exists" as an `Alert` of the kind error in a region with `role="alert"`, and the focus SHALL not move. While the alert of a failed action on that page gives the same reason, the text SHALL not stand above as well.

#### Scenario: Member deleted by somebody else
- **WHEN** an organizer has changed the first name in the form of a member, the list of members loads again and no longer holds the member
- **THEN** the form keeps the changed name and above it stands "This member no longer exists." with the link "To the members"

#### Scenario: Other pages with input
- **WHEN** the record disappears during a reload while the form of a gathering, of a project or of a section, a line-up page, a choice of members to invite or the page of one invitation holds input
- **THEN** the page keeps the input and shows above its main heading the text and the link for its record

#### Scenario: Own deletion
- **WHEN** an organizer confirms the deletion of a member in the form of that member and the list of members loads again before it opens
- **THEN** the form never shows "This member no longer exists."

### Requirement: Cancel after the record no longer exists
Once a page with input knows that its record no longer exists, whether from a save, from a reload or from the check of a join, "Cancel" SHALL NOT show the record from data loaded before. Where "Cancel" leads to the page of the record, the page for a missing record SHALL show.

#### Scenario: Cancel after a refused save
- **WHEN** an organizer opens the form of a gathering, saves it within 10 seconds, the server answers with status 404 and the organizer presses "Cancel"
- **THEN** the page reads "Perhaps the gathering was deleted." and not the title of the gathering

#### Scenario: Cancel after the check of a join
- **WHEN** the check of a join answers with status 404 and the organizer presses "Cancel" in the form of the gathering
- **THEN** the page reads "Perhaps the gathering was deleted."

### Requirement: Link in the text about something that no longer exists
The text about something that no longer exists SHALL end with the link that "Page for a missing record" names for that record, in a page, a form and a dialog alike. It SHALL have no link while the page that the link opens is already open. An action on a list itself SHALL show the text without a link, because that list loads again. A page behind a personal link or a link to a project SHALL show no such link.

#### Scenario: Question about a gathering that no longer exists
- **WHEN** an organizer confirms the question "Cancel {title}?" and the server answers with status 404
- **THEN** the question stays open and its alert reads "This gathering no longer exists." followed by the link "To the gatherings", which leads to `/gatherings`

#### Scenario: Form of a member
- **WHEN** an organizer saves the form of a member, and once more decides in the dialog about new links, and the server answers with status 404
- **THEN** the alert reads "This member no longer exists." followed by the link "To the members"

#### Scenario: Moving a section
- **WHEN** an organizer moves a section and the server answers with status 404
- **THEN** the alert above the list reads "This section no longer exists." without a link, and the list loads again

### Requirement: Warning about the last state
When data that a page shows fail to load again, a warning SHALL say "The server did not answer. You see the last state.", in German "Der Server hat nicht geantwortet. Du siehst den letzten Stand." It SHALL hold "Try again", in German "Erneut versuchen". The content and every input SHALL stay and the focus SHALL not move. The warning SHALL go once the data have loaded, also when that load started on its own. While data load again on their own, nothing SHALL show it.

#### Scenario: Reload fails
- **WHEN** the list of members shows, it loads again and the server answers with status 500
- **THEN** the list stays, an `Alert` of the kind warning shows the text with "Try again" and the focus stays where it was

#### Scenario: Later load works on its own
- **WHEN** that warning stands and a load that nobody pressed for succeeds
- **THEN** the warning is gone and the focus stays where it was

#### Scenario: Load in the background
- **WHEN** data of an open page load again and have no answer after 1 second
- **THEN** the page shows no sign of it

#### Scenario: Form with input
- **WHEN** an organizer has changed a field in a form, the data of the form load again and the server does not answer
- **THEN** the changed field stays and the warning stands above the page

### Requirement: Place of the warning about the last state
When one area of a page is out of date, the warning SHALL stand below the heading of that area. When two or more are, or when data are out of date that belong to no area or to an area without a visible heading, one warning SHALL stand above the page and none in an area. Data that two areas need SHALL count only for the first of them. Above the page means above the main heading in the frame of the organizer area and above the first section in the narrow frame.

#### Scenario: One area
- **WHEN** only the line-up fails to load again on the page of a project
- **THEN** the warning stands below the heading "Line-up ({count})" and nowhere else

#### Scenario: Two areas
- **WHEN** the responses and the line-up of an open gathering in a project fail to load again
- **THEN** one warning stands above the page and no area holds one

#### Scenario: Data of the whole page
- **WHEN** the gathering fails to load again on its page
- **THEN** one warning stands above the page

#### Scenario: Data that two areas need
- **WHEN** only the overview of an open gathering in no project with invitations fails to load again
- **THEN** the warning stands below the heading of the responses and nowhere else

#### Scenario: Data that two areas need without a heading of the first
- **WHEN** only the overview of an open gathering without invitations fails to load again
- **THEN** one warning stands above the page and no area holds one

### Requirement: Retry from the warning about the last state
"Try again" in the warning SHALL load the data that are out of date and that the warning stands for. The warning SHALL stay at its place until every load of the retry has ended. When it succeeds, the focus SHALL go to the heading of the area, or to the main heading for a warning above the page. When it fails, the warning SHALL stay and "Try again" SHALL have the focus. The limits of the focus after a retry of a part SHALL hold here too.

#### Scenario: Retry works
- **WHEN** an organizer presses "Try again" in the warning above the page of a gathering and the data load
- **THEN** the warning is gone and the main heading has the focus

#### Scenario: Retry fails
- **WHEN** an organizer presses "Try again" in a warning, the load has no answer after 1 second and then fails
- **THEN** the warning stood all the time, its button was locked during the load, and "Try again" is enabled and has the focus

#### Scenario: One of two areas loads first
- **WHEN** the responses and the line-up of an open gathering in a project are out of date, an organizer presses "Try again" in the warning above the page, the line-up loads and then the responses fail again
- **THEN** the warning stood above the page with the focus on its button until the responses failed, and then the warning stands below the heading of the responses and its "Try again" has the focus

### Requirement: Warning about the last state for a screen reader
The text of the warning SHALL appear in a region with `role="alert"` that stood on the page before it. For a warning in an area the name of the area SHALL precede the text for a screen reader only. The region SHALL hold neither the button nor the status of its load.

#### Scenario: Area out of date
- **WHEN** only the responses of a gathering fail to load again
- **THEN** the region with `role="alert"` reads "Responses: The server did not answer. You see the last state." and holds no button and no element with `role="status"`

### Requirement: Content of a failed area that needs no data
A failed area SHALL keep its heading, its links and its buttons that do not need the missing data. Other areas SHALL keep what they show.

#### Scenario: Line-up of a project fails
- **WHEN** the line-up of a project fails to load and its asked members load
- **THEN** the section "Line-up" shows "Set line-up" and the failure with "Try again", and the section "Asked" shows the asked members

### Requirement: Failures without a message
Only data that a complete page can lack SHALL fail without a message. These are the links of the footer, the name of the ensemble, the preview below the field "Projects" and the suggestions in the form of a gathering, the number of invitations in the notice after a save of a gathering, the number of mails in the question before cancelling a gathering, the list of gatherings behind the links to the previous and the next gathering, and the time zone of the instance where a page only shows times.

#### Scenario: Preview fails
- **WHEN** an organizer ticks a project in the form of a gathering and the line-up of that project fails to load
- **THEN** the form shows no preview and no failure, and "Save" works

#### Scenario: Number in a notice fails
- **WHEN** a gathering saves and the number of its invitations for the notice fails to load
- **THEN** the notice says that the gathering is saved, without the number and without a failure

#### Scenario: Number of mails in the question before a cancellation fails
- **WHEN** an organizer presses "Cancel gathering" and the overview that the question requests fails to load
- **THEN** the question keeps "Everyone who has a mail about it is informed by mail.", shows no failure and still offers "Cancel gathering"

### Requirement: No warning about the last state for failures without a message
The warning about the last state SHALL not stand for data that fail without a message.

#### Scenario: List behind the links to other gatherings fails
- **WHEN** the page of a gathering shows and only the list of gatherings fails to load, for the first time or again
- **THEN** the page shows neither a failure nor the warning about the last state

#### Scenario: List behind the suggestions fails
- **WHEN** the form of a gathering is open and only the list of gatherings fails to load, for the first time or again
- **THEN** the form shows neither a failure nor the warning about the last state

### Requirement: Missing time zone of the instance
Without the time zone of the instance a page that only shows times SHALL name the zone of a gathering with its times. The line of the last change on the page of one invitation follows "Time of the last change as an instant" of `responses`.

#### Scenario: Time zone fails on the page of one invitation
- **WHEN** an organizer opens the page of one invitation to a gathering with times and the time zone of the instance fails to load
- **THEN** the page names the zone of the gathering with its times and shows no failure

### Requirement: Fault in the client
When the client itself fails while it shows a page, the page SHALL show the main heading "This page cannot be shown", in German "Diese Seite lässt sich nicht anzeigen", and the text "An error occurred. If it happens again, tell the operator.", in German "Ein Fehler ist aufgetreten. Passiert es wieder, sag dem Betreiber Bescheid." A page whose request failed SHALL keep the texts of "Page that does not load".

#### Scenario: Exception while a page renders
- **WHEN** the code of a page throws an exception that no request caused
- **THEN** the page shows this heading and this text in the frame it had, a screen reader announces the text, and "The server did not answer" shows nowhere

#### Scenario: Request without an answer
- **WHEN** the request for the data of a page fails without an answer, and once more with an answer that the client cannot read
- **THEN** the page shows "The page is not loading right now" and "Try again"

### Requirement: Reload after a fault in the client
The page about a fault in the client SHALL offer the button "Reload page", in German "Seite neu laden", in place of "Try again". It SHALL load the document again at the same address.

#### Scenario: Press on the button
- **WHEN** someone presses "Reload page"
- **THEN** the browser loads the document again and the address stays

### Requirement: Word for a mark
Days or places of a gathering that are marked as not fixed yet SHALL read with the word "Probably", in German "Voraussichtlich", before them, once before all places. It SHALL start with a capital letter at the start of a line or a value and with a small one within a line, a sentence or a subject and after a colon. No preposition SHALL follow or precede it. No text about a mark SHALL use the German "vorläufig", which belongs to an answer.

#### Scenario: Several places
- **WHEN** the places "Hannover" and "Celle" are marked and stand alone in a line
- **THEN** the line reads "Probably Hannover and Celle", in German "Voraussichtlich Hannover und Celle"

#### Scenario: Within a line
- **WHEN** a notice names the stored gathering "Tour" from 12 March 2027 at 18:00 to 14 March 2027 at 15:00 with marked days
- **THEN** it reads "Tour, probably Fri, March 12, 18:00 – Sun, March 14, 2027, 15:00 saved.", in German "Tour, voraussichtlich Fr., 12. März, 18:00 – So., 14. März 2027, 15:00 gespeichert."

### Requirement: Marked days in a text
Wherever a page or a mail names start and end of one gathering in a text, in the compact, short or full form or as days without times, the mark SHALL stand before it when the days are marked. That covers rows, subtitles, notices, options, "The whole time" in the response form, subjects and entries of a mail.

#### Scenario: Line of its own
- **WHEN** an organizer opens the page "Line-up at this gathering" of a gathering without times from 12 to 14 March 2027 with marked days
- **THEN** the line below the heading reads "Probably Fri, March 12 – Sun, March 14, 2027", in German "Voraussichtlich Fr., 12. – So., 14. März 2027"

#### Scenario: Subject of a mail
- **WHEN** Adunata invites a member to that gathering
- **THEN** the subject ends with ", probably March 12–14, 2027", in German ", voraussichtlich 12.–14. März 2027"

#### Scenario: The whole time
- **WHEN** a member opens the response form of a gathering from Friday to Sunday without times and with marked days
- **THEN** the second line of "The whole time" reads "Probably Friday to Sunday", in German "Voraussichtlich Freitag bis Sonntag"

### Requirement: Marked days beside their days
Where a day strip or a date block shows marked days on a page, a line SHALL carry the mark: "Probably" and the compact form for a gathering with times, or "Probably" and the days in words with day and month for one without. The line SHALL stand where the line of the times stands, in its size and colour. The form of a gathering SHALL show no such line, because its checkbox says the same.

#### Scenario: Several days without times
- **WHEN** a member opens the personal link of a gathering from 12 to 14 March 2027 without times and with marked days
- **THEN** the line below the day strip reads "Probably March 12 to 14", in German "Voraussichtlich 12. bis 14. März"

#### Scenario: One day without times
- **WHEN** the gathering lasts only 19 June 2027
- **THEN** the line reads "Probably June 19", in German "Voraussichtlich 19. Juni"

#### Scenario: Form of a gathering
- **WHEN** an organizer ticks the checkbox below start and end
- **THEN** the form shows the day strip as before and no line with "Probably" below it

### Requirement: Parts without the mark of the days
The cells and the name of a day strip, a date block, a month with its year, the span of a project, the last day to answer and a day in a message about a field SHALL stay as they are when the days of a gathering are marked.

#### Scenario: Head of a project
- **WHEN** the only gathering of a project runs from 12 to 14 March 2027 with marked days
- **THEN** the head of the project names 12 to 14 March 2027 without "Probably"

#### Scenario: Last day to answer
- **WHEN** a member opens the personal link of a gathering with marked days and a deadline
- **THEN** the sentence about the last day to answer reads as without the mark

### Requirement: Alert in place of old settings
When the settings fail to load as the form of a table opens, the page SHALL show the alert with "Try again" in place of the form, also when older settings are known. The warning about the last state SHALL NOT stand for these data at the same time.

#### Scenario: Form of a table opens without an answer
- **WHEN** the page "Settings" shows an old name of the ensemble, an organizer presses "Edit" in the panel "Ensemble" and the server answers with status 500
- **THEN** the page shows its heading and the alert without a field, and after "Try again" the field holds the name that the server then sends

### Requirement: Signs of the answers in a response form
Each answer that a response form offers SHALL show its round sign with its word: a check mark for "Yes", a question mark for "Maybe" and a cross for "No" and for "I decline", in German "Ja", "Vielleicht", "Nein" and "Ich sage ab". The circle of an answer that is not chosen SHALL be outlined on the surface colour. The circle of the chosen answer SHALL be filled with the primary colour. A screen reader SHALL read only the word.

#### Scenario: Nothing chosen yet
- **WHEN** a member without a response opens the form
- **THEN** the circles of "Yes", "Maybe" and "No" have the same fill and the same edge

#### Scenario: Another answer than "Yes"
- **WHEN** a member chooses "No"
- **THEN** the circle of "No" is filled with the primary colour and the circles of "Yes" and "Maybe" are outlined

#### Scenario: Stored response
- **WHEN** a member who accepted opens the form to change the response
- **THEN** only the circle of "Yes" is filled with the primary colour

#### Scenario: Decline after the deadline
- **WHEN** the deadline has passed and a member presses "I decline"
- **THEN** its circle changes from outlined to filled with the primary colour
- **AND** a second press outlines it again

### Requirement: Known and unknown lines of a skeleton
In the head of a page and in an area, a skeleton SHALL show each optional line that the data on the client already tell, and a known text SHALL take as many lines as on the loaded page. It SHALL leave out a line or a button whose presence only the missing answer tells, and an unknown text that always exists SHALL take one line. What stands below these MAY move when the answer arrives. The loaded page SHALL keep no room for a line that it does not show.

#### Scenario: Gathering without a deadline and a description from the list
- **WHEN** an organizer opens an open gathering without a deadline and a description and with pending members who can be reminded from the gathering list and the skeleton of the page shows
- **THEN** the skeleton of the responses stands directly below the day strip, and the parts of the head and of the responses have the same top edge after the gathering has arrived, within 1 px

#### Scenario: Cancelled gathering from the list
- **WHEN** an organizer opens a cancelled gathering from the gathering list and the skeleton of the page shows
- **THEN** the skeleton holds a line for the statement that the gathering is cancelled and no place for the button to edit

#### Scenario: Direct visit
- **WHEN** an organizer opens the address of an open gathering with a deadline, a description and a title and a place of one line directly, and neither the gathering nor the gathering list has arrived
- **THEN** the skeleton shows the links to the previous and the next gathering, the place, the title, the day strip and the responses, without a place for the button to edit, the deadline, the description or the actions of the summary
- **AND** once the gathering arrives, the links, the place and the title stand where they stood, and the day strip, the deadline and the description follow below them

#### Scenario: Gathering list arrives before the gathering
- **WHEN** the skeleton of a direct visit stands and the gathering list arrives before the gathering
- **THEN** the skeleton takes over the lines that the list tells

#### Scenario: Responses without groups
- **WHEN** an organizer has chosen "Nothing" under "Group by" for a gathering and the skeleton of its responses shows in the same session
- **THEN** it holds no heading of a group

### Requirement: Place of the actions in the skeleton of the summary
The skeleton of the responses SHALL show a place for the actions of the summary when the gathering still takes reminders and the gathering list counts pending members. The list does not tell who can be reminded or notified or whose mail failed, so this place is an estimate, and what stands below it MAY move where the estimate is wrong.

#### Scenario: Pending members
- **WHEN** the skeleton of the responses shows for an open gathering whose deadline has not passed and the gathering list counts 4 pending members
- **THEN** the skeleton holds a place for a button in the summary

#### Scenario: Everyone has answered
- **WHEN** the skeleton of the responses shows for an open gathering and the gathering list counts no pending member
- **THEN** the skeleton holds no place for a button in the summary

### Requirement: Place of the window while a page loads
When the skeleton of a page appears after a press, the window SHALL stand at the top of the page, also when the page before was scrolled or the focus goes to the main area. Once the title is there, the window SHALL stand at the top too, so it does not move for a person who has not scrolled.

#### Scenario: Press far down in the list
- **WHEN** an organizer scrolls down the gathering list, presses a gathering and the skeleton of its page appears
- **THEN** the window stands at the top of the page and the main area has the focus
- **AND** the window still stands at the top once the gathering has arrived and its title has the focus

### Requirement: Wait of a page behind a link
The response page and the page behind a link to a project SHALL keep their main area empty until 1 second after the client opened the address. Header and choice of language SHALL stand during that time. Data that arrive within it SHALL show the page complete and without a skeleton. After it the skeleton of the page SHALL stand until the data arrive or fail, and "Shortest time of a skeleton" SHALL hold.

#### Scenario: Answer within the second
- **WHEN** a member opens a personal link and the answer arrives 0.9 seconds later
- **THEN** the header with the choice of language stands above an empty main area until then, and the page appears without a skeleton

#### Scenario: Slow answer
- **WHEN** a member opens a personal link or a link to a project and the request has no answer after 1 second
- **THEN** the main area shows the skeleton of that page, and the region of "Announcement of the loading" says "The page is loading.", in German "Die Seite lädt."

#### Scenario: Answer right after the skeleton appeared
- **WHEN** the answer arrives 100 milliseconds after the skeleton appeared
- **THEN** the skeleton stays until 500 milliseconds after it appeared, and the page then replaces it without a transition

#### Scenario: Failure while the skeleton stands
- **WHEN** the request fails 100 milliseconds after the skeleton appeared, once with status 500 and once with status 404
- **THEN** the skeleton stays until 500 milliseconds after it appeared, and then the notice of "Page that does not load" or the page of an invalid link replaces it

#### Scenario: Failure within the second
- **WHEN** the request fails 0.2 seconds after the member opened the link
- **THEN** the notice of "Page that does not load" shows at once and no skeleton appears

#### Scenario: Link without a secret
- **WHEN** someone opens `/invitation` or `/project` without a secret
- **THEN** the page of an invalid link shows at once

### Requirement: Focus while a page behind a link loads
The skeleton of a page behind a link SHALL move no focus, because no press in the client opened the page.

#### Scenario: Language chosen while the page loads
- **WHEN** a member has the focus on the choice of language while the skeleton of the response page appears and the page then replaces it
- **THEN** the choice of language still has the focus

#### Scenario: Nothing has the focus
- **WHEN** a member opens a personal link and its skeleton appears
- **THEN** neither the main area nor a heading takes the focus

### Requirement: Another link in the same tab
When the address changes to another link of the same page, which changes only its fragment, the page of the first link SHALL leave at once, also its skeleton and its notice. The second link SHALL have a wait of its own with a new second. An answer to the first link that arrives later SHALL not show. Data that the client still holds for the second link SHALL show at once.

#### Scenario: Second link is slow
- **WHEN** the page of a personal link shows, the member opens another personal link in the same tab and its request has no answer
- **THEN** the main area is empty at once, the region of "Announcement of the loading" is empty, and the skeleton appears 1 second after the change

#### Scenario: Second link is fast
- **WHEN** the request of the second link has its answer 0.9 seconds after the change
- **THEN** the page of the second link appears without a skeleton

#### Scenario: Change while the skeleton stands
- **WHEN** the skeleton of the first link stands and the member opens a second link
- **THEN** the skeleton leaves at once and appears again 1 second after the change if the second link has no answer
- **AND** an answer to the first link that arrives meanwhile shows nothing

#### Scenario: Second link before the first page appeared
- **WHEN** the member opens a second link 0.9 seconds after the first one, while the client still loads the code of the page, and the second link has no answer
- **THEN** the skeleton appears 1 second after the change

#### Scenario: First link failed
- **WHEN** the notice of "Page that does not load" stands for the first link and the member opens a second link in the same tab
- **THEN** the notice leaves, and the page of the second link shows once its answer arrives

#### Scenario: Return to the first link
- **WHEN** the member goes back to the first link while the client still holds its data
- **THEN** its page shows at once and without a skeleton

### Requirement: Secret of a link while its page loads
The secret of a link SHALL leave the client only in the header `Authorization` of a request. The wait and the skeleton SHALL put it into no storage of the browser, no message of the console and no part of the address outside the fragment.

#### Scenario: Skeleton of a personal link
- **WHEN** a member opens a personal link, its skeleton appears and the page then shows
- **THEN** neither the local storage, the session storage nor the console holds the secret, and no address of a request contains it

### Requirement: Sign of the start
For the first second after the entry page and its style sheet have loaded, the window SHALL be empty in the colour of the page until the first page shows. From then on a spinner SHALL stand in the middle of the window on that colour, also when the script of the client has not loaded yet. It SHALL look like the spinner of a button, but larger, and SHALL turn without a restart until it goes. A start that ends within the first second SHALL show no spinner.

#### Scenario: Script still loads
- **WHEN** someone opens `/members` without reduced motion and the script of the client has no answer after 1 second
- **THEN** a spinner stands in the middle of the window, at 1280 px and at 390 px

#### Scenario: First second
- **WHEN** less than 1 second has passed since the entry page and its style sheet loaded and no page is there yet
- **THEN** the window shows only the colour of the page, in the light and in the dark scheme

#### Scenario: Client takes over
- **WHEN** the spinner shows, the script then runs and the texts are still missing
- **THEN** the spinner is the same element as before and its turn goes on without a jump

#### Scenario: Fast start
- **WHEN** the first page is there within the first second
- **THEN** no spinner appears and the page shows at once

### Requirement: End of the sign of the start
The spinner of the start SHALL stay until the first page, its skeleton, an error page or the notice about missing texts is there, and for at least 500 milliseconds once it has appeared. No blank window SHALL follow it. It SHALL not hold back the skeleton of a page. Once it has gone, it SHALL not return before the document loads again. While the device is offline and the texts wait for a connection, it SHALL stay.

#### Scenario: Everything is slow
- **WHEN** an organizer opens the address of a gathering and the texts, then the session and then the gathering each take more than 1 second
- **THEN** the spinner stays without a gap until the skeleton of the gathering shows, and the page follows the skeleton

#### Scenario: Page without a skeleton
- **WHEN** an organizer opens `/members`, the session is known and the members have no answer after 1 second
- **THEN** the spinner stays until the page with the members shows

#### Scenario: Page right after the spinner
- **WHEN** the first page is there 100 milliseconds after the spinner appeared
- **THEN** the spinner stays until 500 milliseconds after it appeared and the page then shows

#### Scenario: Texts fail
- **WHEN** the spinner shows and every request for the texts fails
- **THEN** the notice in German and in English takes the place of the spinner

#### Scenario: Session or data fail
- **WHEN** the spinner shows and the request for the session fails, or the gathering that an organizer opened fails
- **THEN** the error page takes the place of the spinner

### Requirement: Start on a personal link
On a personal link the start SHALL end as soon as the header shows, when that happens within the first second. No spinner SHALL then appear, and "Wait of a page behind a link" SHALL hold for the area below the header. Once the spinner has appeared, it SHALL stay until the page or its skeleton is there, and the header SHALL show only after it.

#### Scenario: Fast start with slow data
- **WHEN** a member opens the personal link of an invitation or of a project, the texts are there within the first second and its data has no answer
- **THEN** the header shows at once above an empty main area, no spinner appears and the skeleton of the page follows

#### Scenario: Slow start with slow data
- **WHEN** the spinner shows on the personal link of an invitation or of a project, the texts then arrive and its data has no answer
- **THEN** the spinner stays until the skeleton of the page shows, and no empty main area shows between them

### Requirement: Words of the start
While the operating system asks for reduced motion, the line "Loading …" and its German form "Lädt …" SHALL stand in the middle of the window in place of the spinner of the start, at the same times. Neither line SHALL name the product or the ensemble. Each line SHALL carry its language in `lang`.

#### Scenario: Reduced motion
- **WHEN** the operating system asks for reduced motion and the texts have no answer after 1 second
- **THEN** both lines stand in the middle of the window, the first with `lang="de"` and the second with `lang="en"`, and no spinner shows

#### Scenario: Reduced motion in the first second
- **WHEN** the operating system asks for reduced motion and less than 1 second has passed
- **THEN** neither line shows

#### Scenario: Instance with the name of the ensemble
- **WHEN** the operator set the name `Vocal Ensemble Lindenhall` and the texts have no answer after 1 second
- **THEN** the region with `role="status"` holds only "Loading …" and its German form "Lädt …"

### Requirement: Start for a screen reader
A region with `role="status"` SHALL exist from the start of the document, SHALL be empty for a screen reader until the sign appears and SHALL then hold both lines of "Words of the start", also while the spinner shows. The spinner SHALL be hidden from a screen reader.

#### Scenario: Screen reader
- **WHEN** the spinner shows without reduced motion
- **THEN** the region with `role="status"` holds both lines in the accessibility tree, neither line is visible and the spinner is not in that tree

### Requirement: Line of the name in the header
The sidebar and every header SHALL keep the height of one line for the name of the ensemble from the moment they show. Until it is known which name they show, the line SHALL stay empty, without a skeleton. A name of one line SHALL move nothing when it arrives. A name of more than one line MAY move what stands below it. The links of the footer MAY be missing without a word until they arrive.

#### Scenario: Name arrives late
- **WHEN** an organizer opens `/members` and the request for the name is answered with a name of one line after the page shows, at 1280 px, at 390 px and at 390 px with the text at 200 %
- **THEN** the destinations of the sidebar or the main area have the same top edge before and after, within 1 px, and the line of the name was empty before

#### Scenario: Name fails
- **WHEN** the request for the name fails for the first time after the page shows
- **THEN** "Adunata" stands in the line and nothing below it moves

### Requirement: List whose title needs no data
On a page with a skeleton of its own, a list whose title needs no data SHALL be secondary, although it is the main content. The title and the actions in the head SHALL stand and work while the list loads and after it failed. A failure SHALL stand in place of the list. A list without a heading of its own SHALL take its name for a screen reader from the title of the page, and that title SHALL have the focus after a "Try again", in German "Erneut versuchen", that works.

#### Scenario: List is missing
- **WHEN** an organizer opens the list of gatherings and the list has no answer after 1 second
- **THEN** the main heading "Gatherings", in German "Treffen", and the actions of the head stand and work, and a skeleton stands in place of the list

#### Scenario: List fails
- **WHEN** the server answers the request for the list of gatherings with status 500
- **THEN** the title and the actions stay, the notice with "Try again" stands in place of the list, and the region with `role="alert"` reads "Gatherings: The server did not answer. Try again in a moment.", in German "Treffen: Der Server hat nicht geantwortet. Versuch es in einem Moment noch einmal."

#### Scenario: Retry of the list works
- **WHEN** the organizer presses "Try again" in that notice and the list loads
- **THEN** the list shows and the main heading "Gatherings" has the focus

### Requirement: Form that appears in one piece
On a page with a skeleton of its own, a form SHALL appear once every part of it has answered or failed since the press. Until then its skeleton SHALL stand and no field SHALL be usable, also while the client holds older data of a part. Data that only give a field its suggestions are no part of the form. A failed part that is critical SHALL lead to "Page that does not load" instead of the form. Once the form has appeared, its skeleton SHALL not come back.

#### Scenario: One part is missing
- **WHEN** an organizer opens the form of a new gathering and the list of projects has no answer after 1 second
- **THEN** the skeleton of the form stands and the page holds no field
- **AND** once the list answers, the whole form shows

#### Scenario: Older data of a part
- **WHEN** the client holds an older list of projects, an organizer opens the form of a new gathering and the list has no new answer after 1 second
- **THEN** the skeleton of the form stands until the new answer is there

#### Scenario: Part loads again
- **WHEN** the form of a new gathering shows with text in "Title", in German "Titel", and the list of projects loads again without an answer
- **THEN** the form stays with its text and no skeleton shows

### Requirement: Failure of a part of a form
When secondary data of a form fail on the first load, the notice with "Try again", in German "Erneut versuchen", SHALL stand at the field that needs them, and the rest of the form SHALL stay usable. "Try again" SHALL load only these data and SHALL keep every input. The time zone of the instance in the form of a gathering is the exception, which "Time zone as a part of the form of a gathering" of `gatherings` describes.

#### Scenario: Field without its data
- **WHEN** an organizer opens the form of a new member, the list of sections fails, the organizer enters a first name and presses "Try again" at the field "Section", in German "Register", and the list loads
- **THEN** the field shows its choices and the first name is still there

### Requirement: Title that needs no data
On a page with a skeleton of its own, a title that needs no data SHALL stand as real text above the skeleton, also for a screen reader, and SHALL name the browser tab as on the loaded page. It SHALL stay the same heading when the data arrive, so it keeps the focus. When "Page that does not load" replaces the page while the title has the focus, the heading of that page SHALL take it.

#### Scenario: Title above the skeleton
- **WHEN** an organizer opens the form of a new gathering and its skeleton stands
- **THEN** the accessibility tree holds the main heading "Create gathering", in German "Treffen anlegen", with the focus, the browser tab reads "Create gathering · " and the name in the header, and the region with `role="status"` says "Part of the page is still loading.", in German "Ein Teil der Seite lädt noch."

#### Scenario: Data arrive
- **WHEN** the data then arrive
- **THEN** the same heading still has the focus and the region says "Everything is loaded.", in German "Alles ist geladen."

#### Scenario: Critical data fail after the skeleton
- **WHEN** the heading "Create gathering" has the focus above the skeleton and the list of projects then fails
- **THEN** the heading "The page is not loading right now", in German "Die Seite lädt gerade nicht", has the focus
