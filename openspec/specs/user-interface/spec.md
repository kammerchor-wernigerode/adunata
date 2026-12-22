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
- **THEN** exactly one button of the view is filled with the primary colour
- **AND** each control of a list in the sense of the requirement "Controls of a list on the page colour", such as search, filters such as the trigger "More filters", in German "Weitere Filter", and sorting, has the colour that this requirement gives it and an edge
- **AND** every other button that is no control of a list in the sense of that requirement has the surface colour and an edge, including the buttons "Previous" and "Next", in German "Zurück" and "Weiter", that turn the pages of a list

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
Motion SHALL only answer an action of the person, such as opening a menu or expanding a block. Nothing SHALL move when a page loads or scrolls. While the operating system asks for reduced motion, no block SHALL animate, and whatever the motion showed SHALL still be readable.

#### Scenario: Page load
- **WHEN** a page appears
- **THEN** no section fades, slides or scales in

#### Scenario: Reduced motion
- **WHEN** the operating system asks for reduced motion and someone opens the account menu
- **THEN** the menu appears without an animation

### Requirement: Edges and corners
An edge SHALL be 1 px wide. A control SHALL have an edge in the colour for controls, and a separator or a card an edge in the separator colour. A button that opens and closes content, such as the trigger of a fold, SHALL have the edge of a control, unless it forms the head of its card.

#### Scenario: Trigger of a fold
- **WHEN** someone reads every `CollapsibleTrigger` in `client/src/routes/` and opens a page with one of them, such as the year of past gatherings in the gathering list, in the light and in the dark colour scheme and while the operating system forces its own colours
- **THEN** no button inside a `CollapsibleTrigger` has the variant `ghost`, and the trigger shows an edge of 1 px in the colour for controls, or in the colour of the system while it forces its own colours, or for a trigger that forms the head of its card the edge of the card on that side and, on a side where the card has none, its own edge in the separator colour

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
A control SHALL have a corner radius of 0.5rem, a card exactly 0.75rem, and a chip or a tag a fully rounded end. An entry of the places field SHALL have a corner radius of 0.4rem instead. The preview below the field "Projects" of the form of a gathering SHALL have an edge in the text colour and the corner radius of a control.

#### Scenario: Entry of the places field
- **WHEN** someone reads `client/src/routes/_organizer/gatherings/-components/PlacesField.tsx`
- **THEN** an entry of the field has the class `rounded-md`, which the theme resolves to 0.4rem

#### Scenario: Edge of the preview of the projects
- **WHEN** the form of a gathering shows the preview below the field "Projects" in the light and in the dark colour scheme
- **THEN** the preview has an edge of 1 px in the text colour of that scheme and no alert colour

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

### Requirement: Two page widths
Every page SHALL have one of two widths. The reading width SHALL serve pages that people read or fill in and SHALL keep a line of body text at 75 characters or fewer. The listing width SHALL serve pages with a list and SHALL give a row with a name, a status, a presence bar of 14 days and details room for each. The header SHALL have the width of the page below it.

#### Scenario: Response page on a wide screen
- **WHEN** a member opens the response page on a screen 1280 px wide
- **THEN** the content and the header share the reading width and stand in the middle

#### Scenario: List of members on a wide screen
- **WHEN** an organizer opens the list of members on a screen 1280 px wide
- **THEN** the content and the header share the listing width

### Requirement: Widths inside a page
A block of running text on a page of the listing width SHALL keep to the reading width. A field for a short value, such as a search, SHALL be at most as wide as a named field width. A width SHALL be stated as a number only in the one place that defines the named widths. Pages and blocks SHALL refer to a width by its name. A region with `role="alert"` SHALL be no wider than the reading width.

#### Scenario: Description on a listing page
- **WHEN** an organizer reads the description of a gathering above its overview on a screen 1280 px wide
- **THEN** no line of the description is longer than the reading width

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
A section SHALL run from edge to edge of the screen, without side edges and without rounded corners, while its page is narrower than the reading width on a page of that width, or narrower than a list needs for columns on a page of the listing width. A band in the page colour SHALL separate two such sections. On a wider page a section SHALL be a card.

#### Scenario: Phone
- **WHEN** a member opens the response page on a phone 390 px wide
- **THEN** each section spans the whole width, has no rounded corners and keeps its content 1rem from the edge

