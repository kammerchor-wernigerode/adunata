# Spec Delta

## MODIFIED Requirements

### Requirement: Invitation mail
The invitation mail SHALL name the gathering, its places joined as "Joined places" of `gatherings` describes, and its span and SHALL contain the member's personal link. For a gathering without a place it SHALL show the text of "Place that follows" of `gatherings` in place of the joined places. It SHALL be written in the member's language. It SHALL link the privacy notice and the imprint when the operator configured them, inside the surface after the content.

#### Scenario: Mail content
- **WHEN** Adunata sends an invitation to a member whose language is German
- **THEN** the mail is in German and contains the title, the joined places, span and personal link of the gathering

#### Scenario: Two places in the head
- **WHEN** Adunata invites a member whose language is German to a gathering at "Köln" and "Düsseldorf" in March 2027
- **THEN** both parts open with the place line "Köln and Düsseldorf, March 2027", in German "Köln und Düsseldorf, März 2027"

#### Scenario: No place yet
- **WHEN** Adunata invites or reminds a member about a gathering without a place in March 2027
- **THEN** both parts of the mail open with the place line "Place to follow, March 2027", in German "Ort folgt, März 2027", as "Place that follows" of `gatherings` says
