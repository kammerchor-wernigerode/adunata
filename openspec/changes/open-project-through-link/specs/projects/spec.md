## ADDED Requirements

### Requirement: Asked members of a project
An asked member SHALL be a member who was asked for a project and is not in its line-up. Adunata SHALL store an asked member per project together with the link of the member to that project. Asking a member SHALL create no invitation and send no mail, so an asked member stands at a gathering of the project only through another project. A member in the line-up of a project SHALL never be asked for it. No page of organizers SHALL create or list asked members yet.

#### Scenario: Asked member stands nowhere
- **WHEN** a member who stands at no gathering is asked for a project with two upcoming gatherings
- **THEN** the member has no invitation at either gathering, is not in the line-up of the project and the outbox of mails holds no new mail

#### Scenario: Member of the line-up is not asked
- **WHEN** a member of the line-up of a project gets a link to that project
- **THEN** the member stays in the line-up and is not asked

### Requirement: Link to a project
A link to a project SHALL identify one member in one project through a random secret of 256 bits and have the form `/project#<secret>`. Adunata SHALL store only a hash of the secret. The client SHALL send the secret only in the header `Authorization: Bearer`. A new link for the same member and project SHALL replace the old one, which then stops working.

#### Scenario: Only the hash is stored
- **WHEN** a member is asked for a project and the link is created
- **THEN** the secret has 64 hexadecimal characters and the database holds its SHA-256 hash and not the secret

#### Scenario: Newer link replaces the older
- **WHEN** a second link is created for the same member and project
- **THEN** the first link opens the page of an invalid link and the second opens the project

### Requirement: Gatherings opened by a link to a project
A link to a project SHALL open the page of that project for its member and nothing else. For an asked member it SHALL open every gathering of the project. For a member of the line-up it SHALL open the gatherings of the project at which the member stands. A secret of a link to a project SHALL answer 404 on every route of a link to a gathering, and a secret of a link to a gathering SHALL answer 404 on every route of a link to a project.

#### Scenario: Asked member sees every gathering
- **WHEN** an asked member opens the link to a project with three gatherings
- **THEN** the page and the data the server sends hold all three gatherings

#### Scenario: Member of the line-up sees own gatherings
- **WHEN** a member of the line-up stands at two of the three gatherings of a project and opens the link to it
- **THEN** the page and the data the server sends hold only those two gatherings

#### Scenario: Secret of a project on the routes of a gathering
- **WHEN** a request to `GET /api/invitation`, `PUT /api/invitation/response` or `GET /api/invitation/calendar` carries the secret of a link to a project
- **THEN** Adunata answers with status 404

#### Scenario: Secret of a gathering on the routes of a project
- **WHEN** a request to a route of a link to a project carries the secret of a link to a gathering
- **THEN** Adunata answers with status 404

### Requirement: Expiry of a link to a project
A link to a project SHALL work until the last day of the last gathering of the project, counting cancelled gatherings, has passed in the time zone of the instance. A gathering that joins the project later SHALL move that day. After it the link SHALL show the page of an invalid link. A link to a project without a gathering SHALL work.

#### Scenario: After the last day
- **WHEN** a member opens the link to a project the day after the last day of its last gathering
- **THEN** the page of an invalid link opens and the routes of the link answer with status 404

#### Scenario: Gathering added later
- **WHEN** a gathering that ends next month joins a project whose last gathering ended yesterday and the member opens the link
- **THEN** the page of the project opens

### Requirement: Invalid links to a project
A revoked link, a link replaced by a newer one, a link to a deleted project and the link of a member who is neither asked nor in the line-up SHALL not work. Revoking a link SHALL send no mail. Each case SHALL keep every link to a gathering working.

#### Scenario: Revoked link
- **WHEN** the link of an asked member is revoked and the member opens it
- **THEN** the page of an invalid link opens and the outbox of mails holds no new mail

#### Scenario: Deleted project
- **WHEN** an organizer deletes a project and a member of its line-up opens the link to it
- **THEN** the page of an invalid link opens and the link of that member to a gathering of the project still opens its response page

#### Scenario: Member neither asked nor in the line-up
- **WHEN** the member of a link to a project is neither asked for it nor in its line-up
- **THEN** the routes of the link answer with status 404

### Requirement: Link to a project of a member who changes
Deactivating a member SHALL keep the link to a project working. An asked member whom an organizer adds to the line-up SHALL keep the link, and the page SHALL then show the view of a member of the line-up. The stored declines of such a member SHALL become the response No at their gatherings that are neither past nor cancelled.

