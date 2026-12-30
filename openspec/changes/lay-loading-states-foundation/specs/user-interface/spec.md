# Spec Delta

## ADDED Requirements

### Requirement: One step for a fast page
A press that opens a page SHALL start one clock, also for a page it leads on to, and the requests of the page, all at once as soon as the session is known. Until 1 second after the press the page that is already shown SHALL stay. When all data arrive before that, the new page SHALL appear complete and without a skeleton. A page without a skeleton of its own SHALL keep the shown page until the data that its loader waits for are there.

#### Scenario: Everything arrives in time
- **WHEN** an organizer opens a gathering from the gathering list, the gathering has its answer and the responses get theirs before 1 second has passed
- **THEN** the gathering list stays until both are there, and the page then appears with its responses and never shows a skeleton

#### Scenario: Requests start together
- **WHEN** an organizer opens a gathering and no request has an answer yet
- **THEN** the requests for the gathering, for its responses and for its invitations have all gone out

#### Scenario: Notice starts a second navigation
- **WHEN** an organizer invites members, the page of the gathering opens with the notice about them after more than 1 second and the responses are still missing
- **THEN** the skeleton of the responses stays without a gap, and the clock does not start again

#### Scenario: Pressed page leads to another page
- **WHEN** an organizer opens the page to invite members to a gathering, the gathering answers after 0.9 seconds as cancelled and the responses have no answer
- **THEN** the page of the gathering appears 1 second after the press with a skeleton in place of the responses

### Requirement: Page after 1 second
From 1 second after the press the page SHALL appear with what is there, and each missing area SHALL show its skeleton. While critical data are missing, the whole page SHALL appear as a skeleton, and a title that needs no data SHALL stand there for real. Critical data are those that the title or the main content needs. All other data are secondary and belong to an area.

#### Scenario: Area is missing
- **WHEN** an organizer opens a gathering, the gathering has its answer and the responses have none after 1 second
- **THEN** the head of the page shows with real data and a skeleton stands in place of the responses

#### Scenario: Critical data are missing
- **WHEN** an organizer opens a gathering and the gathering has no answer after 1 second
- **THEN** the frame stays and the main area shows the skeleton of the page

### Requirement: Slow check of a known session
A check of a session that the client already knows SHALL not hold the page back for longer than 1 second after the press. When that check fails later, the page SHALL show and stay without a notice, and the next press SHALL check the session again. A navigation to the address that shows already SHALL not wait for the check. One that changes only the search of the page that shows SHALL wait for it.

#### Scenario: Check of the session is slow
- **WHEN** a signed-in organizer opens a gathering, the client checks the session again and that check has no answer after 1 second
- **THEN** the main area shows the skeleton of the page

#### Scenario: Slow check of the session fails
- **WHEN** that check then gets no answer or an answer with status 500, and the data of the gathering arrive
- **THEN** the page of the gathering shows in the frame of the organizer area and stays, and no error page shows

#### Scenario: Slow check fails on a page with a notice
- **WHEN** a page opens with a notice after 1 second, such as the one about a member who was taken off a gathering, and the check of the session then fails
- **THEN** the page stays with its notice and no error page shows

#### Scenario: Late redirect during a slow check
- **WHEN** an organizer opens the page to invite members to a gathering, the check of the session has no answer and the gathering answers after 1.2 seconds as cancelled
- **THEN** the page of the gathering appears without the answer of that check

### Requirement: Failure of critical data
When critical data fail, the page SHALL show the notice of "Page that does not load" without waiting for the other data. A skeleton that already stands SHALL first stay for its shortest time. While "Try again", in German "Erneut versuchen", runs on that notice, the notice SHALL stay and no skeleton SHALL come back. "Try again" SHALL also load the failed data of the frame around the notice, such as the legal links, and SHALL not wait for them.

#### Scenario: Gathering fails while the responses load
- **WHEN** an organizer opens a gathering, the server answers the request for the gathering with status 500 and the request for the responses has no answer
- **THEN** the page shows "The page is not loading right now", in German "Die Seite lädt gerade nicht", at once

