## MODIFIED Requirements

### Requirement: Type
Body text SHALL have the weight 400, buttons, links and names 500, and labels, headings of fields, the sub-heading "Upcoming" on the page of a project, the sub-heading "Past" in the section "Without project" of the gathering list and the main action 600. Other headings SHALL have the weight 650. No text SHALL be heavier than 650, except in a mail: there the heading and the numbers of the day strip SHALL use Georgia, the serif font of the device, at the weight 700, because it has no weight between 400 and 700. A weight SHALL be stated as a number only in the one place that defines the named weights, and components SHALL refer to a weight by its name.

#### Scenario: Bold markup
- **WHEN** a text marks a word as strong
- **THEN** the word has the weight 600

#### Scenario: Heading of a mail
- **WHEN** someone reads the HTML part of an invitation mail
- **THEN** its heading and the numbers of its day strip are set in Georgia at the weight 700, and no other text of the mail is heavier than 600

#### Scenario: Weight of headings by name
- **WHEN** someone searches `client/src` for `font-[650]`
- **THEN** no file holds it, and the components that set the weight of a heading use the name the theme in `client/src/index.css` gives that weight

### Requirement: Plain lettering
No text SHALL be set in capitals or with widened letter spacing, and no text SHALL use a monospace typeface. A label SHALL stand above or beside content only when it names something the content does not say itself.

#### Scenario: Label of a filter group
- **WHEN** a page labels a group of chips
- **THEN** the label is written like a sentence, in the sans-serif typeface with normal letter spacing

#### Scenario: Shortcut in a command list
- **WHEN** someone reads `client/src/components/ui/command.tsx`
- **THEN** `CommandShortcut` has no class that widens the letter spacing, such as `tracking-widest`

### Requirement: Edges and corners
An edge SHALL be 1 px wide. A control SHALL have an edge in the colour for controls, and a separator or a card an edge in the separator colour. A button that opens and closes content, such as the trigger of a fold, SHALL have the edge of a control. A separator SHALL stay visible while the operating system forces its own colours. A control SHALL have a corner radius of 0.5rem, a card exactly 0.75rem, and a chip or a tag a fully rounded end. An entry of the places field SHALL have a corner radius of 0.4rem instead. The preview below the field "Projects" of the form of a gathering SHALL have an edge in the text colour and the corner radius of a control. Two edges SHALL be wider: a field with an error has 2 px, and a chosen option has 3 px while the operating system forces its own colours.

#### Scenario: Chosen option under forced colours
- **WHEN** the operating system forces its own colours and an option is chosen
- **THEN** the option has an edge of 3 px in the highlight colour of the system and the other options have 1 px

#### Scenario: Entry of the places field
- **WHEN** someone reads `client/src/routes/_organizer/gatherings/-components/PlacesField.tsx`
- **THEN** an entry of the field has the class `rounded-md`, which the theme resolves to 0.4rem

#### Scenario: Edge of the preview of the projects
- **WHEN** the form of a gathering shows the preview below the field "Projects" in the light and in the dark colour scheme
- **THEN** the preview has an edge of 1 px in the text colour of that scheme and no alert colour

#### Scenario: Trigger of a fold
- **WHEN** someone reads every `CollapsibleTrigger` in `client/src/routes/` and opens a page with one of them, such as the year of past gatherings in the gathering list, in the light and in the dark colour scheme and while the operating system forces its own colours
- **THEN** no button inside a `CollapsibleTrigger` has the variant `ghost`, and the trigger shows an edge of 1 px in the colour for controls, or in the colour of the system while it forces its own colours

#### Scenario: Separator of the preselection under forced colours
- **WHEN** the operating system forces its own colours and the choice of members to invite shows its preselection with projects and with sections
- **THEN** each separator between the groups of the preselection is visible as a line of 1 px

### Requirement: Widths inside a page
A block of running text on a page of the listing width SHALL keep to the reading width. A field for a short value, such as a search, SHALL be at most as wide as a named field width. A width SHALL be stated as a number only in the one place that defines the named widths. Pages and blocks SHALL refer to a width by its name.

#### Scenario: Description on a listing page
- **WHEN** an organizer reads the description of a gathering above its overview on a screen 1280 px wide
- **THEN** no line of the description is longer than the reading width

#### Scenario: Search field
- **WHEN** an organizer opens the list of members on a screen 1280 px wide
- **THEN** the search field is narrower than the list

#### Scenario: Widths of the line-up and the overview
- **WHEN** someone reads `client/src/routes/_organizer/projects/-components/ProjectLineUp.tsx` and `client/src/routes/_organizer/gatherings/$gatheringId/-components/OverviewSummary.tsx`
- **THEN** neither file states a width as a number in `rem`, and each width they use is a name defined in `client/src/index.css`

### Requirement: Withdraw instead of confirm
No dialog or second step SHALL ask "Are you sure?" before a deletion or a single removal, such as taking a member out of a line-up or off a gathering. The button of the action SHALL instead turn into a button that withdraws it for a period, and the action SHALL happen only when the period ends. The withdraw button SHALL name what it withdraws, such as "Withdraw deletion", in German "Löschen widerrufen", or "Withdraw removal", in German "Herausnehmen widerrufen". The button SHALL keep the neutral look of a button in both states. When its label wraps, the number of seconds left SHALL stay on the line of the last word of the label.

