# Design

## Context

`useWidthInRem` in `client/src/hooks/useWidthInRem.ts` returns a ref callback and a width in rem. It starts at 0 and sets the width only inside the callback of a `ResizeObserver`, which runs after the first paint. It converts pixels to rem with the root font size it reads inside that callback, so a change of the root font size that keeps the width in pixels shows only after the next resize.

Six components use it. `SectionFilters`, `OverviewFilters` and `Staffing` switch at 48rem, `ProjectLineUp` at 29.5rem. `DayStrip` and `DayLabels` treat 0 as "not measured yet" and then show their full strip or only the first and the last label.

Two fakes drive the width in the integration tests. `wideContainers()` in `client/src/testing/wideContainers.ts` and `containersOf()` in `client/src/routes/_organizer/projects/projects.integration.test.tsx` replace `ResizeObserver` and stamp `getBoundingClientRect` on the target only inside `observe`, then call the callback at once. Suites without a fake get the empty `ResizeObserver` of `client/src/testing/jsdom.ts` and jsdom's width 0, which they use as the narrow layout.

## Goals / Non-Goals

**Goals:**
- The first value of the hook is the real width, taken before the browser paints.
- A change of the root font size gives a new value without a resize of the container.
- The callers keep their thresholds and their API of the hook.

**Non-Goals:**
- The widths at which a layout switches.
- `ActionBar`, which has an observer of its own and is no caller of the hook.
- Layouts that CSS container queries already decide.

## Decisions

### Decisions of the issue

The issue settles these, and this change keeps them as they are:
- Every caller of the hook paints the layout of its real width on the first paint. Nothing jumps after it.
- The hook measures once before the first paint and the observer takes over afterwards.
- The hook measures again when the root font size changes, so the layout follows without a resize.
- The integration tests keep working and still reach the narrow and the wide layout on purpose.
- Out of scope are the widths at which a layout switches.

The issue left open how a test proves the first paint. Intake answered it by behaviour: a test fails when a wide container ever shows its narrow layout, and a test covers the change of the root font size without a resize. The decisions below pick the mechanism.

### Measure in the ref callback

The ref callback of the hook reads `getBoundingClientRect().width` of its element as soon as React attaches it, divides it by the root font size and sets the width. React attaches refs in the commit phase and renders a state update from that phase synchronously before the browser paints, so the first paint already shows the real width. The ref callback then starts the `ResizeObserver`, which reports later changes, and returns a cleanup that disconnects it. The callback is stable through `useCallback`, so React calls it again only for another element.

Alternative: measure in a `useLayoutEffect`. It also runs before the paint, but the lint rule `react(set-state-in-effect)` that `pnpm run lint` enforces forbids a synchronous state update in an effect, and the rules of the repository ask to fix a warning instead of silencing it. Alternative: CSS container queries for every caller. They avoid the measurement altogether, but `DayLabels` counts how many labels fit and `ProjectLineUp` folds by a count of members, which CSS cannot decide, and a rewrite of six components is far more than the issue asks.

The first render still has no element and therefore width 0. React commits it and corrects it in the same task before the paint, so no frame shows it. The specs say "first paint" for that reason, and no test claims that the very first render already knows the width.

### Follow the root font size through a sentinel of 1rem

No DOM event announces a change of the root font size. The hook therefore watches one hidden element of the width `1rem` besides its own element. The hook module attaches it to `document.body` on first use and shares it between all callers. Its width in pixels changes exactly when the root font size changes. Each instance of the hook observes the sentinel with the same `ResizeObserver` it creates for its own element inside its ref callback, so a test that stubs `ResizeObserver` before rendering also sees the observation of the sentinel. On every callback the hook measures its own element, never `entry.target`, because an entry may belong to the sentinel. Every measurement reads the root font size fresh.

The sentinel carries `aria-hidden`, a marker such as `data-slot="rem-sentinel"`, `position: fixed`, `visibility: hidden` and no height. It never uses `display: none`, because an element without a box reports no resize.

