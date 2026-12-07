# Tasks

## 1. Texts

- [ ] 1.1 Add the texts of the block to `server/locales/en.ftl` and `server/locales/de.ftl` as `design.md` names them, with plurals where a number decides the form
- [ ] 1.2 Add the sentence of the empty list of sections to both catalogs

## 2. Block

- [ ] 2.1 Add a pure helper that counts the invited members of a section per status with `inSection` and builds the parts of the sentence, with unit tests for every part, parts with zero and a section without members
- [ ] 2.2 Add the storage of the fold choice next to the block, modelled on `pastYearsStorage.ts`, with a unit test for invalid stored data
- [ ] 2.3 Add the component of the block in `-components/` with heading, explaining line, legend, rows, boxes in groups of five and the two buttons
- [ ] 2.4 Add the CSS of the boxes to `client/src/index.css` with the shapes of the tally bar, both sizes, the edge of a pending box and forced colours
- [ ] 2.5 Place the block in `Overview.tsx` between summary and search, pass it the criteria, and move the focus to the count and scroll it into view after either button
- [ ] 2.6 Fold the block below 48rem with `useWidthInRem`, apply the rule of 6 sections and the remembered choice, and store a choice only on a press of the heading

## 3. Settings

- [ ] 3.1 Show the new sentence in the empty list of `client/src/routes/_organizer/settings/sections/index.tsx` and extend `sections.integration.test.tsx`

## 4. Tests

- [ ] 4.1 Extend `overview.integration.test.tsx` with the scenarios of the block: rows and order, no block without sections, the sentence, both buttons, focus on the count, and the counts equal to the chips
- [ ] 4.2 Add integration tests for the fold: folded with 13 sections, unfolded with 4, remembered choice, no stored choice after opening
- [ ] 4.3 Extend `client/e2e/contrast.e2e.ts` with the boxes in light and dark and the end-to-end checks of `client/e2e/type.e2e.ts` or the overview with 4 and 13 sections, a section of more than 25 members, 390 px at 200 % and forced colours