#### Scenario: Deactivated member
- **WHEN** an organizer deactivates an asked member and the member opens the link
- **THEN** the page of the project opens

#### Scenario: Added by hand
- **WHEN** an asked member declined one gathering and an organizer adds the member to the line-up
- **THEN** the link opens the view of a member of the line-up, the member stands at every open gathering of the project and the declined gathering shows "Your response: No", in German "Deine Antwort: Nein"

### Requirement: Links to a project stay out of logs and referrers
Adunata SHALL keep the secret of a link to a project out of its logs. The page behind the link SHALL not send the link to other sites as a referrer.

#### Scenario: Open and answer
- **WHEN** a member opens the link to a project and saves a response through it
- **THEN** no line that Adunata writes to its log contains the secret

### Requirement: Reading a project through its link
The routes of a link to a project SHALL answer without an organizer session. They SHALL send the name and the description of the project, the first name of the member, whether the member is in the line-up and, per gathering the link opens, its title, places, days, last day to answer, state, the other projects it lies in, the own response and whether the calendar file is offered.

#### Scenario: Without a session
- **WHEN** a request with the secret of a valid link to a project and without a session cookie reads the project
- **THEN** Adunata answers with status 200

### Requirement: Declines of an asked member
An asked member SHALL be able to decline single gatherings through the link, with a comment, and SHALL stay asked. Adunata SHALL store the decline and SHALL show it again on the page. A decline SHALL create no invitation, so the member still stands at no gathering of the project except through another project. At a gathering where the member already stands through another project, the answer SHALL be the response of that invitation.

#### Scenario: Decline keeps the member asked
- **WHEN** an asked member answers No with the comment "Bin im Urlaub" at one gathering
- **THEN** the member is still asked, has no invitation at any gathering of the project and the card shows "Your response: No"

#### Scenario: Gathering in two projects
- **WHEN** a member stands at a gathering through the line-up of Passion, is asked for Weihnachtsoratorium, in which the gathering lies too, and declines it through the link to Weihnachtsoratorium
- **THEN** the invitation at the gathering holds the decline and the overview of the gathering shows it

### Requirement: Closed gatherings for an asked member
An asked member SHALL not answer a gathering whose deadline has passed, which has begun, ended or was cancelled. The server SHALL refuse such an answer with status 422 and the code `deadlinePassed`, `begun`, `ended` or `cancelled` at the field `gathering`, also for a decline.

#### Scenario: Decline after the deadline
- **WHEN** an asked member sends a decline for a gathering whose deadline has passed
- **THEN** Adunata answers with status 422 and the code `deadlinePassed` and stores nothing

### Requirement: Joining the line-up by answering
The first Yes or Maybe of an asked member at a gathering of the project SHALL put the member in the line-up. The member SHALL then stand at every gathering as the line-up places members, with the answer at that gathering, each stored decline as No at its gathering that is neither past nor cancelled and "not notified yet" at the others. The member SHALL no longer be asked. Joining SHALL send no mail.

#### Scenario: Decline first, then Yes
- **WHEN** an asked member declined the first of three upcoming gatherings and then answers Yes at the second
- **THEN** the member is in the line-up, the first gathering holds No, the second Yes, the third an invitation without a response marked "not notified yet", and the outbox of mails holds no new mail

#### Scenario: Two cards at once
- **WHEN** an asked member saves Yes on two cards at the same moment
- **THEN** the member is in the line-up once and both gatherings hold Yes

#### Scenario: Yes at a gathering of two projects
- **WHEN** a member stands at a gathering through the line-up of Passion, is asked for Weihnachtsoratorium, in which the gathering lies too, and answers Yes to it through the link to Weihnachtsoratorium
- **THEN** the invitation at the gathering holds Yes and the member is in the line-up of Weihnachtsoratorium and no longer asked for it

#### Scenario: Inactive asked member
- **WHEN** an inactive asked member declined one gathering and answers Maybe at another
- **THEN** the member is in the line-up and stands only at those two gatherings

### Requirement: Answers of a member of the line-up through the link
A response through a link to a project SHALL be the same response as through the link to that gathering. The overview, the CSV file and the response page SHALL show it alike. A member of the line-up SHALL be able to change and decline answers through the link. Declining every gathering SHALL keep the member in the line-up. After the deadline the member SHALL only decline.

