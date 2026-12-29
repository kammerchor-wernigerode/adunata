# Spec Delta

## MODIFIED Requirements

### Requirement: List of projects fails while the form of a gathering is left
When the organizer left the form before a usable list of projects came, the form SHALL show no alert below the buttons, neither while it is left nor after the organizer comes back, and SHALL not load the list again until the organizer comes back to the form. The notice in place of the field "Projects" stays. This failed list is the one answer that "Return to a form left during a wait" does not show on return. "Form of a gathering left during a wait" says when the form counts as left and that it sends nothing then.

#### Scenario: List of projects fails while the form is left
- **WHEN** an organizer opens `/gatherings/new?project=7`, the first `GET /api/projects` fails, the organizer enters the title "Probe", presses "Save" while the next `GET /api/projects` has not answered yet, chooses "Gatherings" in the header while the list of gatherings has not answered yet, `GET /api/projects` then fails and the organizer goes back before the list of gatherings opened
- **THEN** no `POST /api/gatherings` went out, no further `GET /api/projects` went out before the organizer went back, and both while the form is left after `GET /api/projects` failed and after the organizer went back the form shows no "Adunata did not answer. Try again in a moment." below the buttons and "Probe" is still the title
