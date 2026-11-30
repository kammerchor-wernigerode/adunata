# Tasks

## 1. Tokens, type and edges

- [x] 1.1 Replace the token values in `client/src/index.css` with the table "Token values" of design.md, add `--selected`, `--destructive-soft`, `--warning`, `--warning-soft`, `--success` and `--success-soft` to `:root`, the dark block and `@theme inline`, and remove the sidebar and chart tokens. Verify with `grep` that no file under `client/src` refers to a removed token and that `pnpm run build` passes.
- [ ] 1.2 In a worktree that runs its own services, measure text and soft text on `--selected` in both colour schemes in the browser. Adjust the share of the primary colour in the formula until both reach 4.5:1 and verify the two computed values in the pull request description.
- [x] 1.3 Import the italic file of Literata, set the weights and sizes of headings, `b` and `strong` in the base layer, and set `--radius` to 0.5rem and `--radius-xl` to 0.75rem. Verify in the browser that a heading computes to the weight 650, `strong` to 600 and the corner of a card to 12 px at the default text size.
- [x] 1.4 Change the class strings of the components in `client/src/components/ui/` for weight, edge colour, minimum height and the focus outline, remove the variant `destructive` from `Button` with its two uses and take `text-destructive` off the failure messages in `RemindPending` and `CalendarDownload`. Give the variant `link` of `Button` and every anchor the text colour, the weight 500 and an underline, and give a disabled control a solid edge and the soft text colour. Verify with `grep` that `client/src` outside `components/ui/` holds no `font-bold`, no `variant="destructive"` and no `text-destructive`, that `client/src` holds no `shadow-`, `blur`, `uppercase`, `tracking-`, `font-mono` or `text-primary` on a link, and that `pnpm run lint` passes.
- [x] 1.5 Switch off every animation and transition under `prefers-reduced-motion` in the base layer. Verify with an integration or end-to-end test that the account menu opens without an animation while reduced motion is emulated.
- [x] 1.6 Replace `font-semibold` in the pages and shared components by the weight the rule for type names. Verify that every integration test passes with `pnpm run test:integration`.
- [x] 1.7 Extend `client/e2e/contrast.e2e.ts` with the alert signs against their surfaces, the edge of a chosen option against the selected surface and the focus outline in the text colour, each in both colour schemes. Verify that `pnpm run e2e` passes.

## 2. Widths, header and sections

- [x] 2.1 Define the container sizes `reading`, `listing`, `columns` and `field` in `@theme`. Let each route state its width in `staticData` and let `RootLayout` give header, content and footer that width. Make a wrapper around `main` that spans the viewport without padding the query container, and let `main` carry the maximum width and the gutter. Verify with an integration test in `client/src/routes/layout.integration.test.tsx` that the response page gets the reading width and the list of members the listing width.
- [x] 2.2 Move the header to the page colour with the product name in the serif typeface and mark the current entry of `OrganizerNavigation` with the weight 600 and an underline in the primary colour. Verify with an integration test that the current entry carries `aria-current` and the classes of the mark.
- [x] 2.3 Add the shared component `Section`, which is a card or runs edge to edge depending on its container, with the paddings and gaps of the requirement "Spacing". Wrap the existing cards and bordered blocks of every route in it and set the gap under `PageTitle` and between form fields to 1rem. Verify with an end-to-end test at 390 px, 600 px and 1280 px that a section of the response page spans the screen at 390 px and has four edges at 600 px and 1280 px.
- [x] 2.4 Remove every `max-w-*` and every screen breakpoint from the routes and shared components, and use the container variants and the named widths instead. Give the description of a gathering above its overview `max-w-reading` and the search field of the list of members `max-w-field`. Verify with `grep` that `client/src` outside `components/ui/` holds no `max-w-` with a size of the default scale and no `sm:`, `md:` or `lg:`.
- [x] 2.5 Repeat the measurement of the listing width in the built overview with a gathering of 14 days and the English interface. Correct the three values in `@theme` if a column lacks room and verify that the end-to-end test `invitation.e2e.ts` for 200 % text still passes.

## 3. Restyled blocks

- [x] 3.1 Give `Alert` the variants `error`, `warning` and `success` with their icons and remove its fixed role. Show the saved line of `GatheringForm` as a success alert inside its existing region with `role="status"`, and mark a field error in `ui/field` with the error icon in the error colour and the message in the text colour. Verify with an integration test that each variant renders its icon with `aria-hidden`, that an alert has no role of its own, that the saved line is announced through `role="status"` and that the page passes axe.
- [x] 3.2 Add the choice group variant to `ui/radio-group` with the selected surface, the primary edge, the bottom bar, the check mark and the rule for forced colours. Use it in `ResponseForm`. Verify with an integration test that the right arrow key moves the choice and that the group is a radio group named by its question.
- [x] 3.3 Give chips one look in `ui/toggle-group` and as a variant of the radio group, with the check mark hidden from screen readers. Use it for the filters of the overview and of the list of members. Verify with the existing integration tests of both pages and one new assertion that the accessible name of a chosen chip holds no check mark.
- [x] 3.4 Change `StatusBadge` to a round sign and the word. Show a tentative name in `Attendees` with a solid edge and the sign for tentative in place of the dashed edge. Verify with `StatusBadge.integration.test.tsx` that each status renders its word and a hidden sign, and with the integration test of the response page that a tentative name keeps its hidden word.
- [x] 3.5 Set the place of the gathering on the response page in the italic serif typeface. Verify in the end-to-end test of the response page that the place computes to an italic font style and the heading font.
- [x] 3.6 Add an end-to-end test that walks the pages of the existing end-to-end flows and fails when an element computes to one of the three alert colours, apart from the surface and edge of an alert, a sign and the edge of an invalid field. Verify that it passes and that it fails when a button gets `text-destructive` for a trial run.

