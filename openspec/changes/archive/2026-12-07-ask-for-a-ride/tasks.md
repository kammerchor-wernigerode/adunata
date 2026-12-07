## 1. Database and server

- [x] 1.1 Add migration `0010_ask_for_a_ride.sql` with the column `needs_ride` and its check constraints as design.md describes
- [x] 1.2 Change `car` in the values of a response and in an overview row of `server/src/responses.rs` to an enum `drive`, `none`, `ride`, mapped to `car` and `needs_ride`, and validate it as the delta spec describes
- [x] 1.3 Clear `needs_ride` on a decline, also after the deadline
- [x] 1.4 Add the count `rides` to the totals
- [x] 1.5 Add the column "Seats needed", in German "Plätze gesucht", to the CSV file after "Free seats"
- [x] 1.6 Add the texts to `server/locales/en.ftl` and `server/locales/de.ftl`
- [x] 1.7 Cover the scenarios of the delta spec with tests in `server/src/responses.rs`, including a test that the database refuses a declined response with `needs_ride` and a ride with a car, and that the data of a personal link holds no ride of another member

## 2. Client

- [x] 2.1 Regenerate `client/src/api/generated/`
- [x] 2.2 Offer the third answer in `client/src/components/ResponseForm.tsx`, for members and organizers
- [x] 2.3 Name the third answer in `client/src/lib/car.ts`, `ResponseSummary.tsx` and `ownAnswer.ts`, and keep `sameResponse.ts` correct
- [x] 2.4 Add the ride sentence to `OverviewSummary.tsx` and the chip "Needs a ride N" to the group "Car" in `OverviewFilters.tsx`
- [x] 2.5 Update the integration tests of the invitation page, the overview and the organizer's form, and `client/src/api/contract.test.ts`

## 3. Documentation

- [x] 3.1 Name the third answer in the entry "Car" of `docs/arc42/12-glossary.md`
