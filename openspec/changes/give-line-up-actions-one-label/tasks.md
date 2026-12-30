# Tasks

## 1. Labels

- [ ] 1.1 In `server/locales/en.ftl` and `server/locales/de.ftl` replace `line-up-edit` and `line-up-add-member` with `line-up-set`, `line-up-add-member-to` with `line-up-set-of` and `taken-out-edit` with `taken-out-set`, with the texts of the table in `proposal.md`. Verify that `git grep -nE "line-up-edit|line-up-add-member|taken-out-edit" -- client server` prints nothing.
- [ ] 1.2 Use the new texts in `ProjectLineUp.tsx`, `AddMember.tsx` and `EditLineUpAt.tsx`. Verify with the updated tests of 1.3 that variant, order and target of each link are as before.
- [ ] 1.3 Update the tests that quote the old labels: `projects.integration.test.tsx`, `invitation-actions.integration.test.tsx`, `overview.integration.test.tsx`, `loading.integration.test.tsx`, `client/e2e/line-up.e2e.ts` and `client/e2e/two-groups.e2e.ts`, including the German texts. The test that a cancelled or ended gathering offers no way into the line-up looks for the absence of "Set line-up". Leave the tests of the member list and of `/members/new` as they are. Verify that the client integration tests pass.
- [ ] 1.4 Follow the new name of the page in the doc comments and test names that say "Edit line-up", and in the doc comment of `AddMember`, without adding a comment line. Verify that `git grep -n "Edit line-up" -- client server docs` prints nothing once 2.1 is done and that `python3 dev/comments.py` passes with an unchanged baseline.

## 2. Documentation

- [ ] 2.1 Replace the name of the page "Edit line-up" with "Set line-up" in `docs/arc42/08-cross-cutting-concepts.md`. Verify that `python3 dev/markdown_links.py` prints nothing.

## 3. Comparison of the other labels

- [ ] 3.1 Compare every label of a button or link in both catalogs with the requirements "One label per action", "Object in the label of an action" and "Same action on another object", starting with the texts that `design.md` names. Change none of them. Verify that `## Summary` of the build report names each break with its texts and the rule it breaks, and names the open step for `.claude/agents/reviewer-ui.md` with the wording of `design.md`.