#### Scenario: Reading page between phone and desktop
- **WHEN** someone opens a page of the reading width on a screen 600 px wide
- **THEN** each section is a card with four edges

### Requirement: Controls of a list on the page colour
Controls that act on a list, such as search, filters and sorting, SHALL stand on the page colour and be filled with it, also while they are disabled. The same controls inside a form SHALL keep the surface colour. The buttons "Previous" and "Next", in German "Zurück" and "Weiter", that turn the pages of a list are no such controls and SHALL keep the surface colour and an edge.

#### Scenario: Controls of the member list
- **WHEN** an organizer opens the member list in light and in dark colours at 390 px with "More filters", in German "Weitere Filter", expanded
- **THEN** the search field, the trigger "More filters" and each of the chips "All", "Active" and "Inactive" and the section chips that is not chosen have the computed background colour of the page, and a chosen chip shows the selected surface

#### Scenario: Controls of the overview of a gathering
- **WHEN** an organizer opens the overview of a gathering in light and in dark colours at 390 px with "More filters", in German "Weitere Filter", expanded
- **THEN** the search field, the status chips, the trigger "More filters", each chip of sections, beds and cars that is not chosen and the selects "Sort by", in German "Sortieren nach", and "Group by", in German "Gruppieren nach", have the computed background colour of the page

#### Scenario: Disabled trigger during a deletion
- **WHEN** an organizer opens the page of a gathering at 390 px, clicks "Delete gathering", in German "Treffen löschen", and pauses the time of the withdraw period
- **THEN** the trigger "More filters", in German "Weitere Filter", is disabled and has the computed background colour of the page in light and in dark colours

#### Scenario: Order of the list of gatherings
- **WHEN** an organizer opens the list of gatherings in light and in dark colours
- **THEN** the chip "By project" or "By date", in German "Nach Projekt" or "Nach Datum", that is not chosen has the computed background colour of the page and the chosen one shows the selected surface

#### Scenario: Same controls inside a form
- **WHEN** an organizer opens the page "Edit line-up", in German "Mitwirkende bearbeiten", of a project at `/projects/:id/line-up`
- **THEN** its search field and its chips that are not chosen have the computed background colour of a card, not of the page

#### Scenario: Paging buttons on the surface colour
- **WHEN** an organizer opens the second page of a member list longer than one page in light and in dark colours
- **THEN** the buttons "Previous" and "Next", in German "Zurück" and "Weiter", have the computed background colour of a card and an edge of 1 px

#### Scenario: Edge and forced colours stay
- **WHEN** the operating system forces its own colours and an organizer opens the member list
- **THEN** the search field, the chips and the trigger "More filters" still show their edge of 1 px, and a chosen chip its edge of 3 px in the colour of the system for a selection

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
- **THEN** the header shows "Adunata"

#### Scenario: Long name without navigation
- **WHEN** the operator set the name `Project Ensemble for Early Music Elbaue` and a person without a session opens the sign-in page at 320 px
- **THEN** the name wraps, the language select stays in the header and the page scrolls only vertically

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

### Requirement: Navigation in the header
The navigation of organizers SHALL show the entries "Gatherings", "Members" and "Settings", in German "Treffen", "Mitglieder" and "Einstellungen", in this order. The current entry of the navigation SHALL have the weight 600 and an underline of 2 px in the primary colour. The entries SHALL wrap to a further line before they leave the screen.

#### Scenario: Current entry
- **WHEN** an organizer is on the list of members
- **THEN** the entry for members is heavier than the others and underlined in the primary colour

#### Scenario: Settings entry
- **WHEN** an organizer is on the list of sections, on the form of a new section or on the form of an existing section
- **THEN** the entry "Settings", in German "Einstellungen", follows the entry for members and is the current entry

### Requirement: Navigation entry on pages of a project
On every page under `/projects` the entry "Gatherings" SHALL be the current entry, with the same look and the same `aria-current` as on a page under `/gatherings`.

#### Scenario: Gatherings entry on pages of a project
- **WHEN** an organizer is on the form of a new project, on the page of a project or on the form of an existing project
- **THEN** the entry "Gatherings", in German "Treffen", has `aria-current="page"` and no other entry has it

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

