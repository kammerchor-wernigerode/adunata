# Spec Delta

## MODIFIED Requirements

### Requirement: Focus after a retry that fails again
When the retry fails again, "Try again", in German "Erneut versuchen", SHALL have the focus, as "Focus after a failed request" describes. When that "Try again" has left the page, the one of the first alert that this retry made appear SHALL have it, and never the one of a part that had failed before or that this retry did not load. An alert that first appears after the retry is over SHALL not take the focus because of that retry. The alert for the whole page "Settings" is an exception to both limits, as the requirement "Focus when the sections fail beside a retry of the settings" of the capability `instance-settings` says.

#### Scenario: Retry fails again
- **WHEN** the list of members fails to load, an organizer presses "Try again" and the load fails again
- **THEN** the alert stands, "Try again" is enabled and has the focus, and the main heading does not have it

#### Scenario: Only the asked members fail again
- **WHEN** the line-up and the asked members of a project fail to load, an organizer presses "Try again" in the section "Line-up" and only the asked members fail again
- **THEN** "Try again" in the section "Asked", in German "Angefragt", has the focus

#### Scenario: Gatherings fail again beside the asked members
- **WHEN** the gatherings, the line-up and the asked members of a project fail to load, an organizer presses "Try again" in the section "Gatherings", in German "Treffen", and then in the section "Line-up", in German "Mitwirkende", the line-up loads, the gatherings fail again and then the asked members fail again
- **THEN** "Try again" in the section "Asked" has the focus and the one in the section "Gatherings" does not

#### Scenario: Gatherings fail for the first time during the retry
- **WHEN** the line-up and the asked members of a project fail to load while its gatherings still load, an organizer presses "Try again" in the section "Line-up", the gatherings fail, the line-up loads and then the asked members fail again
- **THEN** "Try again" in the section "Asked" has the focus and the one in the section "Gatherings" does not

#### Scenario: Another part fails long after the retry
- **WHEN** an organizer presses "Try again" in the section "Line-up", moves the focus to the main heading, only the asked members fail again and load later, the focus returns to the body of the page and then the gatherings fail to load
- **THEN** the focus stays on the body of the page and "Try again" in the section "Gatherings" does not have it
