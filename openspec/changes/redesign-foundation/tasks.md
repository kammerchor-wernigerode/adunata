# Tasks

## 1. Tokens, type and edges

- [ ] 1.1 Replace the token values in `client/src/index.css` with the table "Token values" of design.md, add `--selected`, `--destructive-soft`, `--warning`, `--warning-soft`, `--success` and `--success-soft` to `:root`, the dark block and `@theme inline`, and remove the sidebar and chart tokens. Verify with `grep` that no file under `client/src` refers to a removed token and that `pnpm run build` passes.
- [ ] 1.2 Measure text and soft text on `--selected` in both colour schemes in the browser. Adjust the share of the primary colour in the formula until both reach 4.5:1 and verify the two computed values in the pull request description.
- [ ] 1.3 Import the italic file of Literata, set the weights and sizes of headings, `b` and `strong` in the base layer set `--radius` to 0.5rem and `--radius-xl` to 0.75rem. Verify in the browser that a heading computes to the weight 650, `strong` to 600 and the corner of a card to 12 px at the default text size.
- [ ] 1.4 Change the class strings of the components in `client/src/components/ui/` for weight, edge colour, minimum height and the focus outline, remove the variant `destructive` from `Button` with its two uses and take `text-destructive` off the failure messages in `RemindPending` and `CalendarDownload`. Verify with `grep` that `client/src` outside `components/ui/` holds no `font-bold`, no `variant="destructive"` and no `text-destructive`, that `client/src` holds no `shadow-`, `uppercase`, `tracking-` or `font-mono`, and that `pnpm run lint` passes.
- [ ] 1.5 Switch off every animation and transition under `prefers-reduced-motion` in the base layer. Verify with an integration or end-to-end test that the account menu opens without an animation while reduced motion is emulated.
- [ ] 1.6 Replace `font-semibold` in the pages and shared components by the weight the rule for type names. Verify that every integration test passes with `pnpm run test:integration`.
- [ ] 1.7 Extend `client/e2e/contrast.e2e.ts` with the alert signs against their surfaces, the edge of a chosen option against the selected surface and the focus outline in the text colour, each in both colour schemes. Verify that `pnpm run e2e` passes.

## 2. Widths, header and sections

- [ ] 2.1 Define the container sizes `reading`, `listing` and `columns` in `@theme`. Let each route state its width in `staticData` and let `RootLayout` give header, content and footer that width, with `main` as a container. Verify with an integration test in `client/src/routes/layout.integration.test.tsx` that the response page gets the reading width and the list of members the listing width.
- [ ] 2.2 Move the header to the page colour with the product name in the serif typeface and mark the current entry of `OrganizerNavigation` with the weight 600 and an underline in the primary colour. Verify with an integration test that the current entry carries `aria-current` and the classes of the mark.
- [ ] 2.3 Add the shared component `Section`, which is a card or runs edge to edge depending on its container, with the paddings and gaps of the requirement "Spacing". Wrap the existing cards and bordered blocks of every route in it and set the gap under `PageTitle` and between form fields to 1rem. Verify with an end-to-end test at 390 px, 600 px and 1280 px that a section of the response page spans the screen at 390 px and has four edges at 600 px and 1280 px.
- [ ] 2.4 Remove every `max-w-*` and every screen breakpoint from the routes and shared components, and use the container variants instead. Verify with `grep` that `client/src` outside `components/ui/` holds no `max-w-` with a size of the default scale and no `sm:`, `md:` or `lg:`.
- [ ] 2.5 Repeat the measurement of the listing width in the built overview with a gathering of 14 days and the English interface. Correct the three values in `@theme` if a column lacks room and verify that the end-to-end test `invitation.e2e.ts` for 200 % text still passes.

## 3. Restyled blocks