#### Scenario: Retry of the page
- **WHEN** the organizer presses "Try again" on that notice and the gathering has no answer after 1 second
- **THEN** the notice still stands and no skeleton shows
- **AND** once the gathering answers, the page of the gathering shows

#### Scenario: Second retry of the page
- **WHEN** "Try again" on that notice failed and the organizer presses it again
- **THEN** the failed requests go out again and the notice stays until they have their answers

#### Scenario: Legal links failed too
- **WHEN** the requests for the legal links and for the gathering failed, the server answers again and the organizer presses "Try again"
- **THEN** the footer shows the legal links again

#### Scenario: Another page during a retry
- **WHEN** "Try again" on that notice runs, the organizer opens another page and its critical data have no answer 1 second after that press
- **THEN** the main area shows the skeleton of the other page

### Requirement: Shortest time of a skeleton
A skeleton that has appeared SHALL stay for at least 500 milliseconds, also when it returns after the content of its area. The content or the failure SHALL then replace it without a transition.

#### Scenario: Answer right after the skeleton appeared
- **WHEN** the responses of a gathering arrive 100 milliseconds after their skeleton appeared
- **THEN** the skeleton stays until 500 milliseconds after it appeared and the responses then replace it

#### Scenario: Skeleton after the content
- **WHEN** the section of the invitations shows its content, a reload shows that the gathering is in a project now and the line-up arrives right after the skeleton appeared
- **THEN** the skeleton stays until 500 milliseconds after it appeared

### Requirement: Data of a link before the press
The client SHALL request the data of the page behind a link of the client when the pointer rests on the link or a finger touches it. A press SHALL use these requests and SHALL still start its own clock. When the page behind the link holds a form, the form SHALL open with the values that the press loaded.

#### Scenario: Pointer rests on a link
- **WHEN** an organizer rests the pointer on a gathering in the gathering list without a press
- **THEN** the request for that gathering goes out and the gathering list stays

#### Scenario: Press while the data load
- **WHEN** the organizer then presses the link, the gathering has answered and the responses arrive before 1 second after the press
- **THEN** the page appears in one step with its responses, and no request went out twice

### Requirement: Open page before the press
A request that went out for a link before its press SHALL leave the open page as it is until the next navigation, also one that the client starts on its own, or the next press on "Try again". Until then its failure SHALL show nothing, an answer with status 401 SHALL not lead to the sign-in page, and the open page SHALL keep its content, its input and its alerts. A value that was saved while such a request ran SHALL stay, also when the request answers after the save.

#### Scenario: Request before the press failed
- **WHEN** the request that went out before the press failed and the organizer then presses the link
- **THEN** the request goes out again and the page shows its answer

#### Scenario: Request before the press fails on an open form
- **WHEN** an organizer has changed a field of a settings form, rests the pointer on "Cancel" without a press and the request for the settings fails
- **THEN** the form stays with the changed field and no failure shows

#### Scenario: Session ended before the press
- **WHEN** the session has ended and an organizer with a changed field in a settings form rests the pointer on "Cancel" without a press
- **THEN** the form stays with the changed field
- **AND** a press on "Cancel" leads to the sign-in page

#### Scenario: Save while the request runs
- **WHEN** the organizer rests the pointer on "Cancel", saves the form and the request for the settings answers after that with the old value
- **THEN** the client keeps the saved value

#### Scenario: Request before the press for data that failed
- **WHEN** a list of the open page shows its alert and the organizer rests the pointer on a link whose page needs the same data
- **THEN** the alert with "Try again" stays while the request runs

### Requirement: Request of a link after a press
After a navigation, also one that the client starts on its own, or a press on "Try again", a request that went out for a link before SHALL count as any other request, also when nobody pressed its link. An answer with status 401 SHALL lead to the sign-in page, and a failure can show on the open page. That an input in an open form is lost in rare cases is a known limit.

#### Scenario: Press on the same page with another search
- **WHEN** a link to the page that shows has another search, its request for the session still runs, the organizer presses the link and the request answers with status 401
- **THEN** the sign-in page shows

