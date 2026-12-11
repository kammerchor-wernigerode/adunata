## Context

`useWithdrawPeriod` in `client/src/hooks/useWithdrawPeriod.ts` counts whole seconds from 10 with `setInterval` and runs `onEnd` at zero. `toggle` starts or withdraws the period and `stop` ends it after the request. Unmounting clears the interval, so leaving the page withdraws. `DeleteMember.tsx` and `DeleteSection.tsx` each render the same button with the label `member-delete-undo`, a number in a `span` with `aria-hidden="true"` and a bar with `animate-drain`, which `client/src/index.css` defines as `drain 10s linear forwards`. The bar runs on its own and does not follow the hook. Below the button each place has a `role="status"` region with its notice and a `role="alert"` region. `MemberForm.tsx` and `SectionForm.tsx` disable their `fieldset` through `onCountdown`.

The issue settles the behaviour in its section Decisions. This design records those decisions and settles the two questions it left open.

## Goals / Non-Goals

**Goals:**
- A person can stop and run on the withdraw period, with number and bar in step, for every place that uses the hook.
- One shared component renders the pair of buttons and the hidden announcement region.

**Non-Goals:**
- The places "Delete project", "Remove from the line-up", "Stop asking" and "Take off this gathering". They get the second button when they adopt the hook.
- A button that confirms at once, and a longer or configurable period.
- Any change to the notices `member-delete-pending` and `section-delete-pending`.

## Decisions

Decisions taken from the issue, kept as they are:

- A second button stands next to the withdraw button during the period. It reads "Pause the time", in German "Zeit anhalten", while the time runs and "Let the time run", in German "Zeit weiterlaufen lassen", while it stands. Its name changes and it has no `aria-pressed`, because the visible label says what the next press does and voice control needs the label to match the action.
- It has the variant `outline`, appears when the period starts and disappears when the period ends or is withdrawn. Only a press stops the time. Pointer, hover and focus stop nothing.
- Stopping holds number and bar. Running on continues from the rest, never from ten. Nothing is deleted while the time stands. Leaving the page while it stands sends no deletion. The form stays disabled.
- The withdraw button keeps its behaviour while the time runs or stands. The period stays ten seconds. No button confirms at once.
- The focus stays on the pressed button. The withdraw button does not take it.
- The bar pauses through `animation-play-state`, so that it never runs ahead of the number. In forced colours the label carries the state. With reduced motion the bar does not move, as today.
- The existing notice speaks once at the start. A separate, visually hidden region with `role="status"` speaks "The time stands still. Nothing is deleted until you let it run.", in German "Die Zeit steht. Nichts wird gelöscht, bis du sie weiterlaufen lässt.", on stopping and "The time runs again.", in German "Die Zeit läuft weiter.", on running on. The number stays hidden from screen readers.
- Both buttons carry `h-auto min-h-11 py-2 whitespace-normal`. They stand side by side when the container is wide and below each other when it is narrow.

Decisions of this design:

- **The hook tracks the rest in milliseconds and counts it down in steps.** It keeps the rest of the period in milliseconds in a ref. While the time runs, a single `setTimeout` fires at the next whole second and subtracts that step from the rest, so `left` is the rest rounded up to whole seconds. Each step measures with `performance.now()` how late it fired and takes that off the next timeout, so late timers do not add up and the number keeps the cadence of the bar. A lateness below half a step comes off the next step in full. A lateness from half a step up to just below a whole step comes off by half a step, so the next number shows for at least half its step. A lateness of a whole step or more counts as a stall, as after a suspended tab, and the next step runs in full, so a number never shows for just a moment before the deletion goes out. Pausing subtracts the part of the current second that has passed since the last step, measured with `performance.now()` and capped one millisecond below the step, and clears the timeout. Running on sets a timeout to the next whole second of the rest. A deadline from `Date.now()` would end the period at once, with no chance to withdraw, after a suspended tab or a jump of the clock. Steps go on from the rest instead. A counter of whole seconds with `setInterval` would drop the part of a second that had passed at the pause, while the CSS bar keeps it, so number and bar would drift. The hook adds `paused` and `togglePause` to what it returns and keeps `toggle`, `stop`, `left`, `counting` and `withdrawn`. Withdrawing and `stop` also clear `paused`.
- **The shared component is `WithdrawButtons` in `client/src/components/WithdrawButtons.tsx`.** It takes the result of the hook, the label of the deleting button such as `translate('member-delete')`, and `disabled`. It renders a wrapper with `flex flex-wrap gap-2`, the withdraw button with number and bar as today, the second button while `counting`, and the hidden region `<div role="status" className="sr-only">` that exists from the first render. The places keep their notice region, their alert region and their own texts. The labels of the period, `member-delete-undo` and the new keys, live in the component, because every place shares them. Passing only the label of the deleting button keeps the interface small. `flex-wrap` gives side by side in a wide container and below each other in a narrow one without a breakpoint, which follows the rule of arc42 that layout follows the container.
- **The hidden region holds the sentence of the last press.** The sentence is set on a press and cleared when the period ends or is withdrawn. The two sentences alternate, so each press changes the text and is spoken once. The ticking of the number never writes to the region.
- **The catalog keys are `withdraw-pause`, `withdraw-resume`, `withdraw-paused` and `withdraw-resumed`** in `server/locales/en.ftl` and `server/locales/de.ftl`. The prefix names the shared period, not one place.

Architectural significance: none of these decisions is significant in the sense of ADR 0001. They change the behaviour of two pages in the client, which a person using them notices, but no operator and no running instance notices a change of deployment, configuration, interfaces or stored data. So this change drafts no record.

## arc42

No section of `docs/arc42/` changes. The section "User interface" of `08-cross-cutting-concepts.md` already holds the rule that layout follows the container, which the pair of buttons uses. The rule of the withdraw period is a requirement of `user-interface` and has its home in the specifications.

## Risks / Trade-offs

- [The bar is a CSS animation of its own and could drift from the timer by a few milliseconds] → Both pause at the same press and run on from the same moment, and the number is rounded up, so the bar never runs ahead of the number by a visible amount.
- [The tests use `shouldAdvanceTime`, so real time moves the fake clock and `performance.now()` a little] → The tests leave hundreds of milliseconds of slack around each whole second, and the caps keep the rest at least one millisecond, so a few real milliseconds cannot end the period early by a whole second.
- [A suspended tab or a throttled timer fires a step long after its second] → A stalled step is not caught up, and the next step runs in full, so the period then ends later than the bar, never earlier. The person keeps the chance to withdraw.
