## Context

The rule `:focus-visible` in `client/src/index.css` draws `outline: 2px solid var(--ring)` with `outline-offset: 2px`, and `--ring` is the text colour. The fold triggers in `YearBox.tsx` (`client/src/routes/_organizer/gatherings/-components/`), `MoreGatherings.tsx` (`client/src/routes/_organizer/projects/-components/`) and `PastGatherings.tsx` (`client/src/routes/project/-components/`) are outline buttons that span a `Section` with `overflow-hidden` and `rounded-xl`. The card clips the outline. Below the breakpoint of the page width the section gets `-mx-4`, so the card reaches the edge of the screen and an outline outside the trigger has no room there.

Each trigger takes `foldTriggerSides` from `edgeToEdgeClasses` in `client/src/hooks/usePageWidth.ts`, which draws the side edges of the trigger only below the breakpoint. Those edges keep `border-input` from the outline variant of `client/src/components/ui/button.tsx`, while the card draws its top and bottom in `border-border`.

The breakpoints are the container widths `--container-reading` (34rem) and `--container-columns` (44rem) of `@container/page` in `client/src/components/RootLayout.tsx`. At a viewport of 600 px a reading page shows cards and a listing page runs its sections from edge to edge.

`openspec/changes/close-gaps-of-section-form` is merged and not archived. Its version of "Action bar follows its section" is the base of the delta here. Both changes modify that requirement in full, so `close-gaps-of-section-form` must be archived before this change. Archived after it, its delta would restore the older text of the requirement.

## Goals / Non-Goals

**Goals:**

- The four fold triggers that form the head of a card show their whole focus outline and a frame of one colour.
- The tests named in the issue fail when the behaviour they guard breaks.

**Non-Goals:**

- Other controls whose outline a container may clip, as the issue says.
- Moving the breakpoint classes of `ByProject.tsx`, `PastYears.tsx`, `SearchField`, `GatheringList`, `InvitationActions` or `OverviewSummary` into `usePageWidth.ts`. They keep their classes.

## Decisions

### The outline moves inside the trigger

The issue left open whether the outline moves inside the trigger or the card stops clipping, and intake settled it: the outline moves inside. The card reaches the edge of the screen below the breakpoint, so without clipping the outline would still leave the screen, and `overflow-hidden` keeps the square trigger inside the round corners of the card. The trigger gets `focus-visible:-outline-offset-4`. With an outline of 2 px its outer side then lies 2 px inside the edge of the trigger, which keeps the gap of 2 px of "Focus indicator" on the inner side.

At 1280 px the card has a corner radius of 0.75rem, and a square outline 2 px inside the corner still falls outside the curve. The trigger therefore takes the corner radius of its card on the corners it shares with the card, so the outline follows the curve. A trigger whose `border-radius` inherits from its heading, which inherits from the section, gets this from the breakpoint classes of the section without its own breakpoint. A builder may use another way as long as the scenario "Focus on a trigger that forms the head of a card" holds.

Alternative: drop `overflow-hidden` and give the trigger round corners. Rejected, because below the breakpoint the outline would still leave the screen.

### The trigger draws its sides in the colour of the card

The comment on the issue asks for one frame colour and leaves the way open. `foldTriggerSides` gets `border-border`, so both entries of `edgeToEdgeClasses` give the three triggers the separator colour on their sides in one place. The card does not draw the sides, because "Sections reach the edge on a narrow screen" asks for a section without side edges there. Under forced colours the system colours every edge, so nothing changes there.

### Decisions of the issue, kept as they stand

- The three fold triggers show the focus outline of `user-interface` inside their card, at 390 px and 1280 px, in light and dark. The browser check also measures 600 px, because the 600 px decision below applies to `checkTriggerSpanningCard` too.
- The unit test asserts the variant per page width, `reading` with `@max-reading/page:` and `listing` with `@max-columns/page:`.
- The browser tests also measure at about 600 px, on a listing page and on a reading page. The value is 600 px.
- `barBeside` returns the two distances, so a failure shows which edge is off and by how much.
- The test of the side column states its target, a left column of at least 21rem at 704 px and at least 23rem at 768 px. The scenario of the requirement uses the same numbers.
- The two assertions on the staffing region check the name in the open narrow state and in the wide state, or they go. They go: `staffing()` finds the region by its exact name "Staffing", so every test that calls it, folded, open narrow and wide, already asserts the name.
- A test with five upcoming gatherings runs `checkTriggerSpanningCard` on "More upcoming gatherings". With five upcoming gatherings the page shows three and the trigger reads "More upcoming gatherings (2)".
- The requirement "Action bar follows its section" names the components it holds for, `ActionBar` and `Section`. The components of the Non-Goals keep their classes. Its scenario "One breakpoint per page width" therefore reads only `Section.tsx` and `ActionBar.tsx`. The three components with a fold trigger, `YearBox`, `MoreGatherings` and `PastGatherings`, are the third consumer of `edgeToEdgeClasses`, because their four triggers take `foldTriggerSides` from it. They leave the scenario too, because the issue names only `Section` and `ActionBar`. The unit test of `usePageWidth.ts` checks the breakpoint of `foldTriggerSides` with every other class of a page width. A variant that one of the three writes into the side edges of its trigger fails the scenarios of "Trigger that forms the head of a card", which count exactly one line per side at 600 px and at 390 px. Only a variant on a class unrelated to the side edges, such as padding, goes unchecked, as with the six components of the Non-Goals.

### How the browser check reaches the focus

`checkTriggerSpanningCard` clicks the trigger to fold and open it, and after a click `:focus-visible` does not match. The check moves the focus away and back with the keyboard, such as Shift+Tab and Tab, asserts that the trigger matches `:focus-visible` and then measures the outline from the computed `outline-width` and `outline-offset` against the rectangle of the card inside its edges. It compares the four lines it already counts by colour against the top edge of the card, outside forced colours.

### Significance

None of the decisions is architecturally significant. The outline and the frame colour are details of the look within the existing concept of the user interface, and the rest concerns tests, which no operator or running instance notices. The change drafts no record.

### Architecture documentation

The row on the focus indicator in `docs/arc42/08-cross-cutting-concepts.md` states only its contrast, which stays. The same row asks for a contrast of 3:1 on the boundary of a control. A trigger that forms the head of its card has no boundary of a control. It shares the edges of its card in the separator colour, and at 1280 px it did so before this change. Its text and its place as the head of the card identify it, and WCAG 2.2 asks for no boundary on such a control. Below the breakpoint its sides now take the same colour. "Edges and corners", as this change words it, holds this exception, so no arc42 section changes.

## Risks / Trade-offs

- [The inward outline covers 4 px of the trigger's padding] → The triggers have `px-4 py-3`, so the outline does not touch the text.
- [An inherited corner radius also rounds the bottom corners of an open trigger] → The open trigger has no bottom edge and `aria-expanded:bg-card`, so only the hover colour shows the round corner. The spec asks for the radius only on corners the trigger shares with the card.