#### Scenario: Second press while the page still loads
- **WHEN** an organizer has pressed a link to the member list, which still loads, then presses a link to it with another search whose request for the session already runs, and the request answers with status 401
- **THEN** the sign-in page shows

#### Scenario: Request of another link after a press
- **WHEN** the request for the gathering list went out for a link on the member list, the organizer then presses "Settings", whose page still loads, and the request for the gathering list answers with status 401
- **THEN** the sign-in page shows

#### Scenario: Request of a link after "Try again"
- **WHEN** the request for the gathering list went out for a link on a page with a failed section, the organizer then presses "Try again" and the request for the gathering list answers with status 401
- **THEN** the sign-in page shows

### Requirement: No silent retry
A request that loads data SHALL fail at its first failure and SHALL not repeat on its own before the failure shows. While the browser reports that the device is offline, such a request SHALL still go out and fail at once. Two requests are exceptions and SHALL repeat up to three times when they fail. The one for the interface texts SHALL also wait for the connection, because the client can show no page without them. The one for the legal links repeats, because no page shows that it failed.

#### Scenario: No answer
- **WHEN** an organizer opens a gathering and the request for its responses fails without an answer
- **THEN** the failure of the responses shows after one request

#### Scenario: Device offline
- **WHEN** the browser reports that the device is offline and an organizer opens a gathering whose data the client does not hold
- **THEN** the notice of "Page that does not load" shows and no skeleton waits for the connection

#### Scenario: Legal links without an answer
- **WHEN** the request for the legal links gets no answer once and the server then answers
- **THEN** the footer shows the legal links without a press

### Requirement: One request after a failure
A page that opens after a request for its data failed since the press SHALL not send that request again on its own, also when it shows older data.

#### Scenario: Older data fail to load again
- **WHEN** the client holds older data of a page, an organizer presses its link and the request for these data fails
- **THEN** the page shows the older data after one request

### Requirement: Refused section while the sections fail to load
When the server refuses the section of a member and the form shows the notice of sections that failed to load, the error of the section SHALL stand below that notice and SHALL have the focus. This SHALL also hold when the sections fail while the save runs or after the refusal. While the sections still load after a refusal, the error SHALL stand without the select.

#### Scenario: Section refused without a list
- **WHEN** an organizer saves a member with a section that was deleted meanwhile, the server refuses it and the form shows no sections because they failed to load
- **THEN** the field "Section" shows "Try again" and "This section no longer exists. Choose another one.", in German "Dieses Register gibt es nicht mehr. Wähle ein anderes.", and this error has the focus

#### Scenario: Sections fail during the save
- **WHEN** an organizer presses "Save" while the sections still load, the sections then fail to load and the server refuses the section
- **THEN** the error of the section stands below "Try again" and has the focus

#### Scenario: Sections fail after the refusal
- **WHEN** the server refuses the section while the sections still load, and the sections then fail to load
- **THEN** the error of the section keeps the focus below "Try again"

### Requirement: Saved response whose overview does not load again
When a response is saved and the data of the invitation then fail to load again, the page SHALL show the answer of the server to the save. When several saves are answered in the order in which they were sent, the answer to the last one SHALL stay. The next page that uses these data SHALL load them again.

#### Scenario: Two saves without a reload
- **WHEN** two saves of a response succeed, their answers arrive in the order of the saves and no reload succeeds
- **THEN** the page shows the later response

#### Scenario: Gathering after the save
- **WHEN** an organizer saves a response, the overview does not load again and the organizer opens the gathering
- **THEN** the overview loads again

### Requirement: Content stays after a failed reload
When data that already show load again and that load ends without an answer or with a status other than 200, 401 and 404, a page or an area that uses them SHALL keep its content. A list that already shows an alert in its place after such a failure SHALL keep doing so. That alert SHALL stay while "Try again" runs.

#### Scenario: Responses fail to load again
- **WHEN** the page of a gathering shows its responses, they load again and the server answers with status 500
- **THEN** the page still shows the responses