During the period a second button SHALL stand next to the withdraw button and stop the time. It SHALL read "Pause the time", in German "Zeit anhalten", while the time runs and "Let the time run", in German "Zeit weiterlaufen lassen", while it stands, and SHALL carry no `aria-pressed`. It SHALL appear when the period starts and disappear when the period ends or is withdrawn. Only a press SHALL stop or run on the time, never pointer, hover or focus. Stopping SHALL hold the number of seconds and the bar together, and running on SHALL continue both from the rest. While the time stands, nothing SHALL be deleted or removed, however long it stands, and the form SHALL stay disabled. A disabled checkbox of that form that is checked SHALL still look checked. Leaving the page while the time stands SHALL send nothing. The withdraw button SHALL withdraw the action whether the time runs or stands. After a press the focus SHALL stay on the pressed button.

While the time stands, the warning alert of the period SHALL say so in its first sentence, such as "Anna Bergmann is not deleted while the time stands still.", in German "Anna Bergmann wird nicht gelöscht, solange die Zeit steht.", and keep its other sentences. Once the time runs again, the alert SHALL show its text of a running period. A visually hidden region with `role="status"` SHALL speak "The time stands still. Nothing happens until you let it run.", in German "Die Zeit steht. Nichts geschieht, bis du sie weiterlaufen lässt.", once on each stop and "The time runs again.", in German "Die Zeit läuft weiter.", once on each run on. No region SHALL speak on every second. Both buttons SHALL be at least 2.75rem high and wrap a long label. They SHALL stand side by side in a wide container and below each other in a narrow one.

#### Scenario: No question
- **WHEN** an organizer presses a button that deletes something or takes a member out
- **THEN** no dialog and no question appear, and the same place offers to withdraw the action

#### Scenario: Neutral button
- **WHEN** a button of a deletion or a removal shows either of its states
- **THEN** it has the look of a button with the variant `outline` and no warning colour

#### Scenario: Second button during the period
- **WHEN** an organizer presses "Delete member", in German "Mitglied löschen"
- **THEN** a button with the accessible name "Pause the time", in German "Zeit anhalten", the variant `outline` and no `aria-pressed` stands next to "Withdraw deletion", in German "Löschen widerrufen", and it is gone once the deletion is withdrawn or the period ends

#### Scenario: Removal names its withdraw button
- **WHEN** an organizer presses "Remove from the line-up" or "Take off this gathering"
- **THEN** the button reads "Withdraw removal" and "Pause the time" stands next to it

#### Scenario: Time stands
- **WHEN** an organizer presses "Delete member", waits three seconds, presses "Pause the time" and then waits 60 seconds
- **THEN** no request to delete goes out, the button reads "Let the time run", in German "Zeit weiterlaufen lassen", the withdraw button still shows 7, the bar has `animation-play-state` paused and the warning alert starts with "Anna Bergmann is not deleted while the time stands still."

#### Scenario: Time runs on from the rest
- **WHEN** the organizer then presses "Let the time run"
- **THEN** the warning alert starts with "Anna Bergmann will be deleted shortly." again, no request to delete goes out within the next 6 seconds and the request to delete goes out 7 seconds after the press

#### Scenario: Withdraw while the time stands
- **WHEN** the time stands and the organizer presses "Withdraw deletion"
- **THEN** no request to delete goes out, the second button is gone and the status says "Anna Bergmann stays.", in German "Anna Bergmann bleibt."

#### Scenario: Leave the page while the time stands
- **WHEN** the time stands and the organizer leaves the form, then 60 seconds pass
- **THEN** no request to delete goes out and the member stays

#### Scenario: Focus after a press
- **WHEN** the organizer presses "Pause the time" and then "Let the time run" from the keyboard
- **THEN** after each press the focus is on that same button

#### Scenario: One announcement per press
- **WHEN** the organizer presses "Pause the time", then "Let the time run", and three seconds pass
- **THEN** the hidden status region held "The time stands still. Nothing happens until you let it run." after the first press, holds "The time runs again." after the second, and its text does not change while the seconds pass

#### Scenario: Narrow container
- **WHEN** the form is shown 320 px wide, or 390 px wide with text at 200 %, during the period
- **THEN** the two buttons stand below each other, no label is cut and the page scrolls only vertically

#### Scenario: Number with the last word
- **WHEN** an organizer presses "Delete member" on the form of a member 390 px wide with text at 200 % and the label "Withdraw deletion" wraps
- **THEN** the number of seconds left stands on the same line as the word "deletion", directly after it

#### Scenario: Checked box during the period
- **WHEN** an organizer presses "Delete member" on the form of an active member and then "Pause the time", in the light and in the dark colour scheme and while the operating system forces its own colours
- **THEN** the disabled checkbox "Active" shows its check mark and looks checked, as it did before the press
