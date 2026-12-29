# Spec Delta

## MODIFIED Requirements

### Requirement: Edit gatherings
An organizer SHALL be able to change every field of a gathering that has not ended. Existing responses SHALL keep their values when the span changes. A save that changes the days, the times or the places of a gathering SHALL ask the organizer about a mail to the members first, as the capability `gathering-changes` describes.

#### Scenario: Shorten a gathering
- **WHEN** an organizer moves the first day of a gathering one day later
- **THEN** Adunata keeps existing responses and marks each response whose period lies partly or wholly outside the new span

#### Scenario: New day for a gathering with a member to tell
- **WHEN** an organizer moves the first day of a gathering at which a notified member accepted and the save holds no decision about the mail
- **THEN** Adunata stores nothing and answers with status 409, as "Question before the save" of `gathering-changes` describes