#### Scenario: Address that shows is opened again
- **WHEN** the step "Check the invitation" shows, a navigation leads to the same address and the gathering or the project fails to load again
- **THEN** the step stays and no error page shows

#### Scenario: List with an alert
- **WHEN** the list of members shows, it loads again and the server answers with status 500
- **THEN** the alert "Adunata did not answer. Try again in a moment." stands in place of the list

#### Scenario: Retry of a list
- **WHEN** the organizer presses "Try again" in that alert and the request has no answer yet
- **THEN** the alert stays and its button is locked

### Requirement: Shape of a skeleton
A skeleton SHALL have the shape of the content it stands for: the same cards, and each bar with the line height of the text it stands for. On a visit after the first on a device, the cards that lie in the window SHALL not move when the data arrive.

#### Scenario: Cards stay in place
- **WHEN** an organizer has opened an open gathering without a project and with pending members before, opens it again in a new session of the browser at 1280 px and at 390 px and the responses arrive after their skeleton
- **THEN** the card of the summary, the staffing block and the search field have the same top edge before and after, within 1 px

### Requirement: Pulse of a skeleton
All skeletons of a page SHALL pulse together, also one that appears later. One pulse SHALL take 1.8 seconds and lower the opacity to 45 percent.

#### Scenario: Skeleton that appears later
- **WHEN** two skeletons of a page appeared at different times
- **THEN** both have the same opacity at any moment

### Requirement: Skeleton without motion
While the operating system asks for reduced motion, a skeleton SHALL stand still and show the word "Loading …", in German "Lädt …", in a free place at its upper right edge. The word SHALL take no room and cover no bar. Without reduced motion the word SHALL not show.

#### Scenario: Reduced motion
- **WHEN** the operating system asks for reduced motion and the skeleton of the responses shows at 1280 px and at 390 px
- **THEN** no bar changes its opacity, "Loading …" stands at the upper right edge and overlaps no bar, and the bars stand where they stand without the word

### Requirement: Skeleton under forced colours
With forced colours the bars of a skeleton SHALL stay visible against the page and the cards.

#### Scenario: Forced colours
- **WHEN** forced colours are on and a skeleton shows
- **THEN** each bar has the colour `GrayText`

### Requirement: Remembered shape
The device SHALL remember from the last load what a skeleton cannot know: the number of sections, whether projects exist and the size of the last line-up. The record SHALL hold only these three values and never a name, an id or an address. A missing or invalid record SHALL count as a first visit, on which the content may move.

#### Scenario: Sections known
- **WHEN** the device has loaded the responses of a gathering of an ensemble with 4 sections and an organizer opens a gathering whose responses are missing after 1 second
- **THEN** the skeleton holds a staffing block with 4 rows

#### Scenario: First visit
- **WHEN** the device holds no record, or one that is no valid record, and the skeleton of the responses shows
- **THEN** it holds no staffing block and the page works as usual

#### Scenario: Nothing personal
- **WHEN** an organizer has opened a gathering in a project with invited members
- **THEN** the record in the local storage holds two numbers and one yes or no value and nothing else

#### Scenario: Project of a cancelled gathering
- **WHEN** an organizer has opened a cancelled gathering in a project and the line-up has no answer
- **THEN** the record says that projects exist

### Requirement: States of an area
An area is a part of a page that has a heading and may fail on its own. It SHALL show exactly one of its skeleton, its content, its empty state or its failure. An empty state SHALL show only after an answer. The other areas SHALL stay usable while one loads or has failed. An area that only some records have SHALL show nothing until an answer says that the record has it, or until its data fail.

#### Scenario: One area fails
- **WHEN** the responses of a gathering fail and its invitations load
- **THEN** the responses show their failure, and the section of the invitations shows its content

#### Scenario: Area that only some records have
- **WHEN** an organizer opens the invitation of a member to a gathering in a project and the request for the line-up fails
- **THEN** the page stays usable and the section "This gathering", in German "Dieses Treffen", shows the failure with "Try again", which loads only the line-up

