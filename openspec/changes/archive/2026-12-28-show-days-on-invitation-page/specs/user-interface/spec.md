# Spec Delta

## MODIFIED Requirements

### Requirement: Steps stay with the page
A step of a flow inside a page and the page a person came from SHALL not change the breadcrumbs. Links of a page, such as "Cancel", in German "Abbrechen", SHALL keep their targets.

#### Scenario: Check of an invitation
- **WHEN** an organizer continues from the choice of members to the step "Check" on `/gatherings/<id>/invite` and on `/projects/<id>/invite`
- **THEN** the breadcrumbs are the same as in the step before

#### Scenario: Check of a changed gathering
- **WHEN** an organizer saves a gathering and the page shows the step "Check the change"
- **THEN** the breadcrumbs still show "Gatherings › {gathering} › Edit"

#### Scenario: Page opened from elsewhere
- **WHEN** an organizer opens "Create gathering" from the page of a project, and the line-up of a project from the overview of a gathering
- **THEN** the breadcrumbs show "Gatherings › Create gathering" and "Gatherings › {project} › Line-up"
- **AND** "Cancel" still leads to the project and to the gathering

### Requirement: Order of the focus in two groups
The focus SHALL run through the whole left group first and then through the right one. The form of a gathering SHALL be the only exception, as "Order of the focus in the form of a gathering" of `gatherings` describes.

#### Scenario: Tab through the page of an invitation
- **WHEN** an organizer presses Tab repeatedly from the main heading of the page of one invitation at 1280 px
- **THEN** the focus passes every control of the response before the buttons of "Personal link"

#### Scenario: Tab through the page of a project
- **WHEN** an organizer presses Tab repeatedly from the main heading of the page of a project at 1920 px
- **THEN** the focus passes every control of the section "Gatherings" before the first one of the section "Line-up"
