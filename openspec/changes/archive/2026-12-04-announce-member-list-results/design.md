## Context

`client/src/routes/_organizer/members/index.tsx` renders the count as `<p ref={count} role="status" tabIndex={-1}>` with the text `members-range`. `turn` focuses it after a page turn. A second `<p role="status">` announces the copy result with `members-mail-copied` or `members-copy-failed`. The copy button takes `members-mail-copied` as its name while `copiedKey === member.id`, else `members-copy-mail` with the member's name. The texts live in `server/locales/de.ftl` and `server/locales/en.ftl`. `members.integration.test.tsx` finds the count as the first and the copy region as the second element with the role `status`.

## Goals / Non-Goals

**Goals:** announce the count of a search once after typing pauses, and name the member on the confirmed copy button.

**Non-Goals:** counters of other pages, checks with real screen readers, announcing the empty result of a search. Intake left these out.

## Decisions

### Split the visible count from its announcement

The visible count becomes a `<p tabIndex={-1}>` without a role. It keeps the ref, the focus after a page turn and the text it has today, and it updates on every key press. Next to it a `<p role="status" className="sr-only">` holds the announced count. Its text follows the visible count at once after a change of the filter or a page turn. After a change of the search it follows only once the search has not changed for 500 ms. The element stays in the DOM at all times so that screen readers keep observing it. A visually hidden status region already exists in `client/src/components/ResponseForm.tsx`, so this reuses a known pattern.

Alternative: keep one element and delay its whole text. Rejected, because intake requires the visible count to keep updating on every key press.

Alternative: `useDeferredValue` from React. Rejected, because it defers by render priority, not by a pause in typing.

The delay is a `setTimeout` in the page, cleared on each new key press. No new hook or dependency, because only this page needs it. The 500 ms is a fixed value, which lies in the range that common guidance for live search names.

Not architecturally significant, because no operator and no running instance behaves differently beyond the timing of a screen reader announcement.

### Name the member in the confirmed button

A new text `members-mail-copied-of` with the variable `name` gives the button its name while it shows the check mark: "Mail address of { $name } copied" and "Mailadresse von { $name } kopiert". The copy status region keeps `members-mail-copied` and `members-copy-failed` unchanged, because the requirement "Copy mail address of a member" fixes them.

Not architecturally significant, because it changes one text of the user interface.

## arc42

`docs/arc42/08-cross-cutting-concepts.md` lists the accessibility rules of the user interface. Add a row: a status region whose text follows typing announces only after typing pauses, so a screen reader does not repeat it on each key press. No other section changes.

## Risks / Trade-offs

- A screen reader user who types and stops for less than 500 ms hears no count until the pause. Accepted, because the count arrives once typing stops.
- Tests must wait for the delay. Fake timers or `waitFor` cover it.
