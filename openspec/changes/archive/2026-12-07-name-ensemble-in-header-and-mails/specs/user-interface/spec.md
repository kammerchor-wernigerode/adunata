## MODIFIED Requirements

### Requirement: Header
The header SHALL stand on the page colour and show, in the serif typeface, the name of the ensemble when the operator set one and otherwise the name of the product, "Adunata". While the client does not yet know whether a name is set, the header SHALL show neither name. A long name SHALL wrap and SHALL not push the language select of a page without navigation off the row or out of the screen. The navigation of organizers SHALL show the entries "Gatherings", "Members" and "Settings", in German "Treffen", "Mitglieder" and "Einstellungen", in this order. The current entry of the navigation SHALL have the weight 600 and an underline of 2 px in the primary colour. The entries SHALL wrap to a further line before they leave the screen.

#### Scenario: Current entry
- **WHEN** an organizer is on the list of members
- **THEN** the entry for members is heavier than the others and underlined in the primary colour

#### Scenario: Settings entry
- **WHEN** an organizer is on the list of sections, on the form of a new section or on the form of an existing section
- **THEN** the entry "Settings", in German "Einstellungen", follows the entry for members and is the current entry

#### Scenario: Name of the ensemble set
- **WHEN** the operator set the name `Vocal Ensemble Lindenhall` and anyone opens any page
- **THEN** the header shows "Vocal Ensemble Lindenhall" and no "Adunata"

#### Scenario: No name set
- **WHEN** the operator set no name and anyone opens any page
- **THEN** the header shows "Adunata" as today

#### Scenario: Long name without navigation
- **WHEN** the operator set the name `Project Ensemble for Early Music Elbaue` and a person without a session opens the sign-in page at 320 px
- **THEN** the name wraps, the language select stays in the header and the page scrolls only vertically

## ADDED Requirements

### Requirement: Title of the browser tab
Every page SHALL name the browser tab with its title, " · " and the name the header shows. While the client does not yet know whether a name of the ensemble is set, the tab SHALL show the title of the page alone.

#### Scenario: Tab with the name of the ensemble
- **WHEN** the operator set the name `Vocal Ensemble Lindenhall` and an organizer opens the list of members
- **THEN** the browser tab reads "Members · Vocal Ensemble Lindenhall", in German "Mitglieder · Vocal Ensemble Lindenhall"

#### Scenario: Tab without a name
- **WHEN** the operator set no name and an organizer opens the list of members
- **THEN** the browser tab reads "Members · Adunata", in German "Mitglieder · Adunata"
