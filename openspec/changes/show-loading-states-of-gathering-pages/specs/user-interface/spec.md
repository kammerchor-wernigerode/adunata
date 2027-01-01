# Spec Delta

## ADDED Requirements

### Requirement: List whose title needs no data
On a page with a skeleton of its own, a list whose title needs no data SHALL be secondary, although it is the main content. The title and the actions in the head SHALL stand and work while the list loads and after it failed. A failure SHALL stand in place of the list. A list without a heading of its own SHALL take its name for a screen reader from the title of the page, and that title SHALL have the focus after a "Try again", in German "Erneut versuchen", that works.

#### Scenario: List is missing
- **WHEN** an organizer opens the list of gatherings and the list has no answer after 1 second
- **THEN** the main heading "Gatherings", in German "Treffen", and the actions of the head stand and work, and a skeleton stands in place of the list

#### Scenario: List fails
- **WHEN** the server answers the request for the list of gatherings with status 500
- **THEN** the title and the actions stay, the notice with "Try again" stands in place of the list, and the region with `role="alert"` reads "Gatherings: The server did not answer. Try again in a moment.", in German "Treffen: Der Server hat nicht geantwortet. Versuch es in einem Moment noch einmal."

#### Scenario: Retry of the list works
- **WHEN** the organizer presses "Try again" in that notice and the list loads
- **THEN** the list shows and the main heading "Gatherings" has the focus

### Requirement: Form that appears in one piece
On a page with a skeleton of its own, a form SHALL appear once every part of it has answered or failed since the press. Until then its skeleton SHALL stand and no field SHALL be usable, also while the client holds older data of a part. Data that only give a field its suggestions are no part of the form. A failed part that is critical SHALL lead to "Page that does not load" instead of the form. Once the form has appeared, its skeleton SHALL not come back.

#### Scenario: One part is missing
- **WHEN** an organizer opens the form of a new gathering and the list of projects has no answer after 1 second
- **THEN** the skeleton of the form stands and the page holds no field
- **AND** once the list answers, the whole form shows

#### Scenario: Older data of a part
- **WHEN** the client holds an older list of projects, an organizer opens the form of a new gathering and the list has no new answer after 1 second
- **THEN** the skeleton of the form stands until the new answer is there

#### Scenario: Part loads again
- **WHEN** the form of a new gathering shows with text in "Title", in German "Titel", and the list of projects loads again without an answer
- **THEN** the form stays with its text and no skeleton shows

### Requirement: Failure of a part of a form
When secondary data of a form fail on the first load, the notice with "Try again", in German "Erneut versuchen", SHALL stand at the field that needs them, and the rest of the form SHALL stay usable. "Try again" SHALL load only these data and SHALL keep every input. The time zone of the instance in the form of a gathering is the exception, which "Time zone as a part of the form of a gathering" of `gatherings` describes.

#### Scenario: Field without its data
- **WHEN** an organizer opens the form of a new member, the list of sections fails, the organizer enters a first name and presses "Try again" at the field "Section", in German "Register", and the list loads
- **THEN** the field shows its choices and the first name is still there

### Requirement: Title that needs no data
On a page with a skeleton of its own, a title that needs no data SHALL stand as real text above the skeleton, also for a screen reader, and SHALL name the browser tab as on the loaded page. It SHALL stay the same heading when the data arrive, so it keeps the focus. When "Page that does not load" replaces the page while the title has the focus, the heading of that page SHALL take it.

#### Scenario: Title above the skeleton
- **WHEN** an organizer opens the form of a new gathering and its skeleton stands
- **THEN** the accessibility tree holds the main heading "Create gathering", in German "Treffen anlegen", with the focus, the browser tab reads "Create gathering · " and the name in the header, and the region with `role="status"` says "Part of the page is still loading.", in German "Ein Teil der Seite lädt noch."

#### Scenario: Data arrive
- **WHEN** the data then arrive
- **THEN** the same heading still has the focus and the region says "Everything is loaded.", in German "Alles ist geladen."

#### Scenario: Critical data fail after the skeleton
- **WHEN** the heading "Create gathering" has the focus above the skeleton and the list of projects then fails
- **THEN** the heading "The page is not loading right now", in German "Die Seite lädt gerade nicht", has the focus

## MODIFIED Requirements

### Requirement: Page after 1 second
From 1 second after the press a page with a skeleton of its own SHALL appear with what is there, and each missing area SHALL show its skeleton. While critical data are missing, the whole page SHALL appear as a skeleton, except a title that needs no data. Critical data are those that the title or the main content needs, except a list whose title needs no data. All others are secondary and belong to an area or a field, except data that only give a link its target or a field its suggestions.

#### Scenario: Area is missing
- **WHEN** an organizer opens a gathering, the gathering has its answer and the responses have none after 1 second
- **THEN** the head of the page shows with real data and a skeleton stands in place of the responses

#### Scenario: Critical data are missing
- **WHEN** an organizer opens a gathering and the gathering has no answer after 1 second
- **THEN** the frame stays and the main area shows the skeleton of the page
