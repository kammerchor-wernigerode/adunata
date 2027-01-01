## ADDED Requirements

### Requirement: Skeleton of the page behind a link to a project
The skeleton of the page behind a link to a project SHALL show a card with the title and the span and below it two cards in the form of a gathering, each with the place, the title, the day strip and three answers. The client does not know the number of gatherings or the lines below the span, so what stands below the span MAY move when the answer arrives. The device SHALL remember nothing for this skeleton.

#### Scenario: Three cards
- **WHEN** the skeleton of the page shows
- **THEN** it holds exactly three cards, the first with a bar for the title and one for the span, the other two with bars for place, title, day strip and three answers each

#### Scenario: Project with one gathering
- **WHEN** the skeleton shows at 1280 px and at 390 px and the answer is a project with one gathering and a name and a span of one line each
- **THEN** title and span have the same top edge before and after, within 1 px, and one card of a gathering stands below the first card

#### Scenario: Nothing remembered
- **WHEN** a member has opened a link to a project on a device without a record of "Remembered shape" of `user-interface`
- **THEN** the local storage still holds no such record

### Requirement: Legal links within the wait of the page of a project
When the project arrives within 1 second after the client opened the link, the page SHALL wait for the legal links until they arrive, fail for good or the second is over, because the sentence with the contact in the first card needs them. It SHALL then appear without a skeleton. Legal links that arrive later SHALL add the sentence, and without them it SHALL be missing. The failure of the project and the page of an invalid link SHALL not wait for them.

#### Scenario: Legal links arrive within the second
- **WHEN** a member of the line-up opens the link, the project has its answer after 0.3 seconds and the legal links with a contact mail address have theirs after 0.6 seconds
- **THEN** the page appears after 0.6 seconds together with the sentence about the contact

#### Scenario: Legal links are slow
- **WHEN** the project has its answer after 0.3 seconds and the legal links have none after 1 second
- **THEN** the page appears 1 second after the link was opened, without a skeleton and without the sentence about the contact
- **AND** the sentence appears once the legal links arrive

#### Scenario: Project arrives after the second
- **WHEN** the skeleton has stood for 500 milliseconds, the project arrives and the legal links have no answer
- **THEN** the page replaces the skeleton at once

### Requirement: One wait for a gathering that moved into a project
When the response page asks for the project of an old link, both requests and the change to the page of the project SHALL belong to one wait. The clock SHALL not start again, a skeleton that stands SHALL stay until the page of the project shows, and no empty main area SHALL follow a skeleton. The legal links count within the same second as on the page of the project.

#### Scenario: Both answers within the second
- **WHEN** a member opens an old link, the request for the invitation has its answer 404 after 0.4 seconds and the requests for the project and the legal links have theirs after 0.8 seconds
- **THEN** the page of the project appears without a skeleton

#### Scenario: Project is slow
- **WHEN** the request for the invitation has its answer 404 after 0.9 seconds and the request for the project has none
- **THEN** the skeleton of the response page appears 1 second after the link was opened
- **AND** it stays without a gap until the page of the project replaces it

#### Scenario: Answer 404 while the skeleton stands
- **WHEN** the skeleton of the response page stands and the request for the invitation has its answer 404
- **THEN** the same skeleton stays while the client asks for the project

#### Scenario: Project arrives right after the skeleton
- **WHEN** the project arrives 100 milliseconds after the skeleton appeared
- **THEN** the page of the project shows 500 milliseconds after the skeleton appeared

#### Scenario: Retry leads to the project
- **WHEN** the request for the invitation failed with status 500, the member presses "Try again", in German "Erneut versuchen", the invitation has its answer 404 and the project has none after 1 second
- **THEN** the notice of "Page that does not load" still stands without a skeleton, and the page of the project replaces it once the project arrives

### Requirement: Announcement of a gathering that moved into a project
The region of "Announcement of the loading" of `user-interface` SHALL speak for the response page and the page of the project as for one page when the skeleton of the response page leads to the project. A response page that already showed SHALL lead to the project without a skeleton and with an empty region.

#### Scenario: Skeleton leads to the project
- **WHEN** the skeleton of the response page stands and the project arrives
- **THEN** the region says "The page is loading." once and then "Everything is loaded.", in German "Alles ist geladen."

#### Scenario: Gathering moves while its page shows
- **WHEN** the response page showed after its skeleton, the gathering joins a project and the client loads the page again
- **THEN** the page of the project opens, no skeleton appears and the region is empty

## MODIFIED Requirements

### Requirement: Failed arrival through the old link
When the request through the routes of a link to a project fails with another status than 200 or 404, the page SHALL show the error page of a page whose data does not load instead of the page of an invalid link.

#### Scenario: Project of the old link fails to load
- **WHEN** someone opens `/invitation#<secret>`, `GET /api/invitation` answers with status 404 and `GET /api/project` with status 500
- **THEN** the page shows "The page is not loading right now", in German "Die Seite lädt gerade nicht", and not the page of an invalid link

#### Scenario: Failed refetch over an unknown link
- **WHEN** someone opens `/invitation#<secret>`, `GET /api/invitation` and `GET /api/project` answer with status 404 and a later refetch of `GET /api/project` fails
- **THEN** the page still shows "This link is not valid", in German "Dieser Link ist nicht gültig", and not the error page

#### Scenario: Shown gathering whose link stops working
- **WHEN** the response page shows a gathering, a later refetch of `GET /api/invitation` answers with status 404 and `GET /api/project` with status 500
- **THEN** the page shows "The page is not loading right now" and no longer the gathering and its form
