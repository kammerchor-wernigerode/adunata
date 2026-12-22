# Spec Delta

## ADDED Requirements

### Requirement: Icon of the client
Every page SHALL name an icon for the browser tab and one for the home screen of a phone. The icon SHALL show a white, small "a" of the serif typeface on the primary colour of the light colour scheme, in both colour schemes. The server SHALL serve both without a sign-in.

#### Scenario: Browser tab
- **WHEN** a person without a session opens the sign-in page
- **THEN** the browser tab shows the icon

#### Scenario: Home screen of a phone
- **WHEN** a person adds a page of Adunata to the home screen of a phone
- **THEN** the home screen shows the icon and no picture of the page

## MODIFIED Requirements

### Requirement: Header
The header SHALL stand on the page colour and show, in the serif typeface, the name of the ensemble when the operator set one and otherwise the name of the product, "Adunata". It SHALL set the name of the product in small letters through its style, so that the text stays "Adunata". The name of an ensemble SHALL keep its letters as the operator wrote them. While the client does not yet know whether a name is set, the header SHALL show neither name. When the request for the name fails, the header SHALL show the name of the product from the first failure on. A long name SHALL wrap and SHALL not push the language select of a page without navigation off the row or out of the screen.

#### Scenario: Name of the ensemble set
- **WHEN** the operator set the name `Vocal Ensemble Lindenhall` and anyone opens any page
- **THEN** the header shows "Vocal Ensemble Lindenhall" with its capitals and no "Adunata"

#### Scenario: No name set
- **WHEN** the operator set no name and anyone opens any page
- **THEN** the header shows "Adunata", set in small letters

#### Scenario: Ensemble with the name of the product
- **WHEN** the operator set the name `Adunata` and anyone opens any page
- **THEN** the header shows "Adunata" with its capital

#### Scenario: Long name without navigation
- **WHEN** the operator set the name `Project Ensemble for Early Music Elbaue` and a person without a session opens the sign-in page at 320 px
- **THEN** the name wraps, the language select stays in the header and the page scrolls only vertically
