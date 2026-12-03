# Design

## Context

The prototype is `v9-1/gathering-form.html` with `#tage-1`, `#tage-7` and `#tage-14` and `v9-1/member-form.html` with `#sicher`, in the redesign folder that the local instructions name. The brief is `pages/forms.md`, and the rules for all pages are in `pages/README.md` next to it. The prototype decides layout, texts and states, never scope.

`GatheringForm.tsx` in `client/src/routes/_organizer/gatherings/-components/` holds title, `PlacesField` from `name-several-places`, description, first and last day with `DatePicker`, and the deadline as number, unit and calendar. `deadline.ts` computes between them. A refused save is a `<p role="alert">`. `MemberForm.tsx` and `DeleteMember.tsx` in `client/src/routes/_organizer/members/-components/` hold the member form and the deletion with a second step. `MemberForm` already navigates to `/members` with `state: { deleted: name }` after a deletion, and the member list shows its success alert. `DayStrip`, `Alert` and `useSubmission` exist in `client/src/components/` and `client/src/hooks/`.

## Goals / Non-Goals

**Goals:**

- Both forms as the prototype draws them, built from `Section`, `Field`, `Alert`, `DayStrip`, `DatePicker`, `NativeSelect` and `Button`.
- Deleting a member with ten seconds to withdraw instead of a question.

**Non-Goals:**

- Behaviour of the places field. Only its look follows the prototype.
- Cancelling a gathering, which stays on the overview.
- Restoring a deleted member (#129). The member list and its alert.
- Any change to API, database or mails.

## Decisions

### Decisions taken from the issue

These come from the issue and its intake and stand as written.

- The prototype decides layout, texts and states, never scope. "Speichern & Weiter", the calendar for the last day to answer, the language of the mails and the role of an organizer stay.
- Day and time use date picker and time field, never selects.
- A requirement of `user-interface` wins over a detail that the prototype breaks by accident.
- A form locks every field while it saves and shows afterwards the values the server reports.
- No dialog asks before a deletion. "Mitglied löschen" turns into "Löschen widerrufen" for ten seconds with a running bar in the primary colour, a number in `aria-hidden` and a warning `Alert` with `role="status"` below. The hint names no seconds, mentions the member list and is not announced every second. Withdrawing reports that the member stays. The button stays neutral. In forced colours the bar disappears.
- After the deletion the member list opens with its success alert through the navigation state `deleted`.
- The mail error begins with "Diese Mailadresse ist unvollständig." The field has `aria-invalid` and an edge of 2 px from `ui/field`.
- The deadline asks "Wie lange vor dem ersten Tag endet die Frist?". The last day to answer comes from the days in the form.
- "Aktiv" gets the hint "Nur aktive Mitglieder bekommen Einladungen.".
- Every select uses `NativeSelect`. Refused saves become an `Alert` of the kind error.
- The places field with entries from `name-several-places` stays and takes the look of the prototype (feedback of the author: #149 builds after #140).

### Issue wins over the prototype

The prototype says "in 10 Sekunden" and draws the delete button in a warning colour. The issue names no seconds, adds "Danach geht es zur Mitgliederliste." and keeps the button neutral. The hint therefore reads "{ name } wird gleich gelöscht. Drücke den Knopf noch einmal, um das zu widerrufen. Danach geht es zur Mitgliederliste.".

### "Page about one gathering" gets wording for a form

The prototype shows title and places as fields and no italic line above them. An italic line in a form would repeat what the fields already say and would lag behind typing. The requirement therefore exempts the form from the italic line and pins the day strip below the day fields, as the prototype draws it.

### Deletion sends after the period, on the open page

The request goes out only when ten seconds end while `DeleteMember` is mounted. Unmounting clears the timer, so leaving the page withdraws. The alternative, deleting at once and restoring on withdrawal, needs a trash bin on the server, which is #129. A refused deletion returns the button and shows the reason in the error region of the form.

The timer counts with one interval of one second. The visible number updates each second inside `aria-hidden`. The warning alert is rendered once when the period starts and its text does not change, so a screen reader announces it once.

### Bar and reduced motion

The bar is a child of the button with a CSS transition of its width over ten seconds, coloured `bg-primary`. Under `prefers-reduced-motion` it has no transition and stays full, and the number still counts. Under `forced-colors: active` it is hidden. Hint and number carry the meaning.

### Day strip from `DayStrip`

The form reuses `DayStrip` with the chosen days. It renders only when both days are set and the last day is not before the first.

### Sentence of the last day to answer

The sentence uses `lastDayToAnswer` of `deadline.ts` and formats the day like the calendar (`weekday short, day, month long, year`). It replaces the long hint "Tage oder Wochen vor dem ersten Tag. Leer heißt keine Frist. Absagen bleiben danach möglich.", whose parts now stand in the question, the hint "Leer heißt keine Frist." and "Danach können Mitglieder nur noch absagen.".

### Locking fields

Each form wraps its fields in a `fieldset disabled={isSubmitting}` or passes `disabled` to every control. `DatePicker` and `PlacesField` take the flag through their props. The builder picks the one that disables every control including both calendars.

### Architecture

No decision here is architecturally significant as ADR 0001 defines it. An operator and a running instance notice no change, since the API, the database and the configuration stay. The change drafts no record.

arc42: `docs/arc42/08-cross-cutting-concepts.md` describes deleting a member through foreign keys. It stays true, so no section changes.

## Risks / Trade-offs

- [Ten seconds without a trash bin] A member is gone for good after ten seconds. `prefers-reduced-motion` stops only the bar, not the period. → The visible hint, the number and the neutral button that keeps the focus. A person checks with VoiceOver and NVDA at slow speech whether withdrawing works in time. #129 adds a trash bin later.
- [Tab closed during the period] Closing the tab withdraws the deletion silently. → Acceptable, because nothing is lost and the member list still shows the member.
- [Overflow at 390 px] The brief of `name-several-places` reports that the row of the deadline overflows at 390 px and 200 % text. → A scenario of "Texts of the deadline in the form" covers it.
