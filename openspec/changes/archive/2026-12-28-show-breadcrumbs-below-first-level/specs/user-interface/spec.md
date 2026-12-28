## MODIFIED Requirements

### Requirement: Steady frame between pages
The left edge of the content and the top of the main heading SHALL stand at the same place on every page of the organizer area whose breadcrumbs fit on one line. Above the main heading every page of the organizer area SHALL reserve a row of at least 2.75rem for the breadcrumbs, which SHALL stay empty on a page without them. In the wide form the row SHALL start 1rem below the edge of the window, at the height of the name of the ensemble in the sidebar. In the narrow form it SHALL stand directly below the header. The overview of a gathering SHALL keep its place line where other pages have their main heading, with its main heading right below that line. While the next page loads, the frame SHALL stay.

#### Scenario: Change between pages
- **WHEN** an organizer opens the list of members, the form of a member, the page "Settings", the form of a table of settings, the form of a section and the form of a gathering one after another, at 1280 px and at 390 px
- **THEN** the left edge and the top of the main heading are the same on all six pages within 1 px, and so is the left edge of the name of the ensemble

#### Scenario: Row on the first level
- **WHEN** an organizer opens the list of members at 1280 px and at 390 px
- **THEN** the row above the main heading is empty and 44 px high
- **AND** it starts 16 px below the edge of the window at 1280 px and at the lower edge of the header at 390 px, each within 1 px, and the main heading starts at its lower edge

#### Scenario: Overview of a gathering
- **WHEN** an organizer opens the overview of a gathering at 1280 px and at 390 px
- **THEN** the place line has the left edge and the top that the main heading has on the list of members, within 1 px, and the main heading follows below it at the same left edge

#### Scenario: Next page loads
- **WHEN** an organizer chooses "Members" on the gathering list and the request for the members has not answered yet
- **THEN** sidebar, main area and footer of the frame stay the same elements

### Requirement: Landmarks and order of the focus
A page of the organizer area SHALL have one banner, one main area and, with a legal link, one footer. In the wide form the banner SHALL be the whole sidebar with the navigation "Main navigation", in German "Hauptnavigation", in it. In the narrow form that navigation SHALL be in the dialog. The destinations SHALL be links in a list. Breadcrumbs SHALL be a navigation of their own with the name "Parent pages", in German "Übergeordnete Seiten", that holds an ordered list and stands before the main area. A page without breadcrumbs SHALL have no such navigation. Tab SHALL reach the destinations, the account menu, the breadcrumbs and then the content in the wide form, and "Menu", in German "Menü", the breadcrumbs and then the content in the narrow form.

#### Scenario: Wide form
- **WHEN** an organizer presses Tab repeatedly from the start of the list of members at 1280 px
- **THEN** the focus goes to "Gatherings", "Members", "Settings", the trigger of the account menu and then to the first control of the main area

#### Scenario: Narrow form
- **WHEN** an organizer presses Tab repeatedly from the start of the list of members at 390 px
- **THEN** the focus goes to "Menu" and then to the first control of the main area

#### Scenario: Page with breadcrumbs
- **WHEN** an organizer presses Tab repeatedly from the start of the form of the gathering "Rehearsal weekend" at 1280 px and at 390 px
- **THEN** after the trigger of the account menu the focus goes to "Gatherings" and "Rehearsal weekend" of the breadcrumbs at 1280 px, and after "Menu" it goes to "Rehearsal weekend" at 390 px, and then to the first control of the main area

#### Scenario: Automatic check
- **WHEN** axe checks the list of members and the form of a gathering, each at 1280 px, at 390 px and at 390 px with the dialog open
- **THEN** it reports no violation

## ADDED Requirements

### Requirement: Breadcrumbs
A page of the second or third level of the organizer area SHALL show breadcrumbs above its main heading. They SHALL start with the destination of the navigation and SHALL follow the fixed order of the pages, never the path a person clicked. Every step before the last SHALL be a link to the page it names. The last step SHALL be the page itself, as text and no link. A page of the first level, an unknown address and a page outside the organizer area SHALL show none.

#### Scenario: Third level
- **WHEN** an organizer opens the form of the gathering "Rehearsal weekend" at 1280 px
- **THEN** the breadcrumbs read "Gatherings", "Rehearsal weekend" and "Edit", in German "Treffen", "Rehearsal weekend" and "Bearbeiten"
- **AND** "Gatherings" leads to `/gatherings`, "Rehearsal weekend" to the overview of that gathering, and "Edit" is no link

#### Scenario: Page without breadcrumbs
- **WHEN** a signed-in organizer opens `/gatherings`, `/members`, `/settings`, `/no/such/page`, `/gatherings/5/no-such-page`, `/members/100/no-such-page` or a personal link
- **THEN** the page shows no breadcrumbs

