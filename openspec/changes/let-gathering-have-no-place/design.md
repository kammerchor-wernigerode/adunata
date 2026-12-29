# Design

## Context

See `proposal.md` for the motivation. Three places refuse an empty list today. These are `Places::new` in `server/planning/domain/src/gathering_details.rs`, the constraint `gatherings_at_least_one_place` of migration 0007 and `gatheringProblems.ts` in the client. The OpenAPI document adds `minItems: 1` through `required_lines` in `server/web/src/lib.rs`, and the zod schema generated from it refuses an empty list too.

Every mail except the sentence of the cancellation mail takes its place line from `Localizer::place` in `server/src/localization.rs`. The client joins places with `joinPlaces` in `client/src/l10n/places.ts`, which also joins names of projects. Both joins return an empty text for an empty list, so an unchanged page or mail would read ", March 2027".

## Goals / Non-Goals

**Goals:**

- A missing place never leaves a stray comma, an empty line or an empty `LOCATION`.

**Non-Goals:**

- No notice to members about a place that is added later. #497 covers it.
- No reminder for an organizer.
- No column for the places in the CSV file of the overview.
- No change to the limits of 20 places and 200 characters or to the refusal of empty entries, commas, control characters and duplicates.

## Decisions

These decisions come from the issue: an empty list is valid everywhere, mails and pages of a member say that the place follows, pages of the organizer area leave the places out, the calendar file has no `LOCATION`, and neither a notice nor a reminder is built.

**The words are "Place to follow", in German "Ort folgt".** The issue proposes them. They are short enough for the place line and take month and year like a place, as in "Place to follow, March 2027". One key in the catalogs serves server and client. `Localizer::place` puts it in place of the joined places, so all mails with a place line get it at one point. The response page and the card of a project use the same key. `joinPlaces` and `joined_places` stay as they are, because they also join names of projects and know no catalog.

**A cancelled gathering keeps the same place line.** The issue names mails and pages of a member without an exception, and a missing line would read like a fault there too. A text of its own for a cancelled gathering would add a case for little gain.

**The sentence of the cancellation mail gets a second message without the place.** "Probenwochenende in Place to follow" is no sentence. A message of its own in each catalog keeps the grammar with the translator.

**The overview keeps its italic line with month and year.** The line then reads "March 2027". Dropping it would move the main heading, which `user-interface` keeps in one place. A row of the gathering list drops its line, because it holds nothing but the places.

**The field of the places is marked as optional.** `user-interface` asks for "(optional)" at each field that a form accepts empty and for `aria-required` only at required ones. So the label changes and `aria-required` goes.

**The code `required` stays for an empty entry and loses its own message.** The form never sends an empty entry, so "Enter at least one place." would be a text nobody sees, and it would be wrong. The code falls back to the general "Fill in this field.".

**The CSV file stays as it is, so one decision of the issue is not built.** The issue asks that the CSV file of the overview leaves the cell of the places empty. It assumes that the file names the places, but the file has no column for them, as "Columns of the CSV file" of `responses` lists the columns. It holds one row per member, and a place would repeat in every row. There is no cell to leave empty, and a new column only to hold an empty cell would change the file for every gathering, which the issue does not ask for. The file of a gathering without a place therefore looks like any other.

**One migration drops the constraint and ends the support of older releases.** `CONTRIBUTING.md` allows one migration for both steps until the first stable release and lets it raise the oldest version to its own number. An older release would show ", March 2027" to members and write an empty `LOCATION`, so it must not run on such data. An expand migration and a waiting contract migration would delay the feature by one release and protect no stable release.

**No arc42 section changes and no decision needs a record.** Whether a gathering has a place is behavior that the capabilities hold. No building block, interface or concept of `docs/arc42/` changes, and no decision above alters an existing record. The glossary describes a gathering by its days and not by its place.

## Risks / Trade-offs

- [A page or mail that names places is missed and shows a stray comma] → The tasks name every use of `joinPlaces` with places, and tests cover each page and mail.
- [Tests find the field by the exact name "Places"] → The integration tests of the client that do so change with the label.
- [Another branch takes the number of the migration first] → The migration, its statement on the oldest version and the pair in the test then change together.

## Migration Plan

The start of the new release drops the constraint and changes no row. An older release refuses to start on the database afterwards, so a return needs a backup from before the update.