#### Scenario: Same response everywhere
- **WHEN** a member of the line-up answers Yes without a car through the link to a project
- **THEN** the overview of the gathering, its CSV file and the response page of the member's link to the gathering show that response

#### Scenario: Declining everything
- **WHEN** a member of the line-up declines every gathering through the link
- **THEN** the member stays in the line-up

#### Scenario: Yes after the deadline
- **WHEN** a member of the line-up sends Yes for a gathering whose deadline has passed
- **THEN** Adunata answers with status 422 and the code `deadlinePassed`

### Requirement: Answer through the link notifies
An invitation that its member answers through a link to a project SHALL count as notified. The overview SHALL show its response without "not notified yet" and, unless an organizer revoked its link before, without "link revoked". Cancelling the gathering SHALL mail the member, also when the cancellation happens while the answer is saved.

#### Scenario: Overview after the first Yes
- **WHEN** an asked member answers Yes at a gathering through the link and an organizer opens the overview of that gathering
- **THEN** the row of the member shows Yes without "not notified yet" and without "link revoked"

#### Scenario: Cancellation reaches the member
- **WHEN** an organizer cancels a gathering that a member accepted through the link to a project
- **THEN** the outbox of mails holds a cancellation for that member

### Requirement: What a member sees of others through the link
An asked member SHALL never see the names of other members, how many answered, how many come or who is in the line-up, and the data the server sends for the link SHALL hold none of these. A member of the line-up SHALL see per gathering who comes as the response page shows it and never another member's period, beds, car, ride or comment. A card SHALL show it as the folded "Who is coming" in every state in which the response page shows who comes, also while the member answers.

#### Scenario: Data for an asked member
- **WHEN** an asked member opens the link to a project whose gatherings have accepted members
- **THEN** the data the server sends holds no name other than the member's first name and no count of responses

#### Scenario: Data for a member of the line-up
- **WHEN** a member of the line-up opens the link while another member accepted with a car, 4 free seats and a comment
- **THEN** the data holds the name and status of that member and neither the car, the free seats nor the comment

### Requirement: Page behind a link to a project
The page SHALL live at `/project` in reading width. Its header SHALL show the name of the ensemble and the choice of language and no navigation. The browser tab SHALL name the project. The page SHALL say "Maybe" and "take part" and never "tentative".

#### Scenario: Open the link
- **WHEN** an asked member opens the link to the project Weihnachtsoratorium
- **THEN** the page has the reading width, its header has no navigation and the browser tab starts with "Weihnachtsoratorium"

### Requirement: Head of the page of a project
The first section SHALL show the name of the project as `h1`, below it muted "{span}, {count} gatherings", in German "{span}, {count} Treffen", for the gatherings the page shows, a live region for notices, the paragraph of the member, the description and the status line. Without a gathering the muted line SHALL be missing.

#### Scenario: Four gatherings
- **WHEN** a member opens the link to a project whose four gatherings span 12 March to 20 December 2027
- **THEN** below the `h1` the page reads the span from 12 March to 20 December 2027, written as the page of a project for organizers writes it, followed by ", 4 gatherings"

### Requirement: Paragraph of the member
For an asked member the paragraph SHALL read "Hello {firstName}, if you answer Yes or Maybe for a gathering, you join the line-up of the project. If you do not take part, there is nothing to do.", in German "Hallo {firstName}, sagst du ein Treffen mit Ja oder Vielleicht zu, wirkst du im Projekt mit. Wirkst du nicht mit, musst du nichts tun." It SHALL ask for no consent and have no checkbox.

#### Scenario: Asked member
- **WHEN** the asked member Clara opens the link
- **THEN** the paragraph reads "Hello Clara, if you answer Yes or Maybe for a gathering, you join the line-up of the project. If you do not take part, there is nothing to do."

### Requirement: Paragraph of a member of the line-up
For a member of the line-up the paragraph SHALL read "Hello {firstName}, you are in the line-up of this project. If you cannot take part after all, decline the gatherings and speak with the people who plan the project.", in German "Hallo {firstName}, du wirkst im Projekt mit. Kannst du doch nicht, sag die Treffen ab und sprich mit den Leuten, die das Projekt planen." When the operator set a contact mail address, `invitation-invalid-contact` SHALL follow with the address as a `mailto:` link.

