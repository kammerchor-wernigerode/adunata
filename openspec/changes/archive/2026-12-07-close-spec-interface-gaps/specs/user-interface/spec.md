## MODIFIED Requirements

### Requirement: Primary colour
The primary colour SHALL be the only colour of controls. It SHALL mark the main action, a chosen option, the current entry of the navigation, presence, the sign of an accepted invitation and the bar that runs down while a deletion can be withdrawn. The selected surface SHALL derive from the primary colour.

#### Scenario: Main action
- **WHEN** a page offers a main action
- **THEN** exactly one button of the view is filled with the primary colour and every other button has the surface colour and an edge

#### Scenario: Brand colour of an instance
- **WHEN** the value of the primary role changes
- **THEN** the main action, chosen options, the current entry of the navigation, presence bars, the sign of an accepted invitation and the bar of a deletion that can be withdrawn follow it, and no other value needs a change

### Requirement: Edges and corners
An edge SHALL be 1 px wide. A control SHALL have an edge in the colour for controls, and a separator or a card an edge in the separator colour. A control SHALL have a corner radius of 0.5rem, a card exactly 0.75rem, and a chip or a tag a fully rounded end. An entry of the places field SHALL have a corner radius of 0.4rem instead. Two edges SHALL be wider: a field with an error has 2 px, and a chosen option has 3 px while the operating system forces its own colours.

#### Scenario: Chosen option under forced colours
- **WHEN** the operating system forces its own colours and an option is chosen
- **THEN** the option has an edge of 3 px in the highlight colour of the system and the other options have 1 px

#### Scenario: Entry of the places field
- **WHEN** someone reads `client/src/routes/_organizer/gatherings/-components/PlacesField.tsx`
- **THEN** an entry of the field has the class `rounded-md`, which the theme resolves to 0.4rem

### Requirement: Links
A link on a page SHALL have the text colour, the weight 500 and an underline. A link on a page SHALL never be told apart by colour alone. A link in a mail SHALL follow "Colour scheme of the HTML part" of `mail-delivery` instead and keep the weight of body text.

#### Scenario: Name in a list
- **WHEN** a list shows the name of a member as a link
- **THEN** the name has the text colour and an underline

#### Scenario: Link in a mail
- **WHEN** someone reads the style element of a framed mail
- **THEN** no rule sets a weight for a link other than the button
