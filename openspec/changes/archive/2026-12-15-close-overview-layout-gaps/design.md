## Context

- `OverviewSummary.tsx` sets `@columns/page:grid-cols-[1fr_var(--container-overview-side)]`. The page container spans the viewport, `main` has `px-4` and the card `p-5` with a border of 1 px. At 704 px the grid is about 39.4rem wide, so the side column of 26rem leaves the left column about 11.4rem. The former ratio `1.4fr 1fr` gave about 21.8rem at 704 px and 24.1rem at 768 px.
- `Staffing.tsx` already passes `aria-label` with "Staffing" to its `Section`. The helper `staffing()` in `overview.integration.test.tsx` and `checkStaffing` in `client/e2e/invitation.e2e.ts` already find the region by the exact name. No test asserts the name on its own while the block is folded.
- The three fold triggers are `variant="outline"` buttons with `w-full rounded-none` inside a `Section` with `overflow-hidden`. The outline variant draws `border border-input`, the card draws `border border-border`, and `CollapsibleContent` adds `border-t border-border`. So two lines stand side by side on every side where the card has an edge, and between trigger and content when open. Below its breakpoint a section has `border-x-0`, so there only top and bottom double.
- `YearBox` and `MoreGatherings` render on listing pages, `PastGatherings` on `/project`, a reading page.
- `Section.tsx` holds `edgeToEdge` and `padding`, `ActionBar.tsx` its own `edgeToEdge`, each keyed by `PageWidth` with `@max-reading/page:` or `@max-columns/page:`.
- The newest text of "Edges and corners" is the delta of the merged and unarchived change `close-projects-wave-gaps`. It requires the edge of a control on every fold trigger. `extend-project-line-up` holds an older text of the same requirement, which `close-projects-wave-gaps` already contains.

## Goals / Non-Goals

**Goals:**
- The four gaps of issue #281 close as its decisions say.

**Non-Goals:**
- The layout of the overview beyond the width of its two columns.
- Fold triggers other than those of `YearBox`, `MoreGatherings` and `PastGatherings`.
- Other uses of `@max-columns/page:`, such as in `SearchField.tsx`, `ByProject.tsx` and `PastYears.tsx`. They follow one fixed width and no `PageWidth`.

## Decisions

Decisions of the issue, kept as written:
- The side column of the summary takes at most a share of the free width, so the left column stays about as wide as before at 704 px and 768 px.
- The staffing region has one name, "Staffing", in German "Besetzung", in every state. The count of sections is no part of the name, and the tests use the stable name.
- The three fold triggers show one line per side at 1280 px and 390 px, in light and dark. If the lines do not double today, nothing changes there and the pull request says so.
- The breakpoint per `PageWidth` lives in one place. `ActionBar` and `Section` build their classes from it. The class names stay whole literal strings, because Tailwind reads them from the source.

Decisions of this change:

1. **The share is 40 % of the grid.** Intake settled the open question with the example of the issue. The grid becomes `minmax(0,1fr)` and `min(var(--overview-side-share), var(--container-overview-side))`. A percentage in a grid track resolves against the grid, gap included. At 704 px that gives a left column of about 21.6rem against 21.8rem of the former ratio, and at 768 px about 24.0rem against 24.1rem. Alternative: 40 % of the width minus the gap. It is closer by a few tenths but needs `calc` for no visible gain.
2. **The cap of 26rem stays but does not bind today.** At the listing width the grid is about 59.4rem, so 40 % is about 23.8rem and the side column narrows from 26rem to about the width the ratio gave before. Intake expected the side column to still reach 26rem there. The arithmetic rules that out for any share of 40 %, so the scenarios check "at most 26rem" instead.
3. **The share is `--overview-side-share: 40%` in the `@theme` block of `client/src/index.css`, outside the namespace `--container-*`.** Tailwind builds container queries and width utilities from that namespace, and a percentage there would yield variants that make no sense. The builder checks that the variable reaches the built CSS. If Tailwind drops an unused theme variable that only an arbitrary value refers to, the variable moves to `@theme static` or the same block keeps it some other way, never into the component.
4. **Staffing needs no code change.** The name already holds. The folded test in `overview.integration.test.tsx` gets an explicit assertion of the region and its exact name, and the open and the wide tests keep finding it through `staffing()`.
5. **A fold trigger that forms the head of its card shares the edges of the card.** The trigger loses its top and bottom edge always, and its side edges where the card has side edges. Below the breakpoint of its page width the card has no side edges, so there the trigger keeps its own sides in the colour for controls. `CollapsibleContent` keeps its `border-t`, which is the one line between trigger and content when open. The trigger stays `variant="outline"`, so its hover and the tests on `data-variant` stay. The code shows the doubling today, so the triggers change. Intake's Scope asks for exactly one line per side at 390 px too, which is why the trigger keeps its sides where the card has none. Alternatives: keep the trigger edge and drop the card edge, which leaves the open content without a frame. Lay the trigger edge over the card edge with a negative margin, which `overflow-hidden` clips and which pushes past the screen when the card runs edge to edge.
6. **"Edges and corners" gets an exception, copied from the newest delta.** The requirement text and scenarios of `close-projects-wave-gaps` stay, with one sentence that names the three triggers, so that other fold triggers such as those of `ProjectAsked` and `ProjectLineUp` keep their rule, and three scenarios that check it. Archive `close-projects-wave-gaps` before this change, because both modify the same requirement.
7. **The breakpoint classes live in `client/src/hooks/usePageWidth.ts`, next to `pageWidths`.** One exported `Record<PageWidth, …>` holds per page width one whole literal string for each use: the edge to edge classes and the padding of a section, the classes of the action bar and the side edges of a fold trigger. A page width's breakpoint so sits in one entry of one file. `Section`, `ActionBar` and the three triggers read their string through `usePageWidth()`. A unit test in `client/src/hooks/` checks for each page width that every class with a container variant in its entry uses the same variant. The rendered classes of `Section` and `ActionBar` stay the same. Alternative: build the variant from a string at run time, which Tailwind cannot see.

Architectural significance per decision: 1 to 3 are widths of one page, 4 is a test, 5 and 6 are edges of three controls and 7 moves class strings inside the client. None changes how an operator runs Adunata or how an instance behaves beyond the look of a page, so none is significant and the change drafts no record.

No section of `docs/arc42/` changes. The section "User interface" of `08-cross-cutting-concepts.md` holds the two page widths and named widths as concepts, and the exact edges and breakpoints are requirements of the capability `user-interface`.

## Risks / Trade-offs

- [The side column at 1280 px narrows from 26rem to about 23.8rem] → It is about the 23.9rem the ratio gave before the last change, and the issue asks for a share.
- [Two unarchived changes modify "Edges and corners"] → This delta copies the newest text. Archiving `close-projects-wave-gaps` first keeps the result.
- [A trigger with only the card's edge looks less like a button on a wide screen] → The chevron, the full row and the hover of the outline variant remain.
- [The e2e test "year of past gatherings has the edge of a control" checks the top edge of the button] → It moves to the checks of the new scenarios.
