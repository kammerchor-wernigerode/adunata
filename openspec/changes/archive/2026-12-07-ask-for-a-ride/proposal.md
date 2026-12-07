## Why

A member states whether they come by car and how many seats are free, but a member without a car cannot say that they need a ride. The overview therefore shows the supply of seats and never the demand, so an organizer cannot see whether the seats are enough.

## What Changes

- The car question gets a third answer, "Looking for a ride", in German "Suche Mitfahrgelegenheit", next to "Yes, by car" and "No car". The organizer's form offers the same three.
- **BREAKING** for the API: the field `car` of a response and of an overview row changes from a boolean to one of `drive`, `none` and `ride`, or null without a statement.
- The confirmation and the read-only view of a member's own response name the third answer.
- The overview row says "needs a ride", the summary counts the members who look for a ride, and the filter group "Car", in German "Auto", gains the chip "Needs a ride N", in German "Sucht Mitfahrt N".
- The CSV file gains the column "Seats needed", in German "Plätze gesucht", which holds `1` for a member who looks for a ride.
- Only organizers see who looks for a ride. Stored responses keep their meaning, and the migration converts no row.

Not part of this change: assigning passengers to drivers, showing drivers or passengers to other members, and a mail about rides.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `responses`: the car question, the decline, the confirmation, the attendees visible to members, the car detail and the filters of the overview and the columns of the CSV file.

## Impact

- `server/migrations/`: a new migration adds a column and check constraints to `responses`.
- `server/src/responses.rs`: the values of a response, validation, the overview rows, the totals and the CSV file.
- `server/locales/en.ftl` and `server/locales/de.ftl`: new texts.
- `client/src/api/generated/`: regenerated from the OpenAPI document.
- `client/src/components/ResponseForm.tsx`, `client/src/lib/car.ts`, `client/src/routes/invitation/-components/` and the overview components under `client/src/routes/_organizer/gatherings/$gatheringId/-components/`.
- `docs/arc42/12-glossary.md`: the entry "Car".