## 4. Blocks for the days of a gathering

- [x] 4.1 Move `DayStrip` from the route of the response page to `client/src/components/` and give it the cell per day, the short form for more than 7 days or cells below 2.5rem and the cancelled look. Verify with an integration test the cells for 1, 7, 8, 14 and 30 days, the accessible name and axe.
- [x] 4.2 Add `PresenceBar` and `DayLabels` to `client/src/components/` with firm and hatched fill, the dividers per day and the rule for forced colours, and a pure function that chooses the labels from the days and the width of the bar. Verify with a unit test of the function that 5 to 18 July gives "5.", "12." and "18.", that 30 days at 10.5rem keep the first and the last day and that no two chosen labels are closer than a label is wide. Verify with an integration test for 1, 7, 8, 14 and 30 days that the accessible name states the period.
- [x] 4.3 Add the function for a period in words next to the other formatting in `client/src/l10n/`. Verify with a unit test for a gathering of 3 days, of 14 days and for the whole gathering, in German and English.
- [x] 4.4 Use `PresenceBar`, `DayLabels` and the period in words in `Period` of the overview in place of its bar and its text. Verify with the integration test of the overview that a row names its period as before for a gathering of 3 days and with the date for a gathering of 14 days.
- [x] 4.5 Add end-to-end tests for what needs a layout. Verify that the response page of a gathering of 7 days at 320 px with the text at 200 % shows the short form of the day strip and scrolls only vertically, and that the labels above the bars of an overview of 14 days do not overlap at 390 px and at 1280 px.

## 5. Frame of mails

- [x] 5.1 Add the field `language` to `mail::Mail` and set it in every caller. Add the frame to the module `mail` and apply it in `mail::enqueue`. Verify with unit tests that the frame states `lang`, escapes the subject in its title, marks its tables with `role="presentation"`, sets a link colour for each scheme and holds no `http` reference of its own, and with the existing integration tests of `invitations` and `access` that every mail still holds its content and links.
- [x] 5.2 Add an integration test that reads a mail from the mail server for tests and checks that the HTML part is a complete document with the language of the member. Verify that `factory/checks.sh` passes in the root of the repository.
- [ ] 5.3 In a worktree that runs its own services, open one mail of each kind in the mail server for development at 320 px and at 1280 px in both colour schemes. Verify that none scrolls sideways and attach the pictures to the pull request.

## 6. Texts

- [x] 6.1 Change `overview-beds-need`, `overview-beds-offer`, `overview-bed-surplus` and `overview-bed-shortage` so that each count names the bed, in both catalogs. Update `plural_forms_in_german` and `plural_forms_in_english` in `server/src/localization.rs` and `client/src/l10n/bundle.integration.test.ts` and verify that both pass.
- [x] 6.2 Change `invitation-resent` and `invitation-revoked` so that each repeats the verb of its button, in both catalogs. Compare every other confirmation of the catalogs with its button and correct the ones that use another verb. Verify with the integration test of the overview that the confirmation after "Link widerrufen" holds "widerrufen".
- [x] 6.3 Add a unit test in `server/src/localization.rs` that fails when a text of either catalog holds an exclamation mark. Verify that it passes and that it fails with a mark added for a trial run.

## 7. Documentation and reviewer

- [x] 7.1 Update the sections "User interface" and "Mail delivery" of `docs/arc42/08-cross-cutting-concepts.md`, the scenario "Plural forms" of `docs/arc42/10-quality-requirements.md` with its link to `bundle.integration.test.ts`, and the glossary as design.md lists them. Verify that every relative link resolves and that the checklist of the skill `arc42` holds.
- [x] 7.2 Change `.claude/agents/reviewer-ui.md` so that the capability `user-interface` is the measure and the neighbouring pages the second source. Verify that the file names the path `openspec/specs/user-interface/spec.md`.

## 8. Integration

- [x] 8.1 Run `factory/checks.sh` in the root of the repository and `pnpm run e2e` in `client/`. Verify that both pass, including axe in both colour schemes and the reflow test at 200 %.
- [ ] 8.2 In a worktree that runs its own services, look at every existing page at 390 px and 1280 px in both colour schemes. Verify that no text is cut off, no section floats without side edges and no control lost its edge, and attach the pictures to the pull request.

## Workflow follow-up

- A person checks forced colours on Windows, a screen reader on the choice group and the alert, and the frame in common mail clients, as the open questions of design.md name them.
- Archive this change in a pull request of its own right after its merge. The reviewer for visual design and the changes for the pages need the capability `user-interface` under `openspec/specs/`.
- The changes for the response page, the overview, the lists, the forms, the sign-in pages and the mails each start from their own proposal after that archive.
