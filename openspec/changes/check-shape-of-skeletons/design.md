# Design

## Context

`loading.e2e.ts` holds a request, measures the skeleton, releases the request and measures again. It knows its parts by position and selector, so it covers the summary, the staffing block and the search field and no other page can use it. `overview.e2e.ts` checks the arrangement of the two selects within their row, which stays as it is.

A scratch script measured the built client in Chromium with the data of `loading.e2e.ts`, at 1280 px and 390 px in both languages:

|Difference|Size|Why no test fails|
|-|-|-|
|The list of the content starts with the heading of a group, the skeleton with a card|First card 40 px lower|No test measures the list|
|`gap-2` between the chips of the skeleton, `gap-1.5` between the real ones|2 px from the filters on, at 390 px|The filters stand below the last measured part|
|The skeleton of the page draws a deadline and a description that the gathering lacks|72 px from the summary on|No test compares the skeleton of the page|

All other parts matched within 1 px. With a deadline and a description of one line the head matched too. The third difference is the other way round after this change: on a direct visit a gathering that has such lines moves the content down.

The tests of the skeletons run in Playwright, because only a browser computes a layout. They are no end-to-end tests in the strict sense: the test answers the requests of the page itself, so neither the API nor the database takes part. They live in `client/e2e/` and run with `pnpm run e2e`, because the project runs every Playwright test there.

## Goals / Non-Goals

**Goals:**

- A test of a new skeleton needs the data, the held request and one call.
- A failure names the part and both positions.

**Non-Goals:**

- Comparing colours, the width of bars or the inside of a part. A bar is no text, so these differ on purpose.
- Parts whose place depends on the number of rows, such as the download and the sections below the list.
- Line breaks of texts that the client does not know yet. Their length, the width of the window and the size of the text decide them. In German at a content width of 390 px a short section name and its sentence share one line, and the skeleton always draws two. The sentence depends on the answers, so the skeleton cannot know this.
- A gathering to which nobody is invited. The skeleton of the responses still shows there, because an empty state shows only after an answer.
- The number of rows that the chips of the filters take. Their bars have fixed widths, and the real chips hold texts of the catalog with numbers. They take as many rows with the data of the tests, but may not with another language or text size.
- Skeletons for other pages, which #815 to #819 bring.

## Decisions

### Parts carry the same `data-part` in skeleton and content

The skeletons already use `data-part` for four names. The content gets the same names. A marker survives a change of texts and classes, and a position in the page does not. Roles and labels are no alternative, because a skeleton is hidden from assistive technology. A page marks the parts itself. It passes the marker to a shared component such as `DayStrip` or wraps one such as `PageTitle`. A marker inside the shared component would also appear on pages and in forms that have no matching part.

Screenshots were the other candidate. Grey bars never equal text, so each image would need a tolerance that hides a shift of a few pixels.

### Playwright measures positions, and the integration tests check which lines show

Which lines a skeleton holds needs no layout. So `loading.integration.test.tsx` covers the cancelled gathering, the list that arrives first, the responses without groups and the actions of the summary. The function of the optional lines gets a unit test. Playwright covers only what needs positions. The tests of the head run in English only, because their texts are data of the gathering. Those of the responses run in both languages, because their labels come from the catalog.

### The helper compares the order and the top edges

`client/e2e/skeletonShape.ts` exports one function. It takes the page, the frame of the skeleton, a function that releases the request, a locator that shows once the content is there and optionally the names of the parts that come with the answer. It works in these steps:

1. Wait until the page has settled and read the visible parts in the main area.
2. Fail when there is no part or when a visible bar of the frame lies in no part. So nobody can add a bar without deciding which content it stands for.
3. Release the request, wait for the content and read the parts again.
4. Compare the names in their order, then the top edge of each part, within 1 px and measured from the start of the document.

The top edge is enough, because a part with a wrong height moves the next one. The last part has no next one, and its height depends on the number of rows.

For a skeleton that leaves lines out, the test names the parts that may come with the answer. The helper then expects exactly these as additional parts and compares the top edges only above the first of them. Everything below may move.

A name that occurs more than once counts with its first occurrence. A list and its groups have a number that the skeleton cannot know. The number of staffing rows keeps its test in `loading.integration.test.tsx`.