Alternative: one observer of the sentinel per module. Created once, it would belong to the `ResizeObserver` of the first test and miss the fakes of later tests. Alternative: poll `getComputedStyle` on a timer or on `requestAnimationFrame`. It costs work on every frame for an event that almost never happens. Alternative: listen to `resize` of the window. Browsers do not fire it when only the text size changes.

### Width 0 keeps its meaning

No caller derives state from the width. `SectionFilters`, `OverviewFilters`, `Staffing` and `ProjectLineUp` compute `open`, `isWide` and `folds` on every render, and their `useState` starts from stored or chosen values. `DayStrip` and `DayLabels` keep their check `width > 0`. Before this change 0 meant "not measured yet" and, for a hidden container, "no width". After it, 0 appears only for a container that really has no width and for the first render that no frame shows. At width 0 the strip shows one cell per day for a gathering of up to 7 days, as an exception to the cell of at least 2.5rem, and the labels of a gathering of more than 7 days name only the first and the last day. No caller changes its logic.

### Fakes give their width to every measurement

`wideContainers()` and `containersOf()` give measured elements their width independently of `observe`, through `vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect')`, so the measurement in the ref callback sees the faked width. The spy answers the width of `1rem` at the current root font size for the sentinel, recognised by its marker, and the faked container width for every other element. The suites already undo their stubs with `vi.unstubAllGlobals()` and `vi.restoreAllMocks()`, and each suite that uses a fake calls both after each test. The observers of the fakes keep calling back on `observe` as today, and `containersOf()` keeps its function that resizes. Suites without a fake keep jsdom's width 0 and therefore the narrow layout.

### Tests

- A client integration test renders a caller into an element whose `getBoundingClientRect` reports 1280 px while the faked observer never calls back. It expects the wide form as soon as `render` returns. Against the hook at the base commit it fails, because nothing then sets the width. It cannot tell a measurement before the paint from one in a passive effect, because `render` flushes both.
- An end-to-end test in `client/e2e/member-list.e2e.ts` proves the paint itself. At a viewport of 1280 px an init script checks on every animation frame from the start of the page whether a button "More filters" exists, and the test expects that no frame found one once the chips of the group "Sections" show. A browser runs animation frame callbacks right before it paints, so this check fails for a measurement after the paint. The [testing concept](../../../../docs/arc42/08-cross-cutting-concepts.md#testing) gives layout to the end-to-end level.
- A client integration test of the root font size starts wide at 16 px, sets the root font size to 32 px and fires only the observer of the sentinel. It expects the narrow form, and the wide form again after the change back to 16 px.
- The suites that reach the narrow and the wide layout today keep passing with the new fakes.

### Architecture

No decision here is architecturally significant as ADR 0001 defines it, so the change drafts no decision record:
- Measuring in the ref callback: an operator never notices how the client measures, and a running instance only stops jumping by one frame.
- The sentinel of 1rem: it is one hidden element inside the page that neither an operator nor the behaviour of an instance reveals.
- Width 0 keeps its meaning: nothing an operator or an instance shows changes.
- Fakes and tests: tests are not architecture.

In `docs/arc42/`, section 8 "Cross-cutting concepts", table of the section "User interface", gains a rule that every layout which follows its container gets the width from the hook `useWidthInRem`, which measures before the first paint and again when the container or the root font size changes. The requirements stay in the capability `user-interface`, which the section already links. No other section changes.

## Risks / Trade-offs

- [The measurement delays the paint by one synchronous render per measured component] → The callers are few per page and each render is small. The measurement reads layout once per element.
- [The sentinel adds one hidden element to `document.body`] → It is `aria-hidden`, positioned out of view and shared by every caller, so it neither reaches a screen reader nor moves content.
- [A spy on `getBoundingClientRect` leaks into another test] → Every suite that uses a fake calls `vi.restoreAllMocks()` after each test.
- [The client integration test passes for a measurement in a passive effect, which still jumps in a browser] → The end-to-end test checks each frame and fails against the hook at the base commit.
