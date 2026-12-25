# Design

## Context

The proposal states the problem. The page was measured in Chromium with the client of this branch, stubbed answers of the API, a section named 100 times the letter W and one pending member. The width of the page in px:

|Screen|Text|"More filters"|Today|Button fixed|Button and chip fixed|
|-|-|-|-|-|-|
|320 px|100 %|closed|1319|320|320|
|320 px|100 %|open|1319|1143|320|
|390 px|200 %|closed|2636|390|390|
|390 px|200 %|open|2636|2283|390|
|1280 px|100 %|none, the groups stand open|1451|1280|1280|

- The cause at 1280 px is the same button in the staffing block. Its column is 13rem wide (`--container-staffing-name`), and the text runs 1285 px wide out of the button and over the sentence and the boxes.
- The chip is wider than its line at 1280 px as well. It ends at 1271 px, which is past the edge of the content but still inside the screen.
- With button and chip fixed, two more places widen the page. With the filter of the section on, the count above the list makes it 1117 px wide on a screen of 320 px. Grouped by section, the heading of the group makes it 1783 px wide there and 1911 px on a screen of 1280 px. With all four fixed the page fits at every size in each of these states.
- The row of a member already wraps the name through `min-w-0` and `break-words`.

## Goals / Non-Goals

**Goals:**

- One rule for every place of the overview that names a section.
- Names whose words fit keep breaking only between words.

**Non-Goals:**

- The label "Sections" stands above its chips instead of beside their first line at 1280 px once the chips fill more than one line. This happens with 13 sections of ordinary names too, so it is no effect of a long name and stays as it is.
- Long titles, places, descriptions and search terms outside the count are not touched.
- The limit of 100 characters for a section name stays.

## Decisions

### Break with `wrap-anywhere`

The four places get the utility `wrap-anywhere`, which the client uses for long names everywhere else. It breaks inside a word only when the word does not fit on a line of its own. `break-words` does not help in the button and the chip. Both are flex containers, and with `break-words` the text keeps the width of its longest word as its minimum. `break-all` would break ordinary names inside a word, and cutting the name with an ellipsis contradicts the issue, which wants it whole.

The button in the staffing block keeps `hyphens-none`, so a break adds no hyphen that is not part of the name.

This needs no record and no change of `docs/arc42/`, because it is a detail of the layout that the capability `responses` describes.

### Let the button grow with its lines

The default size of a button sets a height of 2.75rem, which wins over the `h-auto` of the variant `link`. A name of several lines then runs out of the button and over the heading, the legend and the search field. The button gets `h-auto min-h-11 py-1` instead of `min-h-8`. The padding keeps the lines of neighbouring names and the focus outline apart. A name of one line is 2rem high with it, so its button keeps the height of 2.75rem.

This needs no record, because it is a detail of the layout.

### Cap the corners of every chip

The ends of a fully rounded chip grow with its height, so with several lines its edge cuts through the first and the last line. `chipClassName` gets `rounded-4xl` instead of `rounded-full`, which the theme resolves to 1.3rem. A chip of one line is 2.5rem high and stays fully rounded, so the rule holds for every chip of today. The radius rounds an end fully up to a height of 2.6rem. A chip of one line that becomes higher, through more padding or a larger font size in its classes, needs a larger radius. Enlarged text of the browser changes nothing, because height and radius are both in rem. The check mark of a chosen chip shrinks to a fifth of a rem beside a long name, so it gets `shrink-0` in `toggle-group.tsx` and in `radio-group-chip.tsx`. Both apply to the member list too, which has the same faults. No other chip of the overview or of the form of a section takes two lines today, measured in German and in English at 320 px and at 390 px with text at 200 %.

This needs no record, because the capability `user-interface` holds the rule.

### Share the classes of a wrapping chip

`SectionFilters.tsx` of the member list holds the constant `wrappingChip` with `max-w-full text-left wrap-anywhere`. It moves to `client/src/components/ui/radio-group-chip.tsx` next to `chipOnPage`, and both filters import it. A copy in `OverviewFilters.tsx` could drift apart from the first. Putting these classes into `chipClassName` would let every chip of the client break inside a word, although only a section name can be this long. In the overview the chips of the sections and "No section" get them, as in the member list.

This needs no record, because it moves a constant between two files of the client.

### Fix the count and the heading of a group too

The issue names the button and the chip and expects that the page scrolls only vertically. An organizer reaches the other two places with one press on the button or one choice in "Group by", and the cause is the same. Leaving them out would keep the fault one press away.

This needs no record, because it sets the scope of a fix.

### Test with stubbed answers in a file of its own

`client/e2e/overview.e2e.ts` serves the session, the gathering, its overview and the sections through `page.route`, as `sections.e2e.ts` and `member-list.e2e.ts` do. The layout depends only on these answers. All files share one server, and a section stored there would show up in the overviews that `invitation.e2e.ts` measures at the same time.

The existing check of `checkStaffing` in `invitation.e2e.ts` compares `scrollWidth` with `clientWidth` of each name. Once a name may break anywhere it always passes, so it no longer notices an ordinary name that breaks inside a word. A check of the lines of each word joins it.

Tests are no architecture and need no record.

## Risks / Trade-offs

- [A name of 100 wide letters takes many lines at 390 px with text at 200 %] → Accepted, because the issue wants the whole name, and such names are rare.
- [With the filter on, the check mark takes room from the name, so a word that just fits may break] → Accepted, because the name stays whole and the rule allows a break where the room is too small.
