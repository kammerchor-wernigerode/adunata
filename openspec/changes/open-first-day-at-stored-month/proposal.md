# Proposal

## Why

Organizers enter several gatherings of a season one after the other with "Save & add another", in German "Speichern & Weiter". The next gathering is usually close to the one before, but the calendar of the first day opens at the current month each time. An organizer who plans next autumn pages through the same months for every gathering.

## What Changes

- After "Save & add another" the calendar of the first day opens at the month of the first day of the gathering just stored. No day is chosen, as today.
- The native day field on a touch device, the other calendars of the form and a form that is opened anew stay as they are.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `gatherings`: "Days offered by the form of a gathering" also says at which month the calendar of the first day opens after "Save & add another".

## Impact

- `client/src/components/DatePicker.tsx` and `client/src/routes/_organizer/gatherings/-components/GatheringForm.tsx`, with tests in `client/src/routes/_organizer/gatherings/gatherings.integration.test.tsx`.
- No change to the server, the API, stored data, texts or dependencies.
