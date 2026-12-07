## Context

`server/migrations/0006_state_car_and_free_seats.sql` stores `car` as a nullable boolean and `free_seats` as a number from 0 to 8. Two check constraints refuse a declined response with a car or free seats and tie the free seats to `car IS TRUE`. `server/src/responses.rs` carries `car` as `Option<bool>` in the values of a response and in an overview row, and counts `cars` and `freeSeats` in the totals. The client renders the car through `client/src/lib/car.ts`, `ResponseForm.tsx`, `ResponseSummary.tsx`, `ownAnswer.ts`, `OverviewSummary.tsx` and `OverviewFilters.tsx`. Beds already have three answers, carried as the text `need`, `offer` or `none`.

## Goals / Non-Goals

**Goals:**
- A member who comes can say that they look for a ride, and organizers see and count it.
- Stored responses keep their meaning without any conversion.

**Non-Goals:**
- Pairs of driver and passenger, a view of rides for members, a mail about rides.

## Decisions

Decisions taken from the issue, kept as they stand:
- The car question gets a third answer for a member who looks for a ride.
- Only organizers see who looks for a ride, as for car and free seats.
- Adunata counts demand and supply and records no pairs of driver and passenger.
- The overview counts the members who look for a ride next to the free seats and offers a filter for them in the group "Car", in German "Auto".
- The CSV file names the third answer.
- A stored response keeps its meaning. A member without a car is not looking for a ride until they say so.

Decisions of this design:

1. **Database: a new column `needs_ride BOOLEAN NOT NULL DEFAULT false`.** Constraints: `needs_ride` implies `car IS FALSE`, and a declined response has `needs_ride` false. Existing rows get false, so a response without a car stays without a car and a response without a statement stays without one. Changing `car` to text would rewrite every row, which the scope forbids. Not architecturally significant, because migrations run on start as before and no operator notices the column.
2. **API: `car` becomes a text enum `drive`, `none` or `ride`, null without a statement**, in the values of a response and in an overview row. It mirrors `beds`, so the client handles three answers with one field and cannot send a contradictory pair. The server maps `drive` to `car` true, `none` to `car` false and `ride` to `car` false with `needs_ride` true. `freeSeats` belongs only to `drive` and is dropped otherwise, as it is dropped for no car today. Not architecturally significant, because the client is the only consumer of the API and ships with the server.
3. **Totals: a new count `rides`** of attending members who look for a ride. It adds to neither `cars` nor `freeSeats`.
4. **Summary: a second sentence after the car sentence**, "One member needs a ride." or "N members need a ride.", in German "Ein Mitglied sucht eine Mitfahrt." or "N Mitglieder suchen eine Mitfahrt.", shown only when the count is above 0. The car sentence stays as it is.
5. **CSV: a new column "Seats needed", in German "Plätze gesucht", right after "Free seats"**. It holds `1` for a member who looks for a ride and is empty otherwise. It follows the pair "Beds needed" and "Beds offered", and a spreadsheet can sum it against the free seats. The free seats cell stays empty for such a member.
6. **Texts**, proposed in the style of the catalogs, which the author may correct on the pull request:
    - answer: "Looking for a ride", in German "Suche Mitfahrgelegenheit"
    - row detail: "needs a ride", in German "sucht Mitfahrt"
    - chip: "Needs a ride N", in German "Sucht Mitfahrt N"
    - confirmation, under "Car", in German "Auto": "Looking for a ride", in German "Suche Mitfahrgelegenheit"
    - own response in a sentence: "looking for a ride", in German "sucht Mitfahrt"

No decision of this change is architecturally significant, so it drafts no record.

## Architecture documentation

- `docs/arc42/12-glossary.md`: the entry "Car" names the third answer, looking for a ride.
- No other section changes. The runtime view already names the car as one step of a response.

## Risks / Trade-offs

- [The API change breaks a client of an older build] → The client ships with the server and regenerates from the OpenAPI document. No other consumer exists.
- [Two columns encode one answer in the database] → The check constraints refuse every combination that has no meaning, and the server is the only writer.
- [Inserting a CSV column moves the comment column] → Spreadsheets read the heading row. The heading scenarios name the new order.

## Migration Plan

One additive migration. Rollback drops the column and its constraints. No data is converted.
