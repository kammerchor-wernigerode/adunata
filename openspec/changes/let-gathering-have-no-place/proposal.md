# Proposal

## Why

An ensemble that plans a year often knows the title and the days of a gathering long before its place. Adunata refuses a gathering without a place, so an organizer waits or enters a made-up place that members then read in their mail.

## What Changes

- The form, the API and the database accept a gathering without a place. An organizer adds places later through the same form.
- The field of the places becomes optional. Its label reads "Places (optional)", in German "Orte (freiwillig)", and "Enter at least one place." goes away.
- Mails and pages of a member show "Place to follow", in German "Ort folgt", where the places would stand.
- The sentence of the cancellation mail leaves the place out.
- The gathering list, the page of a project and the overview of a gathering leave the places out, without a text in their stead.
- The calendar file holds no `LOCATION` for a gathering without a place.
- The CSV file of the overview stays as it is. It has no column for places, so the empty cell that the issue asks for has no counterpart.
- The other rules for places stay as they are.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `gatherings`: an empty list of places is valid, the field of the places is optional, rows leave out missing places, the rule on the same text everywhere covers lists with a place, and pages and mails of a member say that the place follows.
- `invitations`: the invitation mail and the reminder of a gathering without a place.
- `projects`: the row, the card and the entry in the mail of a gathering without a place.
- `responses`: the head of the overview and the calendar file without a place.
- `user-interface`: the italic line of a gathering without a place and the places among the optional fields.

## Impact

- Server: the domain of Planning, the schema of `places` in the OpenAPI document, the mails and the calendar file of Participation, both catalogs and one migration.
- Client: the form of a gathering, the gathering list, the overview, the response page, the cards of a project and the generated client.
- API: `places` in `GatheringInput` loses its lower limit, and `places` in answers can be empty.
- No new dependency.
