# Spec Delta

## ADDED Requirements

### Requirement: Sign of the start
For the first second after the entry page and its style sheet have loaded, the window SHALL be empty in the colour of the page until the first page shows. From then on a spinner SHALL stand in the middle of the window on that colour, also when the script of the client has not loaded yet. It SHALL look like the spinner of a button, but larger, and SHALL turn without a restart until it goes. A start that ends within the first second SHALL show no spinner.

#### Scenario: Script still loads
- **WHEN** someone opens `/members` without reduced motion and the script of the client has no answer after 1 second
- **THEN** a spinner stands in the middle of the window, at 1280 px and at 390 px

#### Scenario: First second
- **WHEN** less than 1 second has passed since the entry page and its style sheet loaded and no page is there yet
- **THEN** the window shows only the colour of the page, in the light and in the dark scheme

#### Scenario: Client takes over
- **WHEN** the spinner shows, the script then runs and the texts are still missing
- **THEN** the spinner is the same element as before and its turn goes on without a jump

#### Scenario: Fast start
- **WHEN** the first page is there within the first second
- **THEN** no spinner appears and the page shows at once

### Requirement: End of the sign of the start
The spinner of the start SHALL stay until the first page, its skeleton, an error page or the notice about missing texts is there, and for at least 500 milliseconds once it has appeared. No blank window SHALL follow it. It SHALL not hold back the skeleton of a page. Once it has gone, it SHALL not return before the document loads again. While the device is offline and the texts wait for a connection, it SHALL stay.

#### Scenario: Everything is slow
- **WHEN** an organizer opens the address of a gathering and the texts, then the session and then the gathering each take more than 1 second
- **THEN** the spinner stays without a gap until the skeleton of the gathering shows, and the page follows the skeleton

#### Scenario: Page without a skeleton
- **WHEN** an organizer opens `/members`, the session is known and the members have no answer after 1 second
- **THEN** the spinner stays until the page with the members shows

#### Scenario: Page right after the spinner
- **WHEN** the first page is there 100 milliseconds after the spinner appeared
- **THEN** the spinner stays until 500 milliseconds after it appeared and the page then shows

#### Scenario: Texts fail
- **WHEN** the spinner shows and every request for the texts fails
- **THEN** the notice in German and in English takes the place of the spinner

#### Scenario: Session or data fail
- **WHEN** the spinner shows and the request for the session fails, or the gathering that an organizer opened fails
- **THEN** the error page takes the place of the spinner

### Requirement: Start on a personal link
On a personal link the start SHALL end as soon as the header shows, when that happens within the first second. No spinner SHALL then appear, and "Wait of a page behind a link" SHALL hold for the area below the header. Once the spinner has appeared, it SHALL stay until the page or its skeleton is there, and the header SHALL show only after it.

#### Scenario: Fast start with slow data
- **WHEN** a member opens the personal link of an invitation or of a project, the texts are there within the first second and its data has no answer
- **THEN** the header shows at once above an empty main area, no spinner appears and the skeleton of the page follows

#### Scenario: Slow start with slow data
- **WHEN** the spinner shows on the personal link of an invitation or of a project, the texts then arrive and its data has no answer
- **THEN** the spinner stays until the skeleton of the page shows, and no empty main area shows between them

### Requirement: Words of the start
While the operating system asks for reduced motion, the lines "Adunata lädt …" and "Adunata is loading …" SHALL stand in the middle of the window in place of the spinner of the start, at the same times. Each line SHALL carry its language in `lang`. A region with `role="status"` SHALL exist from the start of the document, SHALL be empty for a screen reader until the sign appears and SHALL then hold both lines, also while the spinner shows. The spinner SHALL be hidden from a screen reader.

#### Scenario: Reduced motion
- **WHEN** the operating system asks for reduced motion and the texts have no answer after 1 second
- **THEN** both lines stand in the middle of the window, the first with `lang="de"` and the second with `lang="en"`, and no spinner shows

#### Scenario: Reduced motion in the first second
- **WHEN** the operating system asks for reduced motion and less than 1 second has passed
- **THEN** neither line shows

#### Scenario: Screen reader
- **WHEN** the spinner shows without reduced motion
- **THEN** the region with `role="status"` holds both lines in the accessibility tree, neither line is visible and the spinner is not in that tree

### Requirement: Line of the name in the header
The sidebar and every header SHALL keep the height of one line for the name of the ensemble from the moment they show. Until it is known which name they show, the line SHALL stay empty, without a skeleton. A name of one line SHALL move nothing when it arrives. A name of more than one line MAY move what stands below it. The links of the footer MAY be missing without a word until they arrive.

#### Scenario: Name arrives late
- **WHEN** an organizer opens `/members` and the request for the name is answered with a name of one line after the page shows, at 1280 px, at 390 px and at 390 px with the text at 200 %
- **THEN** the destinations of the sidebar or the main area have the same top edge before and after, within 1 px, and the line of the name was empty before

#### Scenario: Name fails
- **WHEN** the request for the name fails for the first time after the page shows
- **THEN** "Adunata" stands in the line and nothing below it moves

## MODIFIED Requirements

### Requirement: No frame before the session is known
Until the session is known on the first load, a page of the organizer area and an unknown address SHALL show no frame, neither header nor main area nor footer. The spinner of "Sign of the start" or the lines of "Words of the start" MAY stand there meanwhile, because they belong to no frame.

#### Scenario: Session still loads
- **WHEN** someone opens `/members` and the request for the session has not answered yet
- **THEN** the page shows no header, no main area and no footer
- **AND** once the session is there, the frame of the organizer area shows without the narrow frame before it

#### Scenario: Session takes longer than 1 second
- **WHEN** someone opens `/members` or an unknown address, the texts are there and the session has no answer after 1 second
- **THEN** the window shows the spinner of the start and no header, no main area and no footer

### Requirement: Shortest time of a skeleton
A skeleton that has appeared SHALL stay for at least 500 milliseconds, also when it returns after the content of its area. The content or the failure SHALL then replace it without a transition. When a skeleton is ready while the spinner of "Sign of the start" still has to stay, its 500 milliseconds SHALL count from that moment, so it MAY be visible for a shorter time.

#### Scenario: Answer right after the skeleton appeared
- **WHEN** the responses of a gathering arrive 100 milliseconds after their skeleton appeared
- **THEN** the skeleton stays until 500 milliseconds after it appeared and the responses then replace it

#### Scenario: Skeleton after the content
- **WHEN** the section of the invitations shows its content, a reload shows that the gathering is in a project now and the line-up arrives right after the skeleton appeared
- **THEN** the skeleton stays until 500 milliseconds after it appeared
