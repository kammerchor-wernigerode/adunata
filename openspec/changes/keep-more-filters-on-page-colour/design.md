# Design

## Context

`buttonVariants` in `client/src/components/ui/button.tsx` sets `disabled:bg-card` in its base classes. The triggers "More filters" in `client/src/routes/_organizer/gatherings/$gatheringId/-components/OverviewFilters.tsx` and `client/src/routes/_organizer/members/-components/SectionFilters.tsx` set only `bg-background` and `aria-expanded:bg-background`, so the variant `disabled:` wins while the button is disabled. On the page of a gathering the `fieldset disabled` in `client/src/routes/_organizer/gatherings/$gatheringId/index.tsx` disables the trigger while a deletion can be withdrawn. Nothing disables the trigger of the member list today.

Chips take `bg-card` from `chipClassName` in `client/src/components/ui/radio-group-chip.tsx`, which `RadioGroupChip` and `ToggleGroupItem` in `client/src/components/ui/toggle-group.tsx` share. Pages put a chip on the page colour in their own way: the local `chipOnPage` in `OverviewFilters.tsx`, `wrappingChip` in `SectionFilters.tsx`, which mixes wrapping and colour, and plain `"bg-background"` in `client/src/routes/_organizer/members/index.tsx` and `client/src/routes/_organizer/gatherings/-components/GatheringOrder.tsx`.

`expectFill` in `client/e2e/fill.ts` counts the controls once and fails at once when none is rendered yet. `client/e2e/contrast.e2e.ts` lists the token pairs it checks, and `--muted-foreground` on `--background` is missing. The current values reach about 5.4:1 in light and 8.8:1 in dark, so no token changes.

## Goals / Non-Goals

**Goals:**
- A disabled trigger "More filters" keeps the page colour on both pages.
- The spec matches the pages, and the tests check what the issue names.
- One constant holds the page colour of a chip.

**Non-Goals:**
- The colour of a chosen chip, which in light differs from an unchosen chip on the page colour by about 1.07:1. The edge and the check mark carry the state.
- Fill checks at more widths or on more pages.
- Changing `buttonVariants` for every disabled button. Buttons in forms keep the surface colour when disabled.

## Decisions

The decisions of the issue are kept as given:

1. The trigger "More filters" keeps the page colour while it is disabled, on both pages. Each trigger adds `disabled:bg-background` next to its `bg-background`. Changing `disabled:bg-card` in `buttonVariants` was rejected, because every other disabled button stands on a surface.
2. The scenario "Main action" allows a button that acts on a list to stand on the page colour.
3. The scenario "Same controls inside a form" names the page of the project. The catalog key `line-up-edit` reads "Edit line-up", in German "Mitwirkende bearbeiten", which is the link that opens `/projects/:id/line-up`, and the existing test in `client/e2e/line-up.e2e.ts` opens that page. The page of a gathering is titled "Line-up at {title}" and is not meant.
4. The contrast test checks `--muted-foreground` on `--background` with a minimum of 4.5, in light and in dark, as one more entry of `pairs`.
5. `expectFill` waits until the first control is visible before it counts.
6. One shared constant holds the page colour of a chip, and wrapping is separate from colour.

Decisions made in this change:

- The constant is `chipOnPage = 'bg-background'`, exported from `client/src/components/ui/radio-group-chip.tsx` next to `chipClassName`, because both chip components already share that file. `OverviewFilters.tsx`, `SectionFilters.tsx`, `members/index.tsx` and `GatheringOrder.tsx` use it, and the local `chipOnPage` of `OverviewFilters.tsx` goes away. `wrappingChip` in `SectionFilters.tsx` keeps only `max-w-full text-left wrap-anywhere`, and each chip there combines both with `cn`.
- The classes `*:data-[slot=input]:bg-background` and `*:data-[slot=native-select]:bg-background` on the search fields and selects in `Overview.tsx` and `members/index.tsx` stay as they are. They are no chips, and the decision covers chips only.
- The disabled trigger gets an end-to-end check on the page of a gathering in `client/e2e/withdraw.e2e.ts`, where the step "Pause the time" already stops the withdraw period. Computed colours need a browser. The member list has no state that disables its trigger, so an integration test of `SectionFilters` asserts that the trigger carries `disabled:bg-background`, as `delete-gathering.integration.test.tsx` asserts class names.

No decision is architecturally significant. An operator does not notice the colour of one disabled button, and the rest concerns tests and code structure. No decision record is drafted.

arc42: no section changes. `docs/arc42/08-cross-cutting-concepts.md` describes contrast and the levels of tests in general and names neither the pairs nor the helpers.

## Risks / Trade-offs

- [A later page puts a chip on the page colour without the constant] → The constant sits in the file of the chip, where a builder of a new chip looks first.
- [The class assertion for the member list does not prove the computed colour] → The same class on the gathering page is proven in the browser, and both triggers share the markup.
