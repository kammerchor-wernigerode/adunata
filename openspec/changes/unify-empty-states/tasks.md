# Tasks

## 1. Shared parts

- [ ] 1.1 Add `client/src/components/ui/empty.tsx` with `pnpm exec shadcn add empty` and adapt it as design.md describes: aligned left, no icon part, no dashed edge, title as `h2`, muted description. Verify that `client/package.json` gains no package
- [ ] 1.2 Add the shared component for a list without a match in `client/src/components/` and the function that picks the sentence for members in `client/src/roster/`. Verify that no other copy of either remains in `client/src`
- [ ] 1.3 Replace `overview-reset`, `section-members-reset` and `invite-reset-search` by one key in both catalogs, and remove `line-up-empty-search`. Verify that a search for the old keys in `client/` and `server/locales/` finds nothing
- [ ] 1.4 Add the rule about empty states to the table in "User interface" of `docs/arc42/08-cross-cutting-concepts.md`. Verify that `python3 dev/markdown_links.py` prints nothing

## 2. Lists with a search

- [ ] 2.1 Use the shared parts on the overview and on the list of members and move the focus to the line with the number of rows after a reset. Verify with integration tests for the focus on both pages and for the kept search and filters being cleared after a return
- [ ] 2.2 Use the shared parts in the list "Members" of a section and in the step "Choice", whose button also chooses the view "All". Verify with an integration test for search and view "Selected" without a match, with the tick kept and the focus on the search field
- [ ] 2.3 Use the shared parts in both line-up editors, for an empty view, a search and both, and show "Nobody is in the line-up yet." for an empty line-up of a gathering. Verify with integration tests for the empty view and its reset in both editors

## 3. Gathering list and sections

- [ ] 3.1 Show the card on the gathering list without a gathering and a project and move "Create gathering" from the head into it. Verify with integration tests for the card, for a list with only a project, for a list with only a past gathering and for a failed load, which shows no card
- [ ] 3.2 Give the empty sections of both orders their new sentences, leave out "Past" and "Past projects" when empty and remove `gatherings-none`. Verify with integration tests by date and by project that no empty heading of the past stays
- [ ] 3.3 Use `empty` on the list of sections with the new sentence and remove `sections-empty-staffing`. Verify with the integration test of the empty list, in English and German

## 4. Page of a gathering and pages of a project

- [ ] 4.1 Show "Nobody was invited." for a cancelled or ended gathering without invitations and leave out the section of the invitations as design.md describes. Verify with a regression test for the cancelled gathering, which fails on an assertion without the fix, and with tests for an ended gathering, for a message after an action and for the focus after a cancellation
- [ ] 4.2 Make the sentences of "Nobody invited yet", "Nobody at this gathering yet" and of the step "Choice" muted. Verify at 390 px and at 1280 px in both colour schemes
- [ ] 4.3 Show "No upcoming gatherings." on the page behind a link to a project without a gathering. Verify with an integration test, also that a project with only past gatherings shows no such sentence

## 5. Integration

- [ ] 5.1 Adapt the end-to-end tests that read a changed text or a section that is now left out, and verify that a search for "None yet." and "Reset search and filter" without the final "s" finds nothing in `client/` and `server/locales/`