The helper measures all parts and not only those in the window. The 2 px at the filters lie below the window on a phone and would stay unnoticed. So the requirement no longer speaks of the window.

### The skeleton draws one group heading unless the list has no groups

The list is grouped by section or by status unless the organizer chooses otherwise for this gathering. `useOverviewView` tells that choice by the id of the gathering, which the skeleton needs for the gathering list too. Without groups the skeleton leaves the heading out.

### The skeleton of the page reads the gathering list

The gathering list answers with whole gatherings and their counts, and the loader of the page asks for it anyway. So the skeleton looks up its gathering there, next to `neighboursOf`, and needs no new request and no new memory on the device. Most visits come from the list, where the answer is already on the client.

- **Found.** The skeleton draws the optional lines that the gathering has: times, projects, cancelled, ended, deadline and description. It draws the place for the button to edit only when the page offers it. Known texts go into `SkeletonWords`, which holds the room of the real text, so a line break falls where it falls on the loaded page. `SkeletonWords` draws three bars, which stays the default. The description and the line of the projects ask for 40 through a prop, which is enough for a window, and the title and the place for 10. The text itself holds the room, so a longer one only lacks bars below the window, and bars beyond a shorter text are already cut off. The line of the times takes one line while the settings with the time zone are missing, as on the page.
- **Not found.** The skeleton draws links, place, title and day strip, with one line for each text. It leaves out the button to edit, because an ended or cancelled gathering has none. So the day strip of an open gathering moves down on a direct visit. Drawing the button as the usual case would be an exception that other pages copy.
- **The list arrives while the skeleton stands.** The skeleton takes over what the list tells. The content moves once either way, and this way it moves earlier.

One function tells which optional lines a gathering has, and one component renders them for the page and for the skeleton. For the skeleton it puts each line into `SkeletonWords`. So neither the conditions nor the texts exist twice and can drift. `GatheringTimes` shares its condition through `showsTimes` in `dayOrTime.ts`. The day strip of a known gathering also holds the room in the skeleton, because its height depends on the number of days.

The row of actions in the summary is an estimate. It shows when someone can be reminded or notified or when a mail failed, and only the overview tells that. The list counts pending members, and in the common case they can be reminded. So the skeleton shows the place of the row when the gathering still takes reminders and the list counts a pending member. Once the gathering itself has loaded, it decides about the reminders, because the list may be older. It is wrong when all pending members are inactive or have an inactive link, when only a notification is left or when only a mail failed. Never drawing the row would move the page for most open gatherings. The requirement names this estimate as the only one.

Alternatives:

- Room for a missing line on the loaded page leaves a gap that nobody can explain.
- Drawing the usual case, as today, promises lines that then vanish.
- Showing the gathering from the list instead of a skeleton would avoid the wait, but it shows data that may be out of date as if they were current, and it changes when a page appears. That is a question of its own.
- Moving the optional lines below the responses would avoid the jump, but the deadline belongs to the head.

### The skeleton focuses the main area without scrolling

The browser scrolls to an element that takes the focus, and the router scrolls to the top once the page has loaded. Together that is a jump down and back. `PageSkeleton` sets the window to the top before the browser paints and focuses the main area with `preventScroll`. The link to skip to the content still scrolls, because its purpose is to pass the header. So the scrolling moves from `focusMain` into `SkipLink`.

The helper measures from the start of the document and would not see this jump. So it also compares how far the window is scrolled before and after the data arrive.

## Architecture documentation

- Section 8, `Testing`: the row "End to end" already holds the checks that need a layout. It gains the comparison of a skeleton with its content and says that the test itself answers the requests there.
- Section 12, glossary: the entry "Skeleton" says that the content takes its place without moving. It gains the exception of a line that only the answer tells.

No decision needs a record. All of them concern tests or the inside of one page, and neither changes an existing record.

## Risks / Trade-offs

- A part that exists only in the content and carries no marker stays unnoticed, unless it moves a part below it → a new element between two parts moves the next one, so only an element at the end escapes.
- A wrapper around a shared component can change the layout → the comparison runs against the same page, and the existing Playwright tests of the page cover its look.
- The gathering changed since the list was loaded → the skeleton shows the older lines and the content moves once. The page itself shows only the new answer.
- Sentences in the summary and the staffing block depend on the answers and may break differently with other data → the scenarios fix the data of the tests, and the requirement allows the rest to move.
