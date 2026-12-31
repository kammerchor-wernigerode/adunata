# Spec Delta

## MODIFIED Requirements

### Requirement: Steps of each page
Each page below the first level SHALL show the steps that the scenarios of this requirement name, separated here by "›". Names in braces are titles and names from the data. No step SHALL lead to a page that does not exist, so there SHALL be no step for a list of projects. A gathering SHALL never show a project among its steps.

#### Scenario: Pages of gatherings
- **WHEN** an organizer opens the pages of gatherings below the first level at 1280 px
- **THEN** `/gatherings/new` shows "Gatherings › Create gathering"
- **AND** `/gatherings/<id>` shows "Gatherings › {gathering}"
- **AND** `/gatherings/<id>/edit` shows "Gatherings › {gathering} › Edit"
- **AND** `/gatherings/<id>/invite` shows "Gatherings › {gathering} › Invite members"
- **AND** `/gatherings/<id>/line-up` shows "Gatherings › {gathering} › Line-up", in German "Treffen › {gathering} › Mitwirkende"
- **AND** `/gatherings/<id>/invitations/<invitationId>` shows "Gatherings › {gathering} › Invitation of {first and last name}"

#### Scenario: Pages of projects
- **WHEN** an organizer opens the pages of projects at 1280 px
- **THEN** `/projects/new` shows "Gatherings › Create project"
- **AND** `/projects/<id>` shows "Gatherings › {project}"
- **AND** `/projects/<id>/edit` shows "Gatherings › {project} › Edit"
- **AND** `/projects/<id>/invite` shows "Gatherings › {project} › Invite members"
- **AND** `/projects/<id>/shortlist` shows "Gatherings › {project} › Shortlist members"
- **AND** `/projects/<id>/line-up` shows "Gatherings › {project} › Line-up"
- **AND** `/projects/<id>/members/<memberId>` shows "Gatherings › {project} › {first and last name}"

#### Scenario: Pages of members
- **WHEN** an organizer opens the pages of members below the first level at 1280 px
- **THEN** `/members/new` shows "Members › Add member"
- **AND** `/members/<memberId>` shows "Members › {first and last name}"

#### Scenario: Pages of settings
- **WHEN** an organizer opens the pages of settings below the first level at 1280 px
- **THEN** `/settings/ensemble` shows "Settings › Ensemble"
- **AND** `/settings/contact` shows "Settings › Contact"
- **AND** `/settings/legal` shows "Settings › Legal"
- **AND** `/settings/localization` shows "Settings › Language and time"
- **AND** `/settings/retention` shows "Settings › Retention periods"
- **AND** `/settings/sections` shows "Settings › Sections"
- **AND** `/settings/sections/new` shows "Settings › Sections › Add section"
- **AND** `/settings/sections/<sectionId>` shows "Settings › Sections › {section}"

#### Scenario: Gathering in a project
- **WHEN** an organizer opens a gathering of the project "Passion 2028" from the page of that project
- **THEN** the breadcrumbs show "Gatherings › {gathering}" and the line "Part of Passion 2028" stays below the day strip

### Requirement: Order of the focus in two groups
The focus SHALL run through the whole left group first and then through the right one. The form of a gathering SHALL be the only exception, as "Order of the focus in the form of a gathering" of `gatherings` describes.

#### Scenario: Tab through the page of an invitation
- **WHEN** an organizer presses Tab repeatedly from the main heading of the page of one invitation at 1280 px
- **THEN** the focus passes every control of the response before the buttons of "Personal link"

#### Scenario: Tab through the page of a project
- **WHEN** an organizer presses Tab repeatedly from the main heading of the page of a project at 1920 px
- **THEN** the focus passes every control of the section "Gatherings" before the first one of the section "Shortlisted"
