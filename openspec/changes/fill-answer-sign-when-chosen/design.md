# Design

## Context

See proposal.md for the motivation. `StatusSign` draws the sign from the status alone, so accepted is always filled. Two places use it. `StatusBadge` states a status in lists and summaries. `ResponseForm` offers the answers. Only `ResponseForm` has the problem.

## Goals / Non-Goals

**Goals:**

- The fill of a sign in the form depends only on whether its answer is chosen.

**Non-Goals:**

- No change of `StatusSign`, `StatusBadge` or `RadioGroupChoice`.
- No change of the hover colour. An option under the mouse has the surface of a chosen one today, without its edge and bar.

## Decisions

### `ResponseForm` overrides the look of the sign through `className`

One constant in `ResponseForm.tsx` holds the classes for both states and goes to the signs of the three options and of "I decline". It sets the outlined look and reacts to the state of the button around the sign, through `group-data-checked/choice:` in `RadioGroupChoice` and `group-aria-pressed/button:` in `Button`. Both groups exist already. `StatusSign` merges `className` last, so these classes replace its own colours.

- Alternative: a property `chosen` of `StatusSign`. It would repeat a state that the button already carries and add a second meaning to a component that states facts.
- Alternative: empty circles until an answer is chosen. It was rejected because the signs then give no help before the choice.

### Architecture documentation

No section of `docs/arc42/` changes, because the look of a control is a rule of `user-interface` and no architecture. No decision needs a record for the same reason.

## Risks / Trade-offs

- A filled question mark and a filled cross appear only in the form, while lists show both outlined → The word stands next to every sign. The fill in the form goes together with the surface, the edge and the bar of the chosen option.
- Forced colours of the operating system remove the fill → The chosen option keeps its edge of 3 px in the highlight colour, which does not change.