### Requirement: Failure of an area
A failed area SHALL show in its place the text "Adunata did not answer. Try again in a moment.", in German "Adunata hat nicht geantwortet. Versuch es in einem Moment noch einmal.", with "Try again", in German "Erneut versuchen", which loads only this area. The failure SHALL stay while the retry runs, and no skeleton SHALL come back. The focus after the retry follows "Focus after a successful retry of a part" and "Focus after a retry that fails again".

#### Scenario: Retry runs
- **WHEN** an organizer presses "Try again" in a failed area and the request has no answer after 1 second
- **THEN** the failure still stands, "Try again" is locked and no skeleton shows

#### Scenario: Retry works
- **WHEN** that request then succeeds
- **THEN** the content stands in place of the failure and the heading of the area has the focus

#### Scenario: Retry fails
- **WHEN** that request then fails
- **THEN** the failure stands and "Try again" is enabled and has the focus

#### Scenario: Two failed areas
- **WHEN** two areas of a page failed and an organizer presses "Try again" in one of them
- **THEN** only the requests of that area go out and the failure of the other area stays

### Requirement: Failure of an area for a screen reader
The failure of an area SHALL appear in a region with `role="alert"` that stood on the page before the text. The name of the area SHALL precede the text for a screen reader only. The region SHALL hold neither the button nor the skeleton.

#### Scenario: Name before the text
- **WHEN** the responses of a gathering fail
- **THEN** the region with `role="alert"` reads "Responses: Adunata did not answer. Try again in a moment.", in German "Rückmeldungen: Adunata hat nicht geantwortet. Versuch es in einem Moment noch einmal.", and the visible text has no name in front

#### Scenario: Section that needs its own data
- **WHEN** the gatherings fail on the page of a member in a project
- **THEN** the region with `role="alert"` reads "Link to the project: Adunata did not answer. Try again in a moment."

#### Scenario: Area failed before the page appeared
- **WHEN** the responses fail 0.2 seconds after the press and the gathering answers after 0.5 seconds
- **THEN** the region with `role="alert"` is empty when the page appears and receives the text afterwards

### Requirement: Announcement of the loading
One region with `role="status"` SHALL exist from the start and stay the same element when the page changes. From 1 second after the press it SHALL say "The page is loading.", in German "Die Seite lädt.", while the skeleton of a page stands and "Part of the page is still loading.", in German "Ein Teil der Seite lädt noch.", while only areas are missing. Skeletons SHALL be hidden from assistive technology.

#### Scenario: Fast page
- **WHEN** all data of a page arrive before 1 second after the press
- **THEN** the region stays empty

#### Scenario: Page, then area
- **WHEN** a gathering answers after 2 seconds and its responses are still missing
- **THEN** the region says "The page is loading." and then "Part of the page is still loading."

#### Scenario: Skeleton in the accessibility tree
- **WHEN** a skeleton shows
- **THEN** neither its bars nor the word "Loading …" are in the accessibility tree

### Requirement: Announcement of the end of the loading
Once the last missing area has arrived, the region SHALL say "Everything is loaded.", in German "Alles ist geladen.", but only after it said that the page or a part of it loads. It SHALL not say so when an area failed, on the notice of "Page that does not load", on the page for a missing record and on the page for an invalid link. Opening another page SHALL empty the region. A return to the page that still shows SHALL let the region speak for that page again.

#### Scenario: Last area arrives
- **WHEN** the region said "Part of the page is still loading." and the last missing area arrives
- **THEN** it says "Everything is loaded."

#### Scenario: Page ends in an error
- **WHEN** the region said "The page is loading." and the critical data then fail
- **THEN** the notice of "Page that does not load" shows and the region is empty

#### Scenario: One area fails
- **WHEN** the region said "Part of the page is still loading.", one area arrives and the other one fails
- **THEN** the region does not say "Everything is loaded."

#### Scenario: Return before the other page appeared
- **WHEN** an area of a gathering is missing, the organizer presses "Members" and goes back before that page appeared
- **THEN** the region says "Part of the page is still loading." again and "Everything is loaded." once the area has arrived