### Requirement: Project line on pages about a gathering
A gathering that lies in one or more projects SHALL show on a page or in a mail about one gathering, directly below the day strip and muted in small text, the line "Part of {names}", in German "Teil von {names}". `{names}` SHALL be the current names of its projects by name ignoring case, joined in the language of the reader as "Joined places" of `gatherings` joins places. A gathering without a project SHALL show no line.

#### Scenario: Response page of a gathering in a project
- **WHEN** a member whose language is English opens the personal link of an open gathering with a description that lies in the project "Weihnachtsoratorium 2027"
- **THEN** directly below the day strip and before the description the page shows "Part of Weihnachtsoratorium 2027" muted in small text, and the line holds no link
- **AND** a member whose language is German gets the German text instead: "Part of Weihnachtsoratorium 2027", in German "Teil von Weihnachtsoratorium 2027"

#### Scenario: Two projects by name ignoring case
- **WHEN** a gathering lies in the projects "Weihnachtsoratorium 2027" and "Passion 2028" and a member whose language is English opens its personal link
- **THEN** the line reads "Part of Passion 2028 and Weihnachtsoratorium 2027", in German "Teil von Passion 2028 und Weihnachtsoratorium 2027"

#### Scenario: Names of mixed case
- **WHEN** a gathering lies in the projects "Weihnachtsoratorium", "passion" and "Johannes" and a member whose language is English opens its personal link or reads its invitation
- **THEN** the line reads "Part of Johannes, passion, and Weihnachtsoratorium", in German "Teil von Johannes, passion und Weihnachtsoratorium", on the response page, on the overview, in the list by date and in the mail

#### Scenario: Three projects
- **WHEN** a gathering lies in the projects "C", "A" and "B" and an organizer opens its overview
- **THEN** the line reads "Part of A, B, and C", in German "Teil von A, B und C"

#### Scenario: Gathering without a project
- **WHEN** a member opens the personal link of a gathering that lies in no project and an organizer opens its overview
- **THEN** neither page shows "Part of", in German "Teil von", the day strip of the response page is followed by the description of the gathering, and the day strip of the overview is followed by the notes for a cancelled or ended gathering, the deadline and the description

#### Scenario: Response page in every state with a day strip
- **WHEN** a member opens the personal link of a gathering in the project "Passion 2028" that is cancelled, that has begun or that has ended
- **THEN** the page shows "Part of Passion 2028", in German "Teil von Passion 2028", below the day strip in each of the three states

#### Scenario: Renamed project on the next load
- **WHEN** an organizer renames the project "Passion 2028" to "Passion 2029" and then opens the overview of a gathering in it, and a member opens the personal link of that gathering
- **THEN** both pages read "Part of Passion 2029", in German "Teil von Passion 2029"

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
No dialog or second step SHALL ask "Are you sure?" before a deletion or a single removal, such as taking a member out of a line-up or off a gathering. The button of the action SHALL instead turn into a button that withdraws it for a period, and the action SHALL happen only when the period ends. The withdraw button SHALL name what it withdraws, such as "Withdraw deletion", in German "Löschen widerrufen", or "Withdraw removal", in German "Herausnehmen widerrufen".

#### Scenario: No question
- **WHEN** an organizer presses a button that deletes something or takes a member out
- **THEN** no dialog and no question appear, and the same place offers to withdraw the action

#### Scenario: Removal names its withdraw button
- **WHEN** an organizer presses "Remove from the line-up" or "Take off this gathering"
- **THEN** the button reads "Withdraw removal" and "Pause the time" stands next to it

### Requirement: Look of the withdraw button
The button SHALL keep the neutral look of a button before and during the withdraw period. When its label wraps, the number of seconds left SHALL stay on the line of the last word of the label.

#### Scenario: Neutral button
- **WHEN** a button of a deletion or a removal shows either of its states
- **THEN** it has the look of a button with the variant `outline` and no warning colour

#### Scenario: Number with the last word
- **WHEN** an organizer presses "Delete member" on the form of a member 390 px wide with text at 200 % and the label "Withdraw deletion" wraps
- **THEN** the number of seconds left stands on the same line as the word "deletion", directly after it