- [ ] 3.1 Give `Alert` the variants `error`, `warning` and `success` with their icons, show the saved line of `GatheringForm` as a success alert and mark a field error in `ui/field` with the error icon and the text colour. Verify with an integration test that each variant renders its icon with `aria-hidden` and passes axe.
- [ ] 3.2 Add the choice group variant to `ui/radio-group` with the selected surface, the primary edge, the bottom bar, the check mark and the rule for forced colours. Use it in `ResponseForm`. Verify with an integration test that the right arrow key moves the choice and that the group is a radio group named by its question.
- [ ] 3.3 Give chips one look in `ui/toggle-group` and as a variant of the radio group, with the check mark hidden from screen readers. Use it for the filters of the overview and of the list of members. Verify with the existing integration tests of both pages and one new assertion that the accessible name of a chosen chip holds no check mark.
- [ ] 3.4 Change `StatusBadge` to a round sign and the word. Verify with `StatusBadge.integration.test.tsx` that each status renders its word and a hidden sign.
- [ ] 3.5 Add an end-to-end test that walks the pages of the existing end-to-end flows and fails when an element other than an alert, its sign or an invalid field computes to one of the three alert colours. Verify that it passes and that it fails when a button gets `text-destructive` for a trial run.

## 4. Blocks for the days of a gathering

- [ ] 4.1 Add `DayStrip` with the cell per day, the short form for more than 7 days or cells below 2.5rem and the cancelled look. Verify with an integration test for 1, 7, 8, 14 and 30 days, for 7 days in a container of 288 px at 200 % text and with axe.
- [ ] 4.2 Add `PresenceBar` and `DayLabels` with firm and hatched fill, the dividers per day, the labels for short and long gatherings and the rule for forced colours. Verify with an integration test for 1, 7, 8, 14 and 30 days that the accessible name states the period, that the labels of 5 to 18 July read "5.", "12." and "18." and that the labels of 30 days in a bar of 10.5rem name the first and the last day and do not overlap.
- [ ] 4.3 Add the function for a period in words next to the other formatting in `client/src/l10n/`. Verify with a unit test for a gathering of 3 days, of 14 days and for the whole gathering, in German and English.

## 5. Frame of mails

- [ ] 5.1 Add the field `language` to `mail::Mail` and set it in every caller. Add the frame to the module `mail` and apply it in `mail::enqueue`. Verify with unit tests that the frame states `lang`, escapes the subject in its title, sets a link colour for each scheme and holds no `http` reference of its own, and with the existing integration tests of `invitations` and `access` that every mail still holds its content and links.
- [ ] 5.2 Add an integration test that reads a mail from the mail server for tests and checks that the HTML part is a complete document with the language of the member. Verify that `factory/checks.sh` passes.
- [ ] 5.3 Open one mail of each kind in the mail server for development at 320 px and at 1280 px in both colour schemes. Verify that none scrolls sideways and attach the four pictures to the pull request.

## 6. Texts

- [ ] 6.1 Set `overview-total-*` and `overview-filter-*` of the four statuses to the words of `status-*` in both catalogs. Verify with the integration test of the overview that the tally and the filter read "Zugesagt" in German.
- [ ] 6.2 Change `overview-beds-need` and `overview-beds-offer` so that each count names the bed, in both catalogs. Update `plural_forms_in_german` and `plural_forms_in_english` in `server/src/localization.rs` and `client/src/l10n/bundle.integration.test.ts` and verify that both pass.

- [ ] 6.3 Add a unit test in `server/src/localization.rs` that fails when a text of either catalog holds an exclamation mark. Verify that it passes and that it fails with a mark added for a trial run.

## 7. Documentation and reviewer

- [ ] 7.1 Update the sections "User interface" and "Mail delivery" of `docs/arc42/08-cross-cutting-concepts.md`, the scenario "Plural forms" of `docs/arc42/10-quality-requirements.md` and the glossary as design.md lists them. Verify that every relative link resolves and that the checklist of the skill `arc42` holds.
- [ ] 7.2 Change `.claude/agents/reviewer-ui.md` so that the capability `user-interface` is the measure and the neighbouring pages the second source. Verify that the file names the path of the spec and that the path exists after the specs are synced.

## 8. Integration

- [ ] 8.1 Run `factory/checks.sh` and `pnpm run e2e` in `client/`. Verify that both pass, including axe in both colour schemes and the reflow test at 200 %.
- [ ] 8.2 Look at every existing page at 390 px and 1280 px in both colour schemes. Verify that no text is cut off, no section floats without side edges and no control lost its edge, and attach the pictures to the pull request.

## Workflow follow-up

- A person checks forced colours on Windows, a screen reader on the choice group and the alert, and the frame in common mail clients, as the open questions of design.md name them.
- Archive the change together with the other merged changes in a pull request of its own.
- The changes for the response page, the overview, the lists, the forms, the sign-in pages and the mails each start from their own proposal after this change is merged.
