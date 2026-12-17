# Design

## Context

The fill of every control comes from a shared default with `bg-card`: `Input` in `client/src/components/ui/input.tsx` under `SearchField`, `chipClassName` in `client/src/components/ui/radio-group-chip.tsx` under `RadioGroupChip` and `ToggleGroupItem`, the `select` of `NativeSelect` in `client/src/components/ui/native-select.tsx`, and the variant `outline` in `client/src/components/ui/button.tsx`. The triggers "More filters" in `SectionFilters.tsx` and `OverviewFilters.tsx` add `aria-expanded:bg-card` themselves. The same components serve the forms on both pages "Edit line-up", `client/src/components/invite/ChoiceStep.tsx` and `client/src/routes/_organizer/settings/sections/-components/MembersField.tsx`, which must not change. `--selected` mixes the primary colour into `--card`, so a chosen chip keeps the same surface wherever it stands.

## Goals / Non-Goals

**Goals:**
- The controls listed in proposal.md take the page colour as their fill in light and dark.

**Non-Goals:**
- No change to the shared defaults, to the layout of the filters or to any control inside a form or dialog.
- No new prop on `SearchField`, `NativeSelect`, `RadioGroupChip` or `ToggleGroupItem`.

## Decisions

### Decisions taken from the issue

- The filter controls of every list sit on the page colour, as `user-interface` asks, and one change moves all of them.
- The trigger "More filters" gets the page colour at its own place. The variant `outline` keeps `bg-card`, because forms use it.
- The controls keep their edge, their size and their states in light, dark and forced colours.
- Controls inside forms and dialogs and the layout of the filters are out of scope.
- The open question of the issue is settled by intake: the search field and the chips of "Edit line-up", of the invite steps and of the members field of a section sit inside a form that is saved, so they keep the surface colour.
- The order chips of the list of gatherings and the selects "Sort by" and "Group by" of the overview are included, because `user-interface` names sorting next to search and filters.

### Override at the place of use

Each list sets `bg-background` through the `className` its components already accept, and the shared defaults stay. For chips the `className` reaches the chip itself, and `cn` replaces `bg-card` while `data-checked:bg-selected`, `data-[state=on]:bg-selected` and `hover:bg-accent` stay. `SearchField` and `NativeSelect` put their `className` on a wrapper, so the list reaches the field inside with a child variant of Tailwind on that `className`, such as `*:data-[slot=input]:bg-background` and `*:data-[slot=native-select]:bg-background`. Both triggers "More filters" replace `aria-expanded:bg-card` with `aria-expanded:bg-background`.

Alternatives: a new prop such as `inputClassName` or a variant `page` on the chip adds API for two or three callers. Changing the defaults would move every form too, which the issue rules out.

### Requirement wording

The requirement "Sections reach the edge on a narrow screen" already holds the sentence on list controls. The delta modifies that sentence rather than adding a second requirement, so that the fact keeps one home.

### Architectural significance

None of these decisions is architecturally significant, because neither an operator nor a running instance notices the fill of a control beyond the look of a page. The change drafts no record.

### arc42

No section of `docs/arc42/` changes. The colour roles live in `user-interface`, and the arc42 documentation holds no rule about the fill of a control.

## Risks / Trade-offs

- [A chip or field inside a form takes the page colour by accident] → The scenario "Same controls inside a form" checks the page "Edit line-up" in an end-to-end test.
- [Hover on a control on the page colour] → `hover:bg-accent` stays and `--accent` is `--selected`, which differs from the page colour in both schemes.
- [Placeholder contrast on the darker page colour] → The muted text already stands on the page colour in the counts of both lists. The end-to-end test of contrast in `client/e2e/contrast.e2e.ts` keeps its pairs.