### Requirement: Pause button of the withdraw period
During the period a second button SHALL stand next to the withdraw button and stop the time. It SHALL read "Pause the time", in German "Zeit anhalten", while the time runs and "Let the time run", in German "Zeit weiterlaufen lassen", while it stands, and SHALL carry no `aria-pressed`. It SHALL appear when the period starts and disappear when the period ends or is withdrawn.

#### Scenario: Second button during the period
- **WHEN** an organizer presses "Delete member", in German "Mitglied löschen"
- **THEN** a button with the accessible name "Pause the time", in German "Zeit anhalten", the variant `outline` and no `aria-pressed` stands next to "Withdraw deletion", in German "Löschen widerrufen", and it is gone once the deletion is withdrawn or the period ends

### Requirement: Stopping the time in the withdraw period
Only a press SHALL stop or run on the time, never pointer, hover or focus. Stopping SHALL hold the number of seconds and the bar together, and running on SHALL continue both from the rest. While the time stands, nothing SHALL be deleted or removed, however long it stands, and the form SHALL stay disabled. A disabled checkbox of that form that is checked SHALL still look checked. Leaving the page while the time stands SHALL send nothing.

#### Scenario: Time stands
- **WHEN** an organizer presses "Delete member", waits three seconds, presses "Pause the time" and then waits 60 seconds
- **THEN** no request to delete goes out, the button reads "Let the time run", in German "Zeit weiterlaufen lassen", the withdraw button still shows 7, the bar has `animation-play-state` paused and the warning alert starts with "Anna Bergmann is not deleted while the time stands still."

#### Scenario: Leave the page while the time stands
- **WHEN** the time stands and the organizer leaves the form, then 60 seconds pass
- **THEN** no request to delete goes out and the member stays

#### Scenario: Checked box during the period
- **WHEN** an organizer presses "Delete member" on the form of an active member and then "Pause the time", in the light and in the dark colour scheme and while the operating system forces its own colours
- **THEN** the disabled checkbox "Active" shows its check mark and looks checked, as it did before the press

### Requirement: Withdraw and focus during the period
The withdraw button SHALL withdraw the action whether the time runs or stands. After a press the focus SHALL stay on the pressed button.

#### Scenario: Withdraw while the time stands
- **WHEN** the time stands and the organizer presses "Withdraw deletion"
- **THEN** no request to delete goes out, the second button is gone and the status says "Anna Bergmann stays.", in German "Anna Bergmann bleibt."

#### Scenario: Focus after a press
- **WHEN** the organizer presses "Pause the time" and then "Let the time run" from the keyboard
- **THEN** after each press the focus is on that same button

### Requirement: Alert while the time stands
While the time stands, the warning alert of the period SHALL say so in its first sentence, such as "Anna Bergmann is not deleted while the time stands still.", in German "Anna Bergmann wird nicht gelöscht, solange die Zeit steht.", and keep its other sentences. Once the time runs again, the alert SHALL show its text of a running period.

#### Scenario: Time runs on from the rest
- **WHEN** an organizer presses "Delete member", waits three seconds, presses "Pause the time", waits 60 seconds and then presses "Let the time run"
- **THEN** the warning alert starts with "Anna Bergmann will be deleted shortly." again, no request to delete goes out within the next 6 seconds and the request to delete goes out 7 seconds after the press

### Requirement: Announcements of the withdraw period
A visually hidden region with `role="status"` SHALL speak "The time stands still. Nothing happens until you let it run.", in German "Die Zeit steht. Nichts geschieht, bis du sie weiterlaufen lässt.", once on each stop and "The time runs again.", in German "Die Zeit läuft weiter.", once on each run on. No region SHALL speak on every second.

#### Scenario: One announcement per press
- **WHEN** the organizer presses "Pause the time", then "Let the time run", and three seconds pass
- **THEN** the hidden status region held "The time stands still. Nothing happens until you let it run." after the first press, holds "The time runs again." after the second, and its text does not change while the seconds pass

### Requirement: Layout of the buttons in the withdraw period
The withdraw button and the button that stops the time SHALL be at least 2.75rem high and wrap a long label. They SHALL stand side by side in a wide container and below each other in a narrow one.

#### Scenario: Narrow container
- **WHEN** the form is shown 320 px wide, or 390 px wide with text at 200 %, during the period
- **THEN** the two buttons stand below each other, no label is cut and the page scrolls only vertically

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