#### Scenario: Member of the line-up with a contact address
- **WHEN** the operator set the contact mail address `orga@example.org` and the member of the line-up Ben opens the link
- **THEN** the paragraph reads "Hello Ben, you are in the line-up of this project. If you cannot take part after all, decline the gatherings and speak with the people who plan the project." followed by "You can also write to orga@example.org."

### Requirement: Description on the page of a project
The description of the project SHALL stand with its line breaks. Without one it SHALL be missing. Over 600 characters it SHALL show eight lines and the button "Full description", in German "Ganze Beschreibung", which shows the rest.

#### Scenario: Long description
- **WHEN** a member opens the link to a project with a description of 2000 characters and presses "Full description"
- **THEN** the page first shows eight lines of it and then the whole description

### Requirement: Status line of the page of a project
A status line in `role="status"` SHALL end the first section with "{n} of {m} gatherings answered", in German "{n} von {m} Treffen beantwortet". `{m}` SHALL count the cards of gatherings that have not ended and are not cancelled, `{n}` those of them with an answer. With one such card or none the line SHALL be missing.

#### Scenario: Two of four answered
- **WHEN** a member answered two of four open gatherings
- **THEN** the status line reads "2 of 4 gatherings answered"

#### Scenario: One gathering
- **WHEN** the page shows one open gathering
- **THEN** the page has no status line

### Requirement: Cards of the page of a project
The page SHALL show one card per gathering that has not ended, ordered by first day, with a cancelled one in its place. A card SHALL be a `section` with `aria-labelledby` on its title and show the place line in italics with the month, the title as `h2`, the day strip and `response-last-day` when the gathering has a deadline.

#### Scenario: Card with a deadline
- **WHEN** a member opens the link to a project with a gathering in Drübeck in March 2027 whose deadline is 1 March 2027
- **THEN** its card is a region named by its title and reads "Drübeck, March 2027", the title, the day strip and "Please answer by the end of {day}." with 1 March 2027 as the day, written as the response page writes it

### Requirement: Gathering in another project on a card
A gathering that also lies in another project SHALL show "also in {names}", in German "auch in {names}", in muted text below the day strip.

#### Scenario: Gathering in two projects
- **WHEN** a gathering of Weihnachtsoratorium also lies in Passion
- **THEN** its card on the page of Weihnachtsoratorium reads "also in Passion"

### Requirement: Open card without a response
An open card without a response SHALL show the choice "Yes", "Maybe", "No" as a `radiogroup` named "Are you coming to {title}?", in German "Kommst du zu {title}?". A choice SHALL reveal the rest of the response form: for Yes and Maybe the period with "The whole time" chosen, beds, car with its three choices and comment, for No only the comment. `response-visibility` and "Save response" SHALL follow.

#### Scenario: Choose Yes
- **WHEN** a member chooses "Yes" on the card of "Probe"
- **THEN** the card reveals the period with "The whole time" chosen, beds, car, comment, "Other invited members see your name and whether you come." and "Save response"

#### Scenario: Choose No
- **WHEN** a member chooses "No" on a card
- **THEN** the card reveals only the comment, the sentence of visibility and "Save response"

### Requirement: Saved card
A card with a response SHALL show "Your response: {answer}" with the short answer, such as "Your response: Yes, without a car", then "Change response" and, for Yes and Maybe, "Add to calendar". A member of the line-up SHALL also see "Who is coming", in German "Wer kommt", as a folded section with "Coming" and "Maybe" of that gathering.

#### Scenario: Member of the line-up saved Yes
- **WHEN** a member of the line-up saves Yes without a car on a card
- **THEN** the card reads "Your response: Yes, without a car" and offers "Change response", "Add to calendar" and the folded "Who is coming"

#### Scenario: Asked member saved No
- **WHEN** an asked member saves No on a card
- **THEN** the card reads "Your response: No" and offers "Change response" and neither "Add to calendar" nor "Who is coming"

### Requirement: Card after joining the line-up
After the first Yes or Maybe of an asked member, the card where the member saved SHALL read "Your response: {answer}. With it you are now in the line-up.", in German "Deine Antwort: {answer}. Damit wirkst du jetzt mit." The paragraph at the top SHALL switch to the text for a member of the line-up.

#### Scenario: First Yes
- **WHEN** an asked member saves Yes without a car on the third card
- **THEN** the third card reads "Your response: Yes, without a car. With it you are now in the line-up." and the paragraph at the top reads the text for a member of the line-up