### Requirement: Focus while a page loads
When the skeleton of a page appears and the pressed link is gone, the focus SHALL go to the main area, which shows no outline and is focusable only until the focus leaves it. A control that is still on the page SHALL keep the focus. Once the title is there, it SHALL take the focus as after any change of the page. An area that arrives later SHALL never move the focus. The first page of a visit SHALL move no focus.

#### Scenario: Pressed link is gone
- **WHEN** an organizer presses a gathering in the gathering list and the skeleton of its page appears
- **THEN** the main area has the focus
- **AND** once the gathering answers, its title has the focus

#### Scenario: Area arrives later
- **WHEN** the title has the focus, the organizer moves it to "Edit gathering", in German "Treffen bearbeiten", and the responses arrive
- **THEN** "Edit gathering" still has the focus

## MODIFIED Requirements

### Requirement: Motion
Motion SHALL only answer an action of the person, such as opening a menu or expanding a block. Nothing SHALL move when a page loads or scrolls, except the pulse of a skeleton and the turn of a spinner while they wait. The change from a skeleton to the content SHALL have no transition. While the operating system asks for reduced motion, no block SHALL animate, and whatever the motion showed SHALL still be readable.

#### Scenario: Page load
- **WHEN** a page appears
- **THEN** no section fades, slides or scales in, also when it replaces a skeleton

#### Scenario: Reduced motion
- **WHEN** the operating system asks for reduced motion and someone opens the account menu
- **THEN** the menu appears without an animation

### Requirement: Frame by session
A page of the organizer area SHALL get the frame of the organizer area only with a valid session. Without one, every page SHALL stand in the narrow frame. A page outside the organizer area SHALL stand in the narrow frame with a session too. An unknown address SHALL stand in the frame of the organizer area with a valid session.

#### Scenario: Personal link with a session
- **WHEN** a signed-in organizer opens a personal link at 1280 px
- **THEN** the page stands in the narrow frame in the middle, and its header shows the link "To the gatherings", in German "Zu den Treffen", and neither navigation nor account menu

#### Scenario: Session does not load
- **WHEN** someone opens `/members` for the first time while the server does not answer
- **THEN** the error page stands in the narrow frame in the middle
- **AND** it keeps that frame when a later request for the session succeeds while the error page still shows

#### Scenario: Later check of the session fails
- **WHEN** a signed-in organizer changes to another page of the organizer area and the request that checks the session again fails within 1 second after the press, without an answer or with an answer that reports an error of the server
- **THEN** the error page stands in the frame of the organizer area, and navigation and account menu stay
- **AND** when "Try again" fails too, header or sidebar, main area and footer stay the same elements

#### Scenario: Session ended while a personal link failed to load
- **WHEN** a personal link fails to load for a signed-in organizer, the session ends meanwhile and the organizer chooses "Try again"
- **THEN** the client notices the end of the session and leads to the sign-in page

#### Scenario: Unknown address without an answer
- **WHEN** someone opens an address that no page has and every request for the session fails
- **THEN** the page shows the heading "This page does not exist" and the link "To the sign-in" in the narrow frame, and the frame stays

#### Scenario: Unknown address
- **WHEN** someone opens `/no/such/page`, `/gatherings/5/no-such-page` or `/sign-in/no-such-page`, once with and once without a valid session
- **THEN** the page shows the heading "This page does not exist" in the frame of the organizer area with a session and in the narrow frame without one, and the address stays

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

#### Scenario: Skeleton of a page
- **WHEN** an organizer opens the page of a gathering from the gathering list and the request for that gathering has no answer after 1 second
- **THEN** the breadcrumbs above the skeleton show only the link "Gatherings", also when the name of the gathering is known from an earlier visit

#### Scenario: Shown page fails later
- **WHEN** the form of a gathering shows, its data loads again and the server answers with status 500
- **THEN** the form stays with everything the organizer entered, and the breadcrumbs keep all their steps

#### Scenario: Session does not load
- **WHEN** a signed-in organizer opens the form of a member from the gathering list and the request that checks the session again fails within 1 second after the press
- **THEN** the error page in the frame of the organizer area shows the link "Members" as the only step
