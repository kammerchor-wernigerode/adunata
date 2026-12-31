# Spec Delta

## MODIFIED Requirements

### Requirement: Asked members in the step "Check" of the selection for a project
When asked members are ticked, the step SHALL add "{count} of them are asked already and receive a new link. An old link stops working then.", in German "{count} davon sind schon angefragt und bekommen einen neuen Link. Ein alter Link funktioniert dann nicht mehr.", and for one "One of them is asked already and receives a new link. An old link stops working then.", in German "Eines davon ist schon angefragt und bekommt einen neuen Link. Ein alter Link funktioniert dann nicht mehr."

#### Scenario: Asked members among the chosen
- **WHEN** an organizer ticks three members, two of them asked, and presses "Continue"
- **THEN** the step contains "2 of them are asked already and receive a new link. An old link stops working then."

#### Scenario: Asked member with a revoked link
- **WHEN** an organizer ticks one asked member whose link was revoked and presses "Continue"
- **THEN** the step contains "One of them is asked already and receives a new link. An old link stops working then."
