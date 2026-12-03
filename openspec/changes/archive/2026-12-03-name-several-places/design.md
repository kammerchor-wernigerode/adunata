# Design

## Context

The location of a gathering is one text today. `server/migrations/0002_invite_members_to_gatherings.sql` stores it in the column `location` with 1 to 200 characters. `server/src/gatherings.rs` holds the field in `Gathering` and `GatheringInput`, validates it in `validate` and binds it in `bind`. `server/src/responses.rs` copies it into `InvitedGathering`. `server/src/invitations.rs` puts it into the place line of every mail through `Localizer::place` in `server/src/localization.rs` and into the sentence of the cancellation mail through the argument `location`. `server/src/calendar.rs` writes it into the line `LOCATION`. The client shows it in `GatheringForm.tsx`, `GatheringList.tsx`, `client/src/routes/_organizer/gatherings/$gatheringId/index.tsx` and `client/src/routes/invitation/index.tsx`.

The redesign prototype `gathering-form.html` with the states `#two-places`, `#three-places` and `#no-place` and the section "Mehrere Orte" of the brief `pages/forms.md`, both in the redesign folder that the local instructions name, decide layout, texts and states of the field. The merged changes `redesign-gathering-overview`, `redesign-lists` and `redesign-mail-content` are not archived yet. This change builds on their deltas and archives after them.

## Goals / Non-Goals

**Goals:** an ordered list of places from the database to every page, mail and the calendar file, and the field with entries in the form.

**Non-Goals:** a place per day, suggestions or a selection of earlier places, addresses, coordinates and links to maps, splitting stored texts. Every part of the form other than the field of the places belongs to the redesign of the forms (#149), which runs at the same time.

## Decisions

Each decision of the issue stands as written. The decisions below settle what it left open. None is architecturally significant, because an operator notices none of them and the migration runs on its own like every earlier one.

### Storage and API

- The column `places` of type `TEXT[]` replaces `location`, with the check that it holds at least one element. The per-place rules stay in the server, because a stored place may hold a comma. One column keeps the order without a second table.
- The migration adds `places`, fills it with `ARRAY[location]`, sets it not null and drops `location`.
- The API field is `places`, a list of strings, in `Gathering`, `GatheringInput` and `InvitedGathering`.

### Validation

- At most 20 places. A gathering in more towns than that is not plausible, and the limit bounds the size of a request.
- The server refuses a duplicate without regard to case instead of dropping it, because it drops and reorders nothing.
- New error codes `comma`, `duplicate` and `tooMany` in `ErrorCode` of `server/src/validation.rs`. `invalid` already maps to the text of the deadline in the form. Every error stands at the field `places` without an index, because the form shows one message for the field.

### Joining

- The client joins with `Intl.ListFormat(locale, { type: 'conjunction' })` in a helper in `client/src/l10n/`. For `de` it gives "Köln, Düsseldorf und Halle", for `en` "Köln, Düsseldorf, and Halle" and "Köln and Düsseldorf".
- The server joins in `server/src/localization.rs` with the same rules for German and English, so that pages and mails match. A unit test on each side pins the same strings for one, two, three and four places.
- `mail-place` and `cancellation-mail-body` keep their argument and get the joined text. The line `LOCATION` joins with ", " and escapes the result, so the comma between places is escaped.

### Field in the form

- The field stands in a component of its own next to `GatheringForm.tsx` in `-components/`. `GatheringForm.tsx` changes only where it names `location`: the list `fields`, the default values, the line that renders the field and a call that commits typed text at the start of `submit`, because "Save & add another" is a button of type `button` and fires no submit event. Everything else of the form stays as #149 leaves it.
- The entries use the shadcn `Button` with the variant ghost for the name and the remove button. The box around entries and input carries the styles of `Input`, as the prototype draws one field.
- The spec calls a place in the field an entry, not a chip, because the requirement "Chips" of `user-interface` describes round filters of a list.
- "Save & add another" keeps every place, because `startNext` keeps every value except the days.
- The organizer's view of one invitation shows no place line today, so it gets none. The prototype draws none there.

### Conflicts with `user-interface`

- The prototype draws the buttons of an entry 2rem on a fine pointer and 2.75rem on a coarse one. "Size of controls" asks 2.75rem for a button. The brief decided the size on purpose, so the change amends "Size of controls" with the buttons of an entry.
- The prototype draws the focus outline of the name with a gap of 1 px and of the remove button inside the button. Only its CSS states this, so "Focus indicator" holds: 2 px outline with 2 px gap.

## Risks / Trade-offs

- The API change breaks any client that sends `location`. The only client is the one in this repository, built from the same commit.
- A stored location with a comma cannot be saved until the organizer splits it. The error tells how.

## Documentation

- arc42 section 8, "Mail delivery": "titles, locations and names" becomes "titles, places and names". No other section changes.
- No decision record.
