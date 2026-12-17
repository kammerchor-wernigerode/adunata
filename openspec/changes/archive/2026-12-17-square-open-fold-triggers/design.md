## Context

`YearBox.tsx` in `client/src/routes/_organizer/gatherings/-components/`, `MoreGatherings.tsx` in `client/src/routes/_organizer/projects/-components/` and `PastGatherings.tsx` in `client/src/routes/project/-components/` each render a `Section` with `overflow-hidden`, a heading with `rounded-[inherit]` and a `CollapsibleTrigger` around an outline `Button` with `rounded-[inherit]`, `focus-visible:-outline-offset-4` and `edgeToEdgeClasses[width].foldTriggerSides`. The button inherits all four corners of the card, also while the fold is open and the content below starts with a straight `border-t`.

`checkTriggerSpanningCard` in `client/e2e/foldTrigger.ts` serves the e2e tests in `gathering-list.e2e.ts` and `project.e2e.ts`. `client/e2e/line-up.e2e.ts` holds `barBeside`, `summaryColumns` and the two layout tests named in issue #377. `summaryColumns` measures the column grid of `OverviewSummary.tsx`, which comes from `--container-overview-side` and `--overview-side-share` in `client/src/index.css`. `client/src/hooks/usePageWidth.test.ts` checks the breakpoints of `edgeToEdgeClasses`.

## Goals / Non-Goals

**Goals:**
- Straight bottom corners on an open trigger that forms the head of its card, with one home for the classes of such a trigger.
- Tests that fail on the faults issue #377 lists.

**Non-Goals:**
- A folded trigger, which keeps every corner of its card.
- The form of a section and its action bar. Only their layout test changes.
- Other classes the three triggers share or differ in, such as `min-h-11`, `text-left` or `whitespace-normal`.

## Decisions

### Decisions of issue #377 kept as stated
- An open fold trigger has straight bottom corners. Hover background and focus outline end at the top edge of the open content with no wedge.
- The classes of a fold trigger and of its heading live once, next to `foldTriggerSides` in `client/src/hooks/usePageWidth.ts`. The three components use them.
- `foldTrigger.ts` checks the bottom corners of an open trigger. It compares each edge of the focus outline with the clip box of every ancestor whose `overflow` is not `visible`. It asserts the line count per side by name.
- The test of the side column asserts that left column, gap and side column add up to the grid within 1 px, and a lower bound for the side column.
- The two test titles name what they check.
- `barBeside` resolves the card of the form first, or the caller passes the expected card.
- The test of `usePageWidth` runs over every key of `edgeToEdgeClasses` and matches every container variant.

### One export for the fold trigger classes, independent of the page width
`usePageWidth.ts` exports `foldTriggerClasses` with two whole literal strings. `heading` is `rounded-[inherit]` and `trigger` is `rounded-[inherit] aria-expanded:rounded-b-none focus-visible:-outline-offset-4`. The export carries no doc comment, because `dev/comments-baseline.json` allows `client/src/hooks/usePageWidth.ts` exactly 4 comment lines and the file already holds 4. A fifth would fail `python3 dev/comments.py`, and raising the baseline is not part of this change. The three components pass `foldTriggerClasses.trigger` and `foldTriggerClasses.heading` and drop their own copies of these classes. `aria-expanded` is the attribute the trigger already carries and that `aria-expanded:bg-card` already uses. Alternative: a new key per page width inside `edgeToEdgeClasses`. Rejected, because the classes do not depend on the width and the test of `edgeToEdgeClasses` requires every value there to follow the breakpoint. Only the classes issue #377 names move, because the triggers differ in the rest.

### Outline check against every clipping ancestor
`foldTrigger.ts` computes the outer rectangle of the outline from the trigger's box and its computed `outline-offset` plus `outline-width`. It walks from the trigger's parent up to the document element and, for each element whose computed `overflow-x` or `overflow-y` is not `visible`, takes its padding box, which is its border box minus its border widths. The card is checked the same way whether it clips or not. The result names each failing edge with the element it leaves, so the message says which side and which ancestor. The check compares rectangles. It does not test the rounded clip of an `overflow-hidden` card at its corners, where the outline follows the corners of the trigger and so the corners of the card. Alternative: keep the single boolean `inside`. Rejected, because it follows from the offset and the width alone and misses an ancestor that clips.

### Corners compared per state
A folded trigger compares all four computed radii with its card. An open trigger compares the top two with its card and expects `0px` on the bottom two. The line count is asserted as `{ left: 1, right: 1, top: 1, bottom: 1 }`.

### Lower bound of the side column is 12rem
Issue #377 gives no number. The test asserts `left + gap + side` equals the grid width within 1 px, with `gap` read from the computed `column-gap`, and that the side column is at least 12rem at 704 px, at 768 px and at 1280 px. At those widths the side column is about 15rem or more, so 12rem rules out a collapsed column without pinning the 40 % share. The requirement "Side column of the overview summary" stays as it is, because "the left column SHALL take the rest" already covers the sum. Alternative: a bound equal to 40 % of the grid. Rejected, because it would turn "at most" into "exactly".

### `barBeside` resolves the card of a form first
`barBeside` takes the last `[data-slot=section]` inside `save.closest('form')` when the bar sits in a form, and otherwise `save.closest('[data-slot=section]')`. The line-up of a project has no form and the form of a section has one, so both cases keep their card. A `<section>` landmark around the page cannot match, because neither branch looks at the element name. Alternative: the caller passes the card. Rejected, because the two callers would need a locator each for something the page structure already states.

### Test of `usePageWidth` over every width and key
The test keeps one map of type `Record<PageWidth, string>` from each page width to its expected variant, `@max-reading/page:` and `@max-columns/page:`. It takes the widths from `Object.keys(edgeToEdgeClasses)` and the keys from `Object.keys(edgeToEdgeClasses[width])`, so a new width or key runs without a change to the test and a width without an entry in the map fails. For each width and key it splits the value at whitespace, takes every class that starts with `@` and expects at least one such class and each of them to start with the expected variant. A variant such as `@columns/page:`, `@max-listing/page:`, `@max-[44rem]/page:` or one on another container then fails.

### Titles of the two tests
- `bar at the bottom of a section lines up with its section at 390 px, 600 px and 1280 px`
- `overview summary splits its grid into a side column of 12rem to 40 % and a left column of at least its minimum width`

### Significance
No decision is architecturally significant. The corners are a styling detail that no operator notices, and the rest concerns tests. The change drafts no decision record.

### arc42
No section of `docs/arc42/` changes. The testing concept in `docs/arc42/08-cross-cutting-concepts.md` describes levels of tests and stays true.

## Risks / Trade-offs

- [The variant `aria-expanded:rounded-b-none` loses to `rounded-[inherit]` in the generated CSS] → The e2e check of the corners of an open trigger fails in that case.
- [A future page wraps the trigger in another clipping element] → The outline check now reports it with the name of the edge.
