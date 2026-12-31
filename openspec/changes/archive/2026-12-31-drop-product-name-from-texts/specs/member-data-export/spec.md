# Spec Delta

## MODIFIED Requirements

### Requirement: Texts next to the export
The section SHALL say "The stored data about { $name }, as a JSON file. Texts elsewhere that mention { $name } are not in it.", in German "Die gespeicherten Daten über { $name }, als JSON-Datei. Texte an anderer Stelle, die { $name } erwähnen, stehen nicht darin." It SHALL also show the notice about personal data that the overview shows next to "Download CSV". Both SHALL describe the link and show without hover or click.

#### Scenario: Texts
- **WHEN** an organizer opens the page of Anna Bergmann
- **THEN** the section reads "The stored data about Anna Bergmann, as a JSON file. Texts elsewhere that mention Anna Bergmann are not in it." and "The file holds personal data. It is not deleted automatically, so delete it once you no longer need it.", and the accessible description of the link holds both

#### Scenario: Narrow screen
- **WHEN** an organizer opens the page of a member with a long name in German at 390 px with the text enlarged to 200 %
- **THEN** the section shows its whole text and the whole label of the link, the link is at least 44 px high and the page scrolls only vertically
