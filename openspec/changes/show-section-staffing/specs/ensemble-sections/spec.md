## MODIFIED Requirements

### Requirement: List without sections
Without a section the list SHALL show, below the main heading, a section with the heading "No sections yet", in German "Noch keine Register", the text "Add a section for each voice or instrument, such as soprano or violin.", in German "Lege für jede Stimme oder jedes Instrument ein Register an, etwa Sopran oder Violine.", the sentence "The overview of a gathering then shows how each section is staffed.", in German "Die Übersicht eines Treffens zeigt dann, wie jedes Register besetzt ist.", and the action "Add section", in German "Register hinzufügen". The page action in the header of the page SHALL be hidden then.

#### Scenario: First visit
- **WHEN** an organizer opens the list and no section exists
- **THEN** the page shows "No sections yet", in German "Noch keine Register", with its text, the sentence "The overview of a gathering then shows how each section is staffed.", in German "Die Übersicht eines Treffens zeigt dann, wie jedes Register besetzt ist.", and one link "Add section", in German "Register hinzufügen", and no page action