### Requirement: Overlays within the Content Security Policy
Opening and closing a dialog, popover or menu SHALL make the browser report no violation of the Content Security Policy and drop no style. While a dialog is open, the page behind it SHALL not scroll. A dialog SHALL look and behave as it does in a browser without the policy.

#### Scenario: Dialog "Notify members"
- **WHEN** an organizer opens and closes the dialog "Notify members?", in German "Mitglieder benachrichtigen?", on the overview of a gathering served with the policy of Adunata
- **THEN** the page fires no `securitypolicyviolation` event

#### Scenario: Dialog of the reminder
- **WHEN** an organizer opens and closes the dialog "Remind members?", in German "Mitglieder erinnern?", on the overview of a gathering with pending members, served with the policy of Adunata
- **THEN** the page fires no `securitypolicyviolation` event

#### Scenario: Popovers and menu
- **WHEN** an organizer opens and closes the calendar of a day field, the preselection "Apply a preselection" with its list of choices and the menu of the account, on pages served with the policy of Adunata
- **THEN** the pages fire no `securitypolicyviolation` event

#### Scenario: Page behind an open dialog
- **WHEN** an organizer opens a dialog on a page that is taller than the window and turns the mouse wheel over the page behind it
- **THEN** the page does not scroll and the computed `overflow` of `body` is `hidden`
- **AND** once the dialog closes, the computed `overflow` of `body` is what it was before the dialog opened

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
A bar at the bottom of a section, or right after the card it ends, SHALL run from edge to edge of the screen exactly when its section or that card does. The width below which a section runs from edge to edge SHALL be stated once per page width, and the section and the bar, `Section` and `ActionBar`, SHALL take it from there.

#### Scenario: Bar on a phone and on a desktop
- **WHEN** someone opens a page with a bar at the bottom of its section, such as the line-up of a project on the listing width, or a page with a bar after the card it ends, such as the form of a section on the reading width, at 390 px, at 600 px and at 1280 px
- **THEN** the left and the right edge of the bar each stand within 1 px of those of its section, or of the card it ends, and the page scrolls only vertically

#### Scenario: One breakpoint per page width
- **WHEN** someone reads `client/src/components/Section.tsx` and `client/src/components/ActionBar.tsx`
- **THEN** neither names the container variant `@max-reading/page` or `@max-columns/page`, each takes its classes per page width from `client/src/hooks/usePageWidth.ts`, and a unit test fails when a class of the reading width in that file uses a variant of the form `@max-<name>/page:` other than `@max-reading/page:` or a class of the listing width one other than `@max-columns/page:`

### Requirement: Long words in the texts of a withdraw period
Every text of a deletion or a removal with a withdraw period that names a title or a name, before, during and after the period, SHALL wrap a word without spaces inside its section, so the page scrolls only vertically on a phone.

#### Scenario: Deletion of a record with a long name
- **WHEN** an organizer deletes and then withdraws a gathering, a project, a member and a section, each with a title or name of 100 characters without spaces, at 320 px and at 390 px with text at 200 %
- **THEN** each text that names it shows the whole word inside the page and the page scrolls only vertically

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
A control that disables its pressed button while a request runs SHALL put the focus back on that button once the request has failed unexpectedly and the button is enabled again. The focus SHALL never stay on the body of the page.

Each scenario below presses the button so that the focus lies on the body while the request runs, lets the server answer the request with status 500 and waits for the focus.

#### Scenario: Send of the invitations
- **WHEN** an organizer presses "Send {count} invitations", in German "{count} Einladungen senden", in the step "Check" of the invite page of a gathering, and once more on the invite page of a project, and `POST` of the invitations fails
- **THEN** each step shows "The invitations were not sent. Try again.", in German "Die Einladungen sind nicht verschickt. Versuch es noch einmal.", and "Send {count} invitations" is enabled and has the focus

#### Scenario: Save of a line-up
- **WHEN** an organizer ticks a member on the line-up page of a project, and once more on the line-up page of a gathering, presses "Save", in German "Speichern", and the save fails
- **THEN** each page shows "Something went wrong. Try again.", in German "Etwas ist schiefgegangen. Versuch es noch einmal.", and "Save" is enabled and has the focus

