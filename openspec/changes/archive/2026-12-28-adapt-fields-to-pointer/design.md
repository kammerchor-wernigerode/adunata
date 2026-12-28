# Design

## Context

See `proposal.md` for the motivation. `DatePicker` serves `ResponseForm` and `GatheringForm`. `NativeSelect` serves six places in four components. Tests of native fields on an iPhone and in Chrome 133 on an emulated phone with Android 16 showed:

|Finding|Where|
|-|-|
|The picker offers days outside `min` and `max`.|iPhone|
|A bare native day field is wider than its container.|iPhone|
|A native day field loses its size when it is cleared and a message appears, if it or its row has `container-type`.|Android|

## Goals / Non-Goals

**Goals:**

- The forms use one component per kind of field and do not know which kind a device gets.
- The native controls and shadcn keep their own behavior. The client adds code only where a default breaks the page or a rule of a form.

**Non-Goals:**

- The checks of all other fields and a shared mapping of reasons to texts, which issue #397 holds.
- A weekday or a text of our own inside the native day field. The day strip above the fields shows the weekdays.

## Decisions

### The media query `(pointer: coarse)` decides once

A hook `useCoarsePointer` in `client/src/hooks/` reads the media query when a field mounts. The styles of the client already use this query for the size of targets. The width of the window was rejected, because a narrow window on a computer has no better picker. Following a change of the pointer was rejected, because replacing a field in use drops the focus, and both kinds work with touch, mouse and keyboard.

### The native day field is the existing `Input`

`DatePicker` renders `Input` with `type="date"`, `min` and `max` on a coarse pointer and keeps its props. The form holds the value, and the component writes it to the field outside of React. A controlled field would also carry the value as its default, and "Reset" in the picker of iOS restores the default instead of clearing the day. `appearance-none` and `min-w-0` keep it inside the form on the iPhone. An icon of a calendar lies at its end like the chevron of `NativeSelect`, because an empty field on the iPhone shows nothing. Neither the field nor its row gets `container-type`.

A prototype with the weekday inside the field and a draft of its own for typed dates was rejected. It needed measured widths, a delayed hand-over and rules for focus and announcements, all for people who type a date on a touch device.

### The forms check days on saving

The checks run with the other checks of each form and show their message in the same way. `ResponseForm` adds the day outside the gathering to `incomplete()`. `GatheringForm` checks title, places, first and last day before it sends, next to the check of the deadline, and reuses the texts it has for the reasons of the server. The stored first day of a running gathering stays allowed, as on the server. The form of a gathering of one day shows no day, so a message about the day would leave nothing to change. It leaves out a stored end on another day instead. It derives this from the current days of the gathering, which may change while the form is open.

The day of the deadline is derived from the number. A day that is too late has no number, so the form keeps that day by itself, empties the number and refuses to save until the day changes. Going back to the previous day was rejected, because a press of "Save" would then store a deadline that nobody chose.

### The select of shadcn with few additions

`shadcn add select` brings `client/src/components/ui/select.tsx`. A new component `SelectField` in `client/src/components/` takes the options as data and renders `NativeSelect` or `Select`. The forms with React Hook Form change from `register` to `Controller`, because `Select` has no ref to a native element that `register` could read.

|Addition|Reason|
|-|-|
|`SelectContent` passes `getNonce()` to its viewport.|The viewport renders a style element that the Content Security Policy refuses without the nonce.|
|`SelectField` maps the empty value to a value of its own inside.|Radix refuses an option with an empty value.|
|The list carries the label of its field as `aria-label`.|axe reports a list without a name.|
|The colours and sizes of the menus and a class for the page colour in the overview.|The capability `user-interface` asks for them.|

### Architecture documentation

`docs/arc42/08-cross-cutting-concepts.md`, section "User interface", gets one rule: day fields and selects follow the primary pointer, because people know the controls of their device. No decision needs a record, because this section holds the subject.

### Tests

jsdom has no `matchMedia`, so `client/src/testing/jsdom.ts` gets one that reports a fine pointer unless a test sets another. End-to-end tests emulate a phone with `hasTouch` and `isMobile`, as `client/e2e/settings.e2e.ts` does.

## Risks / Trade-offs

- [Members on an iPhone see days in the picker that they cannot choose] → The form refuses them on saving and names the possible days.
- [Somebody who types a date on a touch device sees other days move while they type] → The shift counts from the last first day that was complete, so the last day is right once the date is complete.
- [An empty day field on the iPhone shows only an icon] → The label stands above it. The last day to answer has a label only for screen readers. The question and the hint around it explain it.
- [VoiceOver, an iPad with a keyboard and Firefox on Android stay unchecked, because no such setup is available] → The fields are native controls without additions of our own. The pull request names the checks as open.
