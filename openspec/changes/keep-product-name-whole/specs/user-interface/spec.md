# Spec Delta

## ADDED Requirements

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
