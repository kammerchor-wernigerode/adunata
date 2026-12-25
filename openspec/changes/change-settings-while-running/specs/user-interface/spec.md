# Spec Delta

## MODIFIED Requirements

### Requirement: Edges and corners
An edge SHALL be 1 px wide. A control SHALL have an edge in the colour for controls, and a separator, a card or a disabled field an edge in the separator colour. A button that opens and closes content, such as the trigger of a fold, SHALL have the edge of a control, unless it forms the head of its card.

#### Scenario: Trigger of a fold
- **WHEN** someone reads every `CollapsibleTrigger` in `client/src/routes/` and opens a page with one of them, such as the year of past gatherings in the gathering list, in the light and in the dark colour scheme and while the operating system forces its own colours
- **THEN** no button inside a `CollapsibleTrigger` has the variant `ghost`, and the trigger shows an edge of 1 px in the colour for controls, or in the colour of the system while it forces its own colours, or for a trigger that forms the head of its card the edge of the card on that side and, on a side where the card has none, its own edge in the separator colour

### Requirement: Line styles
A solid line SHALL mean valid. A dashed line SHALL mean cancelled or inactive and nothing else. A hatched fill SHALL mean tentative. A control that is disabled SHALL keep a solid edge. A disabled button SHALL show its text in the soft text colour, a disabled field in the text colour.

#### Scenario: Cancelled gathering
- **WHEN** a page shows the day strip of a cancelled gathering
- **THEN** the strip has a dashed edge and each weekday and number is struck through

#### Scenario: Disabled button
- **WHEN** a button is disabled
- **THEN** its edge is solid and its text has the soft text colour

### Requirement: Navigation in the header
The navigation of organizers SHALL show the entries "Gatherings", "Members" and "Settings", in German "Treffen", "Mitglieder" and "Einstellungen", in this order. The current entry of the navigation SHALL have the weight 600 and an underline of 2 px in the primary colour. The entries SHALL wrap to a further line before they leave the screen.

#### Scenario: Current entry
- **WHEN** an organizer is on the list of members
- **THEN** the entry for members is heavier than the others and underlined in the primary colour

#### Scenario: Settings entry
- **WHEN** an organizer is on the page "Settings", on the form of a table of settings, on the list of sections or on the form of a section
- **THEN** the entry "Settings", in German "Einstellungen", follows the entry for members and is the current entry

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
- **WHEN** an organizer opens the page "Edit line-up", in German "Mitwirkende bearbeiten", of a project at `/projects/:id/line-up`
- **THEN** its search field and its chips that are not chosen have the computed background colour of a card, not of the page

#### Scenario: Paging buttons on the surface colour
- **WHEN** an organizer opens the second page of a member list longer than one page in light and in dark colours
- **THEN** the buttons "Previous" and "Next", in German "Zurück" and "Weiter", have the computed background colour of a card and an edge of 1 px

#### Scenario: Edge and forced colours stay
- **WHEN** the operating system forces its own colours and an organizer opens the member list
- **THEN** the search field, the chips and the trigger "More filters" still show their edge of 1 px, and a chosen chip its edge of 3 px in the colour of the system for a selection

## ADDED Requirements

### Requirement: Look of a disabled field
A field that is disabled or read-only SHALL have a fill and a solid edge of 1 px in the separator colour and its text in the text colour at full opacity. That holds for text fields, selects, search fields in a form, the button of the date picker and checkboxes. The chevron of a select SHALL have the soft text colour, and the check mark of a checkbox the text colour.

#### Scenario: Empty disabled field
- **WHEN** an organizer sees an empty disabled field next to an empty open one, in light and in dark colours
- **THEN** the disabled one is filled in the separator colour and the open one in the surface colour

#### Scenario: Contrast of a locked value
- **WHEN** the end-to-end test of contrast measures the text of a read-only field in light and dark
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