### Requirement: Closed cards
After the deadline a card SHALL show an asked member `response-deadline-passed-title` and `response-deadline-passed` without a form, and a member of the line-up `response-deadline-passed`, `response-decline-only` and the form that only declines. A begun gathering SHALL show `invitation-closed-begun-title` and `invitation-closed-begun`, with `response-yours` when a response is stored. A cancelled gathering SHALL be a flat card with `invitation-state-cancelled` and no form.

#### Scenario: Deadline passed for an asked member
- **WHEN** an asked member opens the link while the deadline of a gathering has passed
- **THEN** its card reads "The deadline has passed" and "Responses were possible until the end of {day}." and offers no choice

#### Scenario: Deadline passed for a member of the line-up
- **WHEN** a member of the line-up opens the link while the deadline of a gathering has passed
- **THEN** its card reads "You can only decline now." and offers only "I decline"

#### Scenario: Begun
- **WHEN** a member who accepted without a car opens the link after the first day of a gathering has begun
- **THEN** its card reads "The gathering has begun", "Your response can no longer change here. Speak with the people who plan the gathering." and "Your response: Yes, without a car" without a form

#### Scenario: Cancelled
- **WHEN** a gathering of the project is cancelled
- **THEN** its card stays in its place, reads "This gathering is cancelled." and offers no choice

### Requirement: Failed save on a card
A failed save SHALL show `error-unexpected` in a region of the card with `role="alert"` that exists before the alert, and every entered value SHALL stay.

#### Scenario: Server fails
- **WHEN** the server answers the save of a card with status 500
- **THEN** the card shows "Something went wrong. Try again." in its alert region and keeps every entered value

### Requirement: Cards save on their own
Each card SHALL save on its own with its own "Save response". Several cards SHALL be open at once. A card SHALL keep its entries when another card saves.

#### Scenario: Two open cards
- **WHEN** a member chooses Yes and enters a comment on the first card and then saves No on the second
- **THEN** the first card still shows Yes and the comment and nothing of it is saved

#### Scenario: Reload fails after a save
- **WHEN** a member enters a comment on the first card, saves the second and the page then fails to load again
- **THEN** every card stays with the comment on the first card and the live region shows "Something went wrong. Try again."

### Requirement: Calendar file of a card
"Add to calendar" on a card SHALL offer the calendar file of that one gathering through the secret of the link to the project, as the response page offers it. A card SHALL offer it whenever the server offers the file, also while the member changes the response, after the deadline, once the gathering has begun and when it is cancelled.

#### Scenario: Download
- **WHEN** a member who accepted a gathering presses "Add to calendar" on its card
- **THEN** the browser saves the calendar file of that gathering

#### Scenario: Closed cards
- **WHEN** a member accepted three gatherings through the link and the first is past its deadline, the second has begun and the third is cancelled
- **THEN** each of the three cards offers "Add to calendar" besides its closed state

### Requirement: Focus on the page of a project
After saving, the focus SHALL move to the summary of the card, which has `tabIndex={-1}`. "Change response" SHALL put the focus on the chosen option. Opening a choice SHALL not move the focus.

#### Scenario: Focus after the first Yes
- **WHEN** an asked member saves Yes on a card
- **THEN** the focus rests on the summary that reads "With it you are now in the line-up."

#### Scenario: Change response
- **WHEN** a member presses "Change response" on a card with the response No
- **THEN** the form opens with "No" chosen and the focus on "No"

### Requirement: Past gatherings on the page of a project
Below the cards a folded section "Past ({count})", in German "Vorbei ({count})", SHALL list each past gathering the link opens with its days and the own answer as `response-yours`, or "No response", in German "Keine Antwort", and no form. Without a past gathering it SHALL be missing.

#### Scenario: Past gatherings
- **WHEN** a member opens the link to a project with two past gatherings, one of them declined
- **THEN** the page offers the folded "Past (2)", which lists one gathering with "Your response: No" and one with "No response"

### Requirement: Size of the page of a project
At 320 px, at 390 px with text at 200 % and in a wide container the page SHALL scroll only vertically. Names of 100 characters and titles SHALL break and never be cut. Below about 19 rem of card width "Yes", "Maybe" and "No" SHALL stand one below the other. In forced colours the cards SHALL keep a border in `CanvasText`.

#### Scenario: Narrow screen with enlarged text
- **WHEN** the page of a project with a name of 100 characters and 12 gatherings of 1, 3, 7 and 14 days is shown at 390 px with text at 200 %
- **THEN** the whole name is visible and the page has no horizontal scrollbar

