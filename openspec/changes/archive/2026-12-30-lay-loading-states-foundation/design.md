# Design

## Context

- The generated queries answer every status as a success. `dataOf` in `client/src/lib/dataOf.ts` throws in the component for a status other than 200 and 401 and returns `undefined` both while a query loads and after a 401. A request without an answer leaves `data` undefined too, so the page stays blank there.
- `createQueryClient` in `client/src/lib/queryClient.ts` sets only `staleTime`. The router in `client/src/router.ts` has no pending component and does not preload.
- The loader of `client/src/routes/_organizer/gatherings/$gatheringId/route.tsx` loads the gathering for all pages below it. The page `index.tsx` has no loader, so `Overview`, `InvitationActions`, `TakenOutList` and `DeleteGathering` request their data only after they mount.
- `LoadFailed` with `useRetry` already holds the rules for the focus after "Try again". `overviewStore.ts` already keeps search, filters and sorting outside of the component.
- The router (1.171) offers a skeleton for the first match that is not loaded yet. When that match has no pending component, it offers none at all, also not for a route below. It counts `pendingMs` from the start of the navigation. For a match marked invalid it uses no delay.

## Goals / Non-Goals

**Goals:**

- One set of blocks that #710 applies to the other pages without a change to the blocks.
- The other pages keep their look and their notices. What changes for them are the shared defaults.

**Non-Goals:**

