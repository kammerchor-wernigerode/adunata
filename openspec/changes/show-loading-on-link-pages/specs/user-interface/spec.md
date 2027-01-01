## ADDED Requirements

### Requirement: Wait of a page behind a link
The response page and the page behind a link to a project SHALL keep their main area empty until 1 second after the client opened the address. Header and choice of language SHALL stand during that time. Data that arrive within it SHALL show the page complete and without a skeleton. After it the skeleton of the page SHALL stand until the data arrive or fail, and "Shortest time of a skeleton" SHALL hold.

#### Scenario: Answer within the second
- **WHEN** a member opens a personal link and the answer arrives 0.9 seconds later
- **THEN** the header with the choice of language stands above an empty main area until then, and the page appears without a skeleton

#### Scenario: Slow answer
- **WHEN** a member opens a personal link or a link to a project and the request has no answer after 1 second
- **THEN** the main area shows the skeleton of that page, and the region of "Announcement of the loading" says "The page is loading.", in German "Die Seite lädt."

#### Scenario: Answer right after the skeleton appeared
- **WHEN** the answer arrives 100 milliseconds after the skeleton appeared
- **THEN** the skeleton stays until 500 milliseconds after it appeared, and the page then replaces it without a transition

#### Scenario: Failure while the skeleton stands
- **WHEN** the request fails 100 milliseconds after the skeleton appeared, once with status 500 and once with status 404
- **THEN** the skeleton stays until 500 milliseconds after it appeared, and then the notice of "Page that does not load" or the page of an invalid link replaces it

#### Scenario: Failure within the second
- **WHEN** the request fails 0.2 seconds after the member opened the link
- **THEN** the notice of "Page that does not load" shows at once and no skeleton appears

#### Scenario: Link without a secret
- **WHEN** someone opens `/invitation` or `/project` without a secret
- **THEN** the page of an invalid link shows at once

### Requirement: Focus while a page behind a link loads
The skeleton of a page behind a link SHALL move no focus, because no press in the client opened the page.

#### Scenario: Language chosen while the page loads
- **WHEN** a member has the focus on the choice of language while the skeleton of the response page appears and the page then replaces it
- **THEN** the choice of language still has the focus

#### Scenario: Nothing has the focus
- **WHEN** a member opens a personal link and its skeleton appears
- **THEN** neither the main area nor a heading takes the focus

### Requirement: Another link in the same tab
When the address changes to another link of the same page, which changes only its fragment, the page of the first link SHALL leave at once, also its skeleton and its notice. The second link SHALL have a wait of its own with a new second. An answer to the first link that arrives later SHALL not show. Data that the client still holds for the second link SHALL show at once.

#### Scenario: Second link is slow
- **WHEN** the page of a personal link shows, the member opens another personal link in the same tab and its request has no answer
- **THEN** the main area is empty at once, the region of "Announcement of the loading" is empty, and the skeleton appears 1 second after the change

#### Scenario: Second link is fast
- **WHEN** the request of the second link has its answer 0.9 seconds after the change
- **THEN** the page of the second link appears without a skeleton

#### Scenario: Change while the skeleton stands
- **WHEN** the skeleton of the first link stands and the member opens a second link
- **THEN** the skeleton leaves at once and appears again 1 second after the change if the second link has no answer
- **AND** an answer to the first link that arrives meanwhile shows nothing

#### Scenario: Second link before the first page appeared
- **WHEN** the member opens a second link 0.9 seconds after the first one, while the client still loads the code of the page, and the second link has no answer
- **THEN** the skeleton appears 1 second after the change

#### Scenario: First link failed
- **WHEN** the notice of "Page that does not load" stands for the first link and the member opens a second link in the same tab
- **THEN** the notice leaves, and the page of the second link shows once its answer arrives

#### Scenario: Return to the first link
- **WHEN** the member goes back to the first link while the client still holds its data
- **THEN** its page shows at once and without a skeleton

### Requirement: Secret of a link while its page loads
The secret of a link SHALL leave the client only in the header `Authorization` of a request. The wait and the skeleton SHALL put it into no storage of the browser, no message of the console and no part of the address outside the fragment.

#### Scenario: Skeleton of a personal link
- **WHEN** a member opens a personal link, its skeleton appears and the page then shows
- **THEN** neither the local storage, the session storage nor the console holds the secret, and no address of a request contains it