#### Scenario: Forced colours
- **WHEN** the page is shown in forced colours
- **THEN** every card has a visible border

### Requirement: Page of a project that does not load
A failed load of the page behind a link to a project SHALL show the error of the route, as the response page does.

#### Scenario: Server fails
- **WHEN** the server answers the load of the page with status 500
- **THEN** the page shows "The page is not loading right now"

### Requirement: Page of an invalid link to a project
A link to a project without a secret, with an unknown, revoked, replaced or expired secret, to a deleted project or of a member who is neither asked nor in the line-up SHALL show one and the same page. It SHALL not tell which case holds and SHALL name no project or member.

#### Scenario: Expired and revoked links look alike
- **WHEN** a member opens an expired link to a project and then a revoked one
- **THEN** both pages show the same heading and the same text

### Requirement: Text of an invalid link to a project
The page of an invalid link to a project SHALL read `invitation-invalid-title`, then "You did nothing wrong. The link may have been replaced by a newer one. Look for the newest mail about this project. If you find none, ask the people who plan the project for a new link.", then `invitation-invalid-contact` when the operator set a contact mail address.

#### Scenario: Text in both languages
- **WHEN** a member opens an invalid link to a project in the English and then in the German interface
- **THEN** the text reads "You did nothing wrong. The link may have been replaced by a newer one. Look for the newest mail about this project. If you find none, ask the people who plan the project for a new link.", in German "Du hast nichts falsch gemacht. Vielleicht wurde der Link durch einen neueren ersetzt. Sieh nach der neuesten Mail zu diesem Projekt. Findest du keine, bitte die Leute, die das Projekt planen, um einen neuen Link."

#### Scenario: Unknown secret
- **WHEN** someone opens `/project#` with a secret that matches no link and the operator set the contact mail address `orga@example.org`
- **THEN** the page reads "This link is not valid", the text about this project and "You can also write to orga@example.org." and names no project or member

## MODIFIED Requirements

### Requirement: Project data
A project SHALL have a name and an optional description and no other data of its own. The name SHALL have 1 to 100 characters after trimming and SHALL be unique among projects, ignoring case. The description SHALL have at most 2000 characters. Only an organizer with a session SHALL create, change or delete a project, and only an organizer with a session or a member through a valid link to the project SHALL read it. Creating, changing or deleting a project SHALL send no mail.

#### Scenario: Create a project
- **WHEN** an organizer creates the project "Weihnachtsoratorium" with a description
- **THEN** Adunata stores the project with the trimmed name and the description and answers with its id

#### Scenario: Name of 100 characters with spaces around it
- **WHEN** an organizer saves a project whose name has 100 characters after trimming and spaces before and after it
- **THEN** Adunata stores the project with the trimmed name

#### Scenario: Empty name
- **WHEN** an organizer saves a project whose name holds only spaces
- **THEN** Adunata refuses it with the code `required` at the field `name`

#### Scenario: Name too long
- **WHEN** an organizer saves a project whose name has 101 characters after trimming
- **THEN** Adunata refuses it with the code `tooLong` at the field `name`

#### Scenario: Name taken
- **WHEN** an organizer saves a project named "weihnachtsoratorium" while a project "Weihnachtsoratorium" exists
- **THEN** Adunata refuses it with the code `taken` at the field `name` and names "Weihnachtsoratorium" as `conflict`

#### Scenario: Description too long
- **WHEN** an organizer saves a project whose description has 2001 characters
- **THEN** Adunata refuses it with the code `tooLong` at the field `description`

#### Scenario: No organizer session
- **WHEN** a request to any route of the projects for organizers comes without a valid organizer session
- **THEN** Adunata answers with status 401 and changes nothing

#### Scenario: Deleting sends no mail
- **WHEN** an organizer creates, changes and deletes a project
- **THEN** the outbox of mails holds no new mail

#### Scenario: Deleting keeps the gatherings
- **WHEN** an organizer deletes a project with a gathering to which members are invited and some responded
- **THEN** the gathering stays with every invitation and response, lies in no project any more and the outbox of mails holds no new mail

### Requirement: Line-up of a project
A project SHALL have a line-up of members, "Line-up", in German "Mitwirkende". A member of the line-up takes part in the project. A project without gatherings MAY have a line-up. An organizer SHALL add only active members to the line-up, and an asked member SHALL join it through the first Yes or Maybe through the link to the project. Adding and joining SHALL send no mail. The line-up SHALL hold each member at most once. Deleting a member SHALL remove the member from every line-up.

