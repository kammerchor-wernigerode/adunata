## ADDED Requirements

### Requirement: Invitation buttons of the overview at enlarged text
The trigger "Mitglieder zum Einladen auswählen" and the link "CSV herunterladen" of the overview SHALL wrap their label within the page when the text is enlarged, keep the size of the text and stay at least 44 px high.

#### Scenario: German at 390 px and 200 %
- **WHEN** an organizer with the client in German opens the overview of a gathering at 390 px with the text enlarged to 200 % while at least one active member is not invited
- **THEN** the trigger "Mitglieder zum Einladen auswählen" and the link "CSV herunterladen" show their whole label inside the page, each is at least 44 px high and the page scrolls only vertically