#### Scenario: Name changes
- **WHEN** an organizer changes the title of a gathering on its form, saves and lands on its overview
- **THEN** the last step of the breadcrumbs shows the new title without a reload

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

### Requirement: Steps stay with the page
A step of a flow inside a page and the page a person came from SHALL not change the breadcrumbs. Links of a page, such as "Cancel", in German "Abbrechen", and the link to the gathering on the page of one invitation, SHALL keep their targets.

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

### Requirement: Breadcrumbs on a narrow page
On a page narrower than 34rem the breadcrumbs SHALL show only the last link, which leads to the level above, with an arrow to the left before it. That link SHALL be at least 2.75rem high. From 34rem on they SHALL show all steps without the arrow. The width of the room beside the sidebar SHALL decide, measured with the text size of the page.

#### Scenario: Phone
- **WHEN** an organizer opens the form of the gathering "Rehearsal weekend" at 390 px
- **THEN** the breadcrumbs show an arrow to the left and the link "Rehearsal weekend", at least 44 px high, and neither "Gatherings" nor "Edit" is visible or read by a screen reader

#### Scenario: Width of the change
- **WHEN** an organizer opens that form at 544 px and at 543 px, in a browser whose scroll bar takes no room
- **THEN** the breadcrumbs show all three steps at 544 px and only the link "Rehearsal weekend" at 543 px

### Requirement: Look of the breadcrumbs
The breadcrumbs SHALL have a size of 0.875rem and the sans-serif typeface. Their links SHALL follow "Links". The step of the page itself SHALL have the muted text colour. A small chevron SHALL separate two steps. A screen reader SHALL read neither chevron nor arrow, and the last step SHALL carry no `aria-current`. A long name SHALL wrap, also inside a word, and SHALL never be cut.

#### Scenario: Both colour schemes
- **WHEN** an organizer opens the form of a gathering at 1280 px in the light and in the dark colour scheme
- **THEN** the links have the text colour, the weight 500 and an underline, "Edit" has the muted text colour without an underline, and all steps are 14 px

#### Scenario: Screen reader
- **WHEN** a screen reader reads the breadcrumbs of the form of a gathering at 1280 px
- **THEN** it reads a list with the three steps and no sign between them

#### Scenario: Long title
- **WHEN** a gathering has a title of 100 characters without spaces and an organizer opens its form at 1280 px, at 390 px and at 390 px with the text at 200 %
- **THEN** the breadcrumbs show the whole title, the main heading starts below them and the page scrolls only vertically

### Requirement: Breadcrumbs while a page loads or fails
From the moment an organizer leaves for another page until that page shows, and while a page shows the notice of "Page that does not load", the breadcrumbs SHALL show only the pages above the opened one whose names are known, all as links. Nothing SHALL stand for a missing name. A narrow page SHALL show the last of these links. Once the page shows, the breadcrumbs SHALL be complete in the same row. A page that loads its data again without a navigation SHALL keep all its steps.

#### Scenario: Name still unknown
- **WHEN** an organizer opens the form of a gathering from the list of members at 1280 px and the request for that gathering has not answered yet
- **THEN** the breadcrumbs show only the link "Gatherings"
- **AND** once the page shows, they read "Gatherings › {gathering} › Edit" and the row keeps its place and its height

#### Scenario: Name known already
- **WHEN** an organizer opens the page of a member in a project from the page of that project and the request for the member has not answered yet
- **THEN** the breadcrumbs show the links "Gatherings" and "{project}" and nothing after them, and only "{project}" at 390 px

#### Scenario: Gathering does not load
- **WHEN** an organizer opens the form of a gathering and the server answers the request for it with status 500
- **THEN** the page shows "The page is not loading right now" with the link "Gatherings" above it as the only step, at 1280 px and at 390 px

#### Scenario: Part of the data does not load
- **WHEN** an organizer opens the page of one invitation, the gathering loads and the server answers the request for the overview with status 500
- **THEN** the breadcrumbs show the links "Gatherings" and "{gathering}" and nothing after them
- **AND** after a successful "Try again" they end with "Invitation of {first and last name}"

#### Scenario: Shown page fails later
- **WHEN** the form of a gathering shows, its data loads again and the server answers with status 500
- **THEN** the page shows "The page is not loading right now", and every step of the breadcrumbs is a link

#### Scenario: Session does not load
- **WHEN** a signed-in organizer opens the form of a member from the gathering list and the request that checks the session again fails
- **THEN** the error page in the frame of the organizer area shows the link "Members" as the only step