#### Scenario: Line-up without gatherings
- **WHEN** an organizer adds two active members to the line-up of a project without gatherings
- **THEN** the line-up of the project holds both members and the outbox of mails holds no new mail

#### Scenario: Inactive member is never added
- **WHEN** an organizer saves the line-up of a project with an active and an inactive member ticked
- **THEN** only the active member enters the line-up

#### Scenario: Member already in the line-up
- **WHEN** an organizer adds a member who is in the line-up already
- **THEN** the line-up holds the member once

#### Scenario: Asked member joins by answering
- **WHEN** an asked member answers Maybe at a gathering of the project through the link to it
- **THEN** the line-up of the project holds the member and the outbox of mails holds no new mail

#### Scenario: No organizer session
- **WHEN** a request to read or add to the line-up of a project comes without a valid organizer session
- **THEN** Adunata answers with status 401 and changes nothing

#### Scenario: Unknown project
- **WHEN** an organizer reads or adds to the line-up of a project id that no project has
- **THEN** Adunata answers with status 404 and changes nothing

### Requirement: Deleting a project
The section "Delete project", in German "Projekt löschen", SHALL show one sentence of consequence below its heading. It SHALL start with "This also removes the line-up, the asked members and the links to the project.", in German "Das entfernt auch Mitwirkende, Angefragte und die Links zum Projekt.". For a project with several gatherings it SHALL then read "The 4 gatherings stay with everyone who stands at them.", in German "Die 4 Treffen bleiben mit allen, die daran stehen.", with the number of gatherings. For a project with one gathering it SHALL then read "The gathering stays with everyone who stands at it.", in German "Das Treffen bleibt mit allen, die daran stehen.". Deleting a project SHALL delete its line-up, its asked members with their stored declines and every link to it, and keep every invitation. Its button "Delete project" SHALL never ask for a confirmation. It SHALL turn into "Withdraw deletion", in German "Löschen widerrufen", with the seconds left for ten seconds, keep the variant `outline` and keep the focus. The number of seconds SHALL carry `aria-hidden`. While the period runs a region with `role="status"` SHALL read "Weihnachtsoratorium will be deleted shortly. Press the button again to withdraw it. The list of gatherings opens afterwards.", in German "Weihnachtsoratorium wird gleich gelöscht. Drücke den Knopf noch einmal, um das zu widerrufen. Danach geht es zur Liste der Treffen.". Pressing the button again SHALL keep the project and read "Weihnachtsoratorium stays.", in German "Weihnachtsoratorium bleibt.". When the period ends Adunata SHALL delete the project and open the gathering list with its notice. A failed deletion SHALL show the text of `error-unexpected` in a region with `role="alert"` of its own, and the project SHALL stay.

#### Scenario: Delete
- **WHEN** an organizer presses "Delete project" in the form of the project Weihnachtsoratorium and waits ten seconds
- **THEN** the project is deleted and the gathering list opens with "Weihnachtsoratorium was deleted."

#### Scenario: Withdraw
- **WHEN** an organizer presses "Delete project" and then "Withdraw deletion" within ten seconds
- **THEN** the project stays and the status region reads "Weihnachtsoratorium stays."

#### Scenario: Sentence of consequence
- **WHEN** an organizer opens the form of a project with 4 gatherings, then of a project with one gathering and then of a project without a gathering
- **THEN** the section "Delete project" reads "This also removes the line-up, the asked members and the links to the project. The 4 gatherings stay with everyone who stands at them.", then "This also removes the line-up, the asked members and the links to the project. The gathering stays with everyone who stands at it." and then "This also removes the line-up, the asked members and the links to the project."

#### Scenario: Deleting keeps the invitations
- **WHEN** an organizer deletes a project whose line-up stands at a gathering
- **THEN** the line-up is gone, every invitation of the gathering stays and the outbox of mails holds no new mail

#### Scenario: Deleting removes asked members and links
- **WHEN** an organizer deletes a project with an asked member who declined one of its gatherings
- **THEN** the asked member, the stored decline and the link to the project are gone and the outbox of mails holds no new mail

#### Scenario: Deletion fails
- **WHEN** the server answers the deletion with status 500
- **THEN** the section shows the text of `error-unexpected` in its own alert region and the form stays open
