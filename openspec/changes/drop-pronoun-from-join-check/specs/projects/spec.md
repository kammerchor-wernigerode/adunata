# Spec Delta

## MODIFIED Requirements

### Requirement: Opening and closing sentence of the step
The opening sentence SHALL read "{title} joins {name}. For its 27 invited members this then holds:", in German "{title} kommt ins Projekt {name}. Für die 27 Eingeladenen gilt dann:", and for one invited member "{title} joins {name}. For its one invited member this then holds:", in German "{title} kommt ins Projekt {name}. Für das eine eingeladene Mitglied gilt dann:".

#### Scenario: One invited member
- **WHEN** the gathering "Adventssingen" has one invited member who declined and an organizer opens the step for Weihnachtsoratorium
- **THEN** the step reads "Adventssingen joins Weihnachtsoratorium. For its one invited member this then holds:" and ends with "This cannot be taken back. If you take the gathering out later, the one member does not come back."

#### Scenario: Title of any grammatical gender
- **WHEN** the gathering "Generalprobe" has 27 invited members and an organizer opens the step for the project Passion
- **THEN** the step reads "Generalprobe joins Passion. For its 27 invited members this then holds:", in German "Generalprobe kommt ins Projekt Passion. Für die 27 Eingeladenen gilt dann:"
