## 1. Hook

- [x] 1.1 Track the rest of the period in milliseconds with a `setTimeout` to the next whole second in `client/src/hooks/useWithdrawPeriod.ts`, keeping `left` as whole seconds rounded up. Each step takes its lateness, measured with `performance.now()`, off the next timeout. A lateness below half a step comes off in full, and one from half a step up to just below a whole step comes off by half a step. A step that fires a whole step late or later counts as a stall, and the next step runs in full
- [x] 1.2 Add `paused` and `togglePause`. Pausing subtracts the part of the current second that passed, capped one millisecond below the step, and clears the timeout. Running on sets a timeout to the next whole second of the rest. Withdrawing, `stop` and unmounting clear the pause and send no deletion. Update the doc comment

## 2. Texts

- [x] 2.1 Add `withdraw-pause`, `withdraw-resume`, `withdraw-paused` and `withdraw-resumed` with the texts of the design to `server/locales/en.ftl` and `server/locales/de.ftl`

## 3. Shared component

- [x] 3.1 Create `client/src/components/WithdrawButtons.tsx` with the withdraw button, number and bar moved from `DeleteMember.tsx`, the second button while counting, a `flex flex-wrap gap-2` wrapper, `h-auto min-h-11 py-2 whitespace-normal` on both buttons and the hidden `role="status"` region with `sr-only`
- [x] 3.2 Pause the bar with `animation-play-state: paused` while the time stands, keeping `motion-reduce:animate-none` and `forced-colors:hidden`
- [x] 3.3 Use the component in `DeleteMember.tsx` and `DeleteSection.tsx`. Keep their notice and alert regions and their texts

## 4. Tests

- [x] 4.1 In `members.integration.test.tsx` and `sections.integration.test.tsx` cover: pause at 7 and 60000 ms send no deletion, running on deletes after 7 more seconds and not before, the bar is paused while the time stands, leaving the page while it stands sends no deletion, withdrawing while it stands sends none and shows `member-delete-withdrawn`, the focus stays on the second button after each press, and the hidden region holds one sentence per press and does not change while the timers advance
- [x] 4.2 Check that the four new keys exist in English and German, as the existing tests of the catalogs do
- [x] 4.3 Keep the existing tests that advance by 9000 ms and 1000 ms unchanged and passing
- [x] 4.4 Check the form at 320 px and at 390 px with text at 200 %: no label is cut and the page scrolls only vertically
- [x] 4.5 In `client/src/hooks/useWithdrawPeriod.integration.test.tsx` cover with fake timers: a small lateness shortens the next step, a larger one shortens it by at most half, consecutive late steps keep the cadence, a stalled step is followed by a full step, so the last second stays visible, and a pause after an overdue second keeps at least a millisecond of the rest, so the next number follows after it
