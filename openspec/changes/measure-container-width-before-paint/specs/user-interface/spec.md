## ADDED Requirements

### Requirement: Layout of a container settles on the first paint
A layout that follows the width of its container SHALL paint the form of its real width on the first paint and SHALL not switch to another form afterwards unless the container or the text size changes. A wide container SHALL never show its narrow form, not even for one frame. A container that has no width, such as a hidden one, SHALL show its narrow form, except that a day strip of up to 7 days shows one cell per day.

#### Scenario: Wide member list
- **WHEN** an organizer opens the member list in a container 1280 px wide at a root font size of 16 px
- **THEN** the chips of the group "Sections", in German "Register", stand open on the first paint and the page never shows the disclosure "More filters", in German "Weitere Filter"

#### Scenario: Wide overview of a gathering
- **WHEN** an organizer opens the overview of a gathering in a container 1280 px wide at a root font size of 16 px
- **THEN** the groups of sections, beds and cars stand open and the block "Staffing" stands in three columns on the first paint, and the page never shows the disclosure "More filters", in German "Weitere Filter"

#### Scenario: Wide line-up of a project
- **WHEN** an organizer opens the page of a project whose line-up has 24 or more members in a container 1280 px wide at a root font size of 16 px
- **THEN** the groups of the line-up stand side by side without a fold on the first paint

#### Scenario: Narrow container
- **WHEN** an organizer opens the member list, the overview of a gathering or the page of a project with a line-up of 24 or more members in a container 390 px wide at a root font size of 16 px
- **THEN** the page shows the narrow form on the first paint, with the disclosure "More filters", in German "Weitere Filter", closed and the groups of the line-up folded

#### Scenario: Measured before the observer reports
- **WHEN** a component that follows the width of its container is rendered into an element 1280 px wide at a root font size of 16 px, and no observer of a resize has reported yet
- **THEN** the DOM shows the wide form as soon as the render returns

#### Scenario: Day strip and day labels without width
- **WHEN** a day strip of a gathering of 3 days and day labels of a gathering of 14 days sit in a container that has no width, such as a hidden one
- **THEN** the strip shows one cell per day and the labels name only the first and the last day

### Requirement: Layout of a container follows the text size
A layout that follows the width of its container SHALL take its form again when the root font size changes, also when the width of the container in pixels stays the same.

#### Scenario: Larger text in the same container
- **WHEN** the member list stands in a container 1280 px wide at a root font size of 16 px and the root font size changes to 32 px while the container keeps its width in pixels and reports no resize
- **THEN** the group "Sections", in German "Register", moves into the closed disclosure "More filters", in German "Weitere Filter", because the container now measures 40rem

#### Scenario: Smaller text again
- **WHEN** the root font size of that page changes back from 32 px to 16 px without a resize of the container
- **THEN** the chips of the group "Sections", in German "Register", stand open again without the disclosure