#### Scenario: Sign-in
- **WHEN** someone enters a mail address on the sign-in page and presses "Send sign-in link", in German "Anmeldelink senden", and the request fails, and someone presses "Sign in", in German "Anmelden", on the page of a sign-in link and the confirmation fails
- **THEN** each page shows "Something went wrong. Try again." and the pressed button is enabled and has the focus

#### Scenario: Step "Check the change"
- **WHEN** an organizer presses "Save and add to the project", in German "Speichern und ins Projekt hängen", in the step "Check the change" and the save fails before the server took it
- **THEN** the step shows "Something went wrong. Try again." and "Save and add to the project" is enabled and has the focus

#### Scenario: Controls of a gathering
- **WHEN** an organizer presses "Cancel gathering", in German "Treffen absagen", in the question of the page of a gathering, "Resend", in German "Neu senden", next to a failed mail in the overview, "Take back {name}" in the list "Taken out", and "Resend" and "Revoke link", in German "Link widerrufen", on the page of an invitation, and each request fails
- **THEN** each control shows "Something went wrong. Try again." and the pressed button is enabled and has the focus

#### Scenario: Controls of a member of a project
- **WHEN** an organizer presses "Add to the line-up", in German "Von Hand eintragen", on the page of an asked member, and "Invite again", in German "Erneut einladen", "Resend" and "Revoke link" in the section "Link to the project", and each request fails
- **THEN** each section shows "Something went wrong. Try again." and the pressed button is enabled and has the focus

#### Scenario: Send in a dialog
- **WHEN** an organizer presses "Notify", in German "Benachrichtigen", in the dialog of the overview of a gathering, "Send reminders", in German "Erinnerungen senden", in the dialog "Remind members?", in German "Mitglieder erinnern?", and "Send reminders" in the dialog "Remind the line-up?", and each send fails
- **THEN** each dialog stays open, shows "Something went wrong. Try again." and its send button is enabled and has the focus

#### Scenario: Retry after a failed load
- **WHEN** a list fails to load, an organizer presses "Try again", in German "Erneut versuchen", in its alert and the load fails again, and a page fails to load, someone presses "Try again" on that page and the load fails again
- **THEN** the alert and the page still stand and the pressed "Try again" is enabled and has the focus

### Requirement: Limits of the focus after a failed request
The rule "Focus after a failed request" SHALL hold unless the person has moved the focus to another control during the request. A control that moves the focus to a notice, a title or a refused field after a failure SHALL keep that rule. After a request that succeeds, each control SHALL keep its own focus rule.

#### Scenario: Focus moved during the request
- **WHEN** an organizer presses "Resend" on the page of an invitation, moves the focus to another link of the page while the request runs and the request fails
- **THEN** the focus stays on that link

#### Scenario: Refusal keeps its own target
- **WHEN** the server refuses a save of the form of a member with 422 for the field "Mail address"
- **THEN** the focus is on the field "Mail address", not on "Save"

### Requirement: Focus in menus, dialogs and withdraw periods after a failed request
For an item of a menu, which closes with the press, the rule "Focus after a failed request" SHALL put the focus on the trigger of the menu. In an open dialog the focus SHALL never leave the dialog. The buttons of a withdraw period follow "Withdraw and focus during the period" instead.

#### Scenario: Sign-out from the menu
- **WHEN** an organizer opens the menu "Account of {name}", in German "Konto von {name}", presses "Sign out", in German "Abmelden", and the sign-out fails
- **THEN** "Something went wrong. Try again." stands next to the trigger and the trigger has the focus

### Requirement: One request per press
A press while the request of a button runs SHALL start no second request.

#### Scenario: Second press while running
- **WHEN** an organizer presses "Notify" in the dialog of the overview of a gathering and presses it again before the button is disabled
- **THEN** exactly one `POST` of the notification goes out

### Requirement: Icon of the client
Every page SHALL name an icon for the browser tab and one for the home screen of a phone. The icon SHALL show a white, small "a" of the serif typeface on the primary colour of the light colour scheme, in both colour schemes. The server SHALL serve both without a sign-in.

#### Scenario: Browser tab
- **WHEN** a person without a session opens the sign-in page
- **THEN** the browser tab shows the icon

#### Scenario: Home screen of a phone
- **WHEN** a person adds a page of Adunata to the home screen of a phone
- **THEN** the home screen shows the icon and no picture of the page