- Skeletons and areas of other pages (#710), the notice above content whose reload failed and the page for a missing record (#711), the spinner in a button (#712) and a time limit for requests.

## Decisions

### Settled by the issue

The times, texts, table of areas, order of the skeleton, focus rules, defaults of the query library and `defaultGcTime` of 0 are those of the issue. The issue also asks for the shadcn component `skeleton` and for reusing `alert` and `button`.

### Shared query function through Orval

`client/orval.config.ts` sets `override.query.queryOptions` to one function. Orval then passes the options of every generated query through it. The function wraps `queryFn` and throws `The API answered with status {status}` for every status except 200, 401 and 404. The answers 200, 401 and 404 stay successes, so `onExpiredSession` keeps working. The function lies in `client/src/api/` beside `generated/`, because generated code may not import from the levels above it.

A mutator for the fetch call was rejected, because it would also throw for the refusals of a write. Wrapping in each loader and component was rejected, because one forgotten place would put a failed answer back into the cache.

### One type for a source

`client/src/lib/` gets the type `Source<T>` with the cases `loading`, `failed` and `loaded`, where `loaded` holds the data and whether they are out of date, and a function that reads it from a query. Status 401 counts as `loading`, because the sign-in page follows. Status 404 counts as `failed`.

|Query|Source|
|-|-|
|No data yet, or 401|`loading`|
|Data with status 200|`loaded`|
|Data with status 200 and a failed reload|`loaded`, out of date|
|No data and an error, or 404|`failed`|

`dataOf(query.data)` goes from every component. Components of pages without areas read the data through one helper on the query that throws for `failed`. Otherwise a first load that fails without a loader would now stay silent instead of showing the error page. A form that already takes input is the exception, because the error page would drop that input. When the sections fail in `MemberForm.tsx`, `FieldFailed` stands in place of the field and the form stays. It holds the name of the field and `LoadFailed`. When the server refuses the section meanwhile, its error stands below that notice and takes the focus, because no select is there that could. The select stands only once the sections are there. A select that shows while they load would take the focus along when they fail. When the projects fail in `GatheringForm.tsx`, `ProjectsField` stays and holds `LoadFailed` in place of its checkboxes, because a refused project may already show its error there. A list that shows keeps its checkboxes when it fails to load again. Two lists give way to the notice. One is the list beside a refused project, because it may still offer the project that the server no longer knows. The other is an older list that fails to load again as the form opens and lacks the project the form was opened from. Taking it as the answer would save the gathering without that project. A second group with the same name would confuse a screen reader, and the error would lose its focus. The choice of members to invite uses it for the projects of its preselection too. Without it a field would be missing without a word, because no request repeats on its own. Loaders check an answer with a helper of their own. `failedToLoad` keeps its meaning for the lists that show `LoadFailed` today, so a list whose reload failed still shows its alert.

A page that showed the error page after a reload with status 500 now keeps its content, as it already does when no answer comes. After a saved response the page of an invitation then shows the answer of the server to the save, as the public page does, so its status never contradicts the notice. Both pages share `reloadAfterSave` for this. It writes the answer with the time at which it arrived and only over data that are older. Of several answers that arrive in the order of their saves, the last one therefore stays. The client does not track the order in which saves were sent, see [Risks / Trade-offs](#risks--trade-offs). The data stay out of date after that, because the client does not compute the totals of the overview itself. The next page that needs them loads them again. #711 adds the notice about it.

### Defaults of the query client

`retry: false`, `networkMode: 'always'`, `refetchOnReconnect: true` and a function each for `retryOnMount` and `refetchOnMount`. `refetchOnReconnect` is needed, because the library turns the reload after a reconnection off as soon as `networkMode` is `'always'`. `retryOnMount` is true for a query that failed before the press that opened the page and false for one that failed since. A plain `false` would leave a page whose data no loader requests, such as the list of members, on its old failure after a new navigation. `retryOnMount` covers only a query without data. `refetchOnMount` holds the same rule for data whose reload failed. Otherwise the component would send a second request right after the one of the loader failed.

### Defaults of the router

|Option|Value|Reason|
|-|-|-|
|`defaultPreload`|`'intent'`|Pointer and finger, as the issue asks|
|`defaultPreloadStaleTime`|0|The query library alone decides whether data are fresh|
|`defaultPreloadGcTime`|0|The router keeps no page that nobody opened, because the query library holds the data|
|`defaultStaleReloadMode`|`'blocking'`|The router counts a finished preload as a loaded page and would show it while its loader still runs|
|`defaultGcTime`|0|A later visit would otherwise render nothing|
|`defaultPendingMs`|1030|Slightly above the wait of the loader, so no skeleton flashes|
|`defaultPendingMinMs`|500|Shortest time of a skeleton|

### Clock and loader

A module in `client/src/lib/` holds the clock. The router starts it when a navigation changes the path, and "Try again" on the error page starts it too. A navigation to the same path, such as the one of `useArrivalNotice`, does not. Neither does a redirect of a loader, which the router recognises because it replaces the entry of the history that still loads. A press on the same page with another search leaves the clock as it is, because the shown page does not change. A preload does not touch the clock. A second press on the page that still loads does not start it again either, because the person has waited since the first press.

One function starts all requests of a page at once, waits for the critical ones, rejects with the first critical failure and then waits for the secondary ones until 1 second on the clock. A secondary failure never rejects. A preload waits in the same way, because the router can hand a loader that still runs to the press. When a press comes while the loader waits, the second counts from that press.

The router counts a finished preload as a loaded match, whatever `defaultPreloadGcTime` says, and would show the page while its loader still runs behind it. A form would then take outdated values, and saving it would overwrite newer ones. All loaders therefore block. The member list also loads again when only its filter changes. Its loader starts that reload and returns, so the filter does not wait.

The check of the session in `_organizer/route.tsx` stays before the loaders, because no request for data should go out for a visitor without a session. Its time counts on the same clock. When the client already knows a session, the check holds a navigation only until 1 second after the press. The page then goes on, so its skeleton can appear, and a later answer with status 401 leads to the sign-in page as for any request. When the check fails after that second, the page shows and stays, because good data survive a failed reload everywhere, and the session that the client knows is such data. Each request for data checks the session on the server anyway, and the next press checks it again. An error page that replaces a page already in use was rejected. A preload and a visit without a known session wait for the answer. A navigation to the address that shows already, such as the one of `useArrivalNotice`, does not wait at all. One that changes only the search, such as a new press on "Members", waits, but a failure of the check does not replace the page. A redirect of a loader more than 1 second after the press opens another page, so the check does not hold it back.

The router runs the loader again when the address that shows is opened once more. `_organizer/route.tsx` then hands the loaders a query client that answers with the data in the cache when a request fails, so the page keeps its content. It covers every page of the organizers, and no loader needs a rule of its own. The first opening of a page still fails with its critical data.

### Failure of a preload

A preload can load data again that the open page shows, such as the settings behind the link "Cancel" of a settings form. Its failure would turn a list into its alert and drop the input of a form. `_organizer/route.tsx` therefore hands the loaders of a preload a query client that shares the cache and puts the shown data back when such a request fails. The data then count as stale, so the press loads them again. A request that the open page started itself keeps its failure, and so does one that still runs at the next navigation or press on "Try again". A value that was saved while the request ran stays too, so the client puts back the newest data and not those from before the request. A save that outdates the data while the request runs keeps them out of date, because the answer may come from before the save. Before a press the client cancels such a request. A save that writes its answer into the cache cancels the running requests for the same data first.

An answer with status 401 to such a request changes nothing before the press either. The sign-in page would otherwise take the input of an open form from a person who only moved the pointer. The press asks again and leads to the sign-in page. Turning the preload off for such links was rejected, because each new link would need that decision.

One rule ends this protection. It holds until the next navigation or the next press on "Try again". A navigation counts also when it changes only the search, comes while a page still loads or is started by the client on its own, such as the load after a retry of the error page. After that no request that already runs is protected. Its failure shows as the failure of any other request, and an answer with status 401 leads to the sign-in page. The client counts presses in one number, and a preload compares the number of its start with the current one. The router counts every navigation, and `useRetry` counts every "Try again".

The rule has two known limits. After a press, a request for a link that nobody pressed can also show its failure or lead to the sign-in page. In rare cases an input in an open form is lost. The second limit concerns a pressed page that still loads. When the pointer rests on another link after the press, the preload of that link can be the first to ask for data that the pressed page needs later. The pressed page then shares a protected request. If the session has ended, it shows a failure instead of the sign-in page, and its "Try again" leads there. Both are accepted. A rule that finds out which requests the pressed page uses was rejected, because the router hands over running loaders and pages share requests, so each version of it left another case open.

### Session and interface texts

The check of the session fails for status 404 too. A session has no record that could be missing, and the cached answer would leave "Try again" without effect for a minute.

The request for the interface texts keeps three more attempts and waits for a connection. Without the texts the client can show no page, and its notice offers no retry. The request for the legal links keeps three more attempts too. The footer shows no failure, because a visitor could not tell what is missing, so nobody could ask for another attempt.

### Each page below a gathering loads the gathering

The loader of `$gatheringId/route.tsx` moves into a function `loadGathering` that the five pages below it call, as `loadProject` does for projects, and the file goes. It keeps the redirect to the gathering list for status 404. As long as the parent route has a loader and no pending component, the router shows no skeleton for the page below it. A pending component on the parent was rejected, because it would blank the other four pages after 1 second, which have no skeleton before #710.

### Secondary data of the page of a gathering

Before the gathering is there, nobody knows whether it is in a project. The loader therefore starts the overview, the invitations, the members, the line-up at the gathering, the sections and the settings at once. When the gathering is there, the loader waits only for what it needs.

|Gathering|Waits for|
|-|-|
|Every|Overview|
|Open, in no project|Invitations and members|
|Open, in a project|Invitations, line-up at the gathering and sections|
|With times|Settings, for the time zone, with `settingsUntilFailure`|

The cost is one or two requests that the page does not use. Guessing from the cached gathering list was rejected, because a wrong guess lets a skeleton appear before 1 second. Failures of data that the gathering does not need stay without effect. If the time zone is still missing when the head appears, the line of the times keeps its height empty. A failed load of the settings keeps today's fallback.

Two other pages also have data that decide only about one section, namely the line-up on the page of an invitation and the gatherings on the page of a member in a project. When these fail, the page keeps its content and its input, and the section shows its heading with the failure and "Try again", which loads only these data. A region with `role="alert"` announces the failure with the name of the section, as in every area. While they load for the first time, nothing stands there, because the section may not belong to the member and a skeleton would then announce something that never comes.

### Alerts outside of an area

Lists and sections that are no area yet show their own alert when their data fail. A new load of a query without data resets it to loading, which would take the alert and its button away until the answer. The hook `useFailedToLoad` therefore counts such a query as failed when it has failed since the press that opened the page. The alert stays while "Try again" runs and also when a preload loads the same data. A failure from before that press does not count. The page to invite members to a project keeps its own alert in the same way, because its loader ignores a failure of the gatherings and redirects only after an answer. When the gatherings first answer after such a failure and none takes responses, the page itself leads to the page of the project. It does so only while it is still the current page, so a link that the organizer pressed meanwhile leads to its own page. A later reload does not redirect, because the step "Check" stays when the gatherings stop taking responses.

A cancelled or ended gathering offers nothing in the section of the invitations today, so its section needs no data and shows no skeleton.

### Area

One component in `client/src/components/` takes a name, a source, a skeleton, the retry, the id of the heading for the focus and the content. It builds on `LoadFailed`, `useRetry`, `Alert` and `Button`. It remembers a failure until data arrive, because the library turns a failed query back to loading during a retry.

- The loader guarantees that no area mounts before 1 second without its data, so the area has no state for "waiting".
- The 500 milliseconds count from the moment at which a skeleton first stood in this place. The skeleton of the page and the one of the responses that follows it count as one. When an area needs further data after it showed its content, its skeleton returns and the time starts again.
- The region with `role="alert"` mounts empty and receives the text after that. An area that failed before the page appeared would otherwise not be announced. The component `AlertRegion` does this, also for a field that fails in a form. While it is empty, it is hidden from sight only, because `display: none` would take it away from a screen reader too.
- An area whose heading comes with its data gets a heading for its failure.

`LoadFailed` keeps its use on the other pages.

### Leaving the error page during a retry

"Try again" on the error page turns skeletons off while the page behind the notice loads. When the organizer has opened another page in the meantime, the retry ends without that step, so the other page keeps its clock and its skeleton.

### The page of one gathering

- The heading of the summary, `overview-answered`, gets an id and `tabIndex` -1 as the target of the focus.
- `Overview` splits into the area and its content. The content keeps reading `overviewStore`.
- `InvitationActions` finds out from the invitations whether nobody is invited. Both endpoints build their entries with the same function `entries_of`, so the counts agree, also after a member was taken out. The question to cancel still reads the overview, if it is there, for its exact sentence.
- The notices after a navigation stay outside of the area, because they take the focus on arrival.
- An open question keeps its text, as `user-interface` says.
- When the deletion has succeeded, the page at once cancels the requests of the gathering and stops its queries until the list opens. It does not wait for the sign of the deletion first, because an answer with status 404 could arrive meanwhile. The members and the sections belong to other pages too, so their requests go on, and the section of the invitations shows a failure of them after the deletion as still loading. The areas then keep what they showed.

### Skeleton

`skeleton` comes from the command line tool of shadcn. A token for its colour and the keyframes live in `client/src/index.css`. All pulses share one start time on the timeline of the document, which keeps them in step without a timer. Bars take the text classes of the content they stand for. The staffing block follows the fold that `staffingStorage` remembers and otherwise the same limit of sections as `Staffing`.

### Announcements and focus

One region with `role="status"` lives in `RootLayout`, outside of both frames, so it survives a change of the frame. Skeletons register with a small module that decides the text. Each one names the path of its page, and the region speaks only for the path that is open. Emptying the module on each press was rejected, because a skeleton that still stands after a return would not register again. `RouteError`, `NotFound` and `InvalidLink` empty it. After a failure of an area nothing announces the end, also not after a later retry, because the focus then moves to the heading.

The focus on the main area reuses the function behind the skip link, which also releases the main area again.

### Breadcrumbs

`useBreadcrumbs` treats a page as shown once its match is in the state of the router. A skeleton puts it there too early, so the hook also asks whether the match is still pending.

### Retry on the error page

`RouteError` resets every failed query and invalidates the router. An invalid match would show its skeleton at once, and a reset would drop good data whose reload failed. It therefore first loads the failed queries again while the notice stands, keeps data that are there and only then lets the router load, without marking the matches invalid. `router.load()` does that. A failed retry gives a query a new error, while the notice keeps the old one. The notice therefore remembers the queries that caused it, so that each further press loads them again. These are the queries that hold the error of the page. When none holds it, a record with status 404 caused the notice, so the notice remembers every such answer in the cache. A record that was missing on an earlier page therefore does not hold back a page that failed for another reason. The failed match is invalid already, so it counts as valid again before the load. The retry also loads failed data of the frame, such as the legal links, and does not wait for them, because they do not decide whether the page shows. The loader may then still wait for secondary data for longer than `defaultPendingMs`, so no skeleton may show during this load. It is allowed again as soon as the person opens another page.

### Remembered shape

A Zustand store with `persist` through `browserStorage` in `client/src/hooks/`, under the key `adunata.skeleton-shape`, with `followOtherTabs`, as `orderStore.ts` does it. It holds the number of sections, whether projects exist and the size of the last line-up. It stays after signing out, because it describes the device and holds no personal data.

The page of a gathering writes what its answers prove, which is the number of sections, the size of the line-up at a gathering in a project and that projects exist when the gathering is in one. #710 adds the pages that know the rest and reads the two values that this page does not use.

### Prototype and code

The prototype behind the issue also changes empty states, adds a spinner and shows a notice for old data. These belong to other issues and stay out. Its page keeps today's elements where the two differ.

### Architecture documentation and records

- [Section 8](../../../../docs/arc42/08-cross-cutting-concepts.md#user-interface) gets a subsection on the state of a source of data: the type with its three cases, critical and secondary data, who waits for what and why a failed answer never replaces good data. The sentence in "State of the client" that the table does not cover whether a request runs links to it.
- [Section 5](../../../../docs/arc42/05-building-block-view.md#white-box-client) names the shared query function beside `api/generated`.
- [Section 12](../../../../docs/arc42/12-glossary.md) gets "Skeleton" and "Area of a page".

No decision needs a record, because section 8 holds the subject and no existing record changes.

## Risks / Trade-offs

- [Every query now throws for a failed answer] → The error text stays the same. The tests of the lists and of the error page cover the other pages.
- [A pointer that crosses a list sends requests] → The router waits 50 milliseconds, and data stay fresh for 10 seconds.
- [Tests look for the only element with `role="status"`] → The new region is always there. These tests have to name the region they mean.
- [The cards still move when failed mails or the button to notify members add a line to the summary] → The skeleton reserves only the line of "Remind members" for a gathering that takes reminders. The scenario covers this common case.
- [The cards move on a phone when the sentences about beds, cars and rides need another number of lines than the skeleton reserves] → Their length depends on the answers. The skeleton reserves two lines for beds and one line each for cars and rides. Texts whose words are known take their exact room in every language.
- [A request without an end keeps its skeleton] → Accepted by the issue.
- [An answer to an earlier save can replace that of a later one on the page of an invitation] → Accepted. It takes a second save from a newly opened form, an answer to the first save that arrives after the one to the second, and data of the invitation that then fail to load again. The page then shows the first response until the next successful load. The server is not affected. Tracking the order of the saves would be a mechanism of its own for this rare case.
- [Content that failed to reload shows without a word until #711] → It replaces an error page that threw away the content and the input of a form.
