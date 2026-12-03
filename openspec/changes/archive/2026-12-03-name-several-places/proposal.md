# Proposal

## Why

A gathering can take place at more than one place, such as a concert weekend in two towns. Adunata stores the location as one free text, so organizers separate places by hand with `/`, `+` or `und`, and no page, mail or calendar file can show them in one consistent way.

## What Changes

- **BREAKING** for the API: a gathering has an ordered list `places` instead of the text `location`. `Gathering`, `GatheringInput` and `InvitedGathering` change.
- A migration turns each stored location into a list with that one place, unchanged. It splits nothing.
- The server refuses an empty list, a place that is empty or longer than 200 characters, a place with a comma, the same place twice without regard to case and more than 20 places. Each error stands at the field `places`.
- The form replaces the field for the location by the field "Orte" with one entry per place, as the redesign prototype draws it. Comma, Enter, paste, leaving the field and saving turn typed text into entries. "Save & add another" keeps every place.
- The gathering list, the overview, the response page and the mails show the places joined in the language of the reader, such as "Köln, Düsseldorf und Halle". The server and the client give the same text.
- The line `LOCATION` of the calendar file holds every place, joined by a comma and a space.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `gatherings`: "Gathering data" holds places instead of a location. New requirements for the places, their validation, the field in the form and the joined text on pages and in mails. "Save and add another gathering" and "Form after Save & add another" keep the places.
- `invitations`: "Invitation mail" names the places.
- `responses`: "Content of the calendar file" gets an example with two places.
- `user-interface`: "Size of controls" allows the smaller buttons of an entry of the field of places on a fine pointer.

## Impact

- Server: a new migration in `server/migrations/`, `server/src/gatherings.rs`, `server/src/validation.rs`, `server/src/responses.rs`, `server/src/invitations.rs`, `server/src/localization.rs`, `server/src/calendar.rs`, `server/locales/de.ftl` and `server/locales/en.ftl`.
- API: `client/openapi.json` and the code Orval generates in `client/src/api/generated/`.
- Client: a new component for the field of places next to `GatheringForm.tsx`, a small change to `GatheringForm.tsx`, a join in `client/src/l10n/`, `GatheringList.tsx`, the route of one gathering and the response page.
- Docs: the section "Mail delivery" of `docs/arc42/08-cross-cutting-concepts.md`.
