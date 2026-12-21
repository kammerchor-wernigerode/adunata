## 1. Spec

- [x] 1.1 Confirm that `client/src/components/Paging.tsx` still renders "Previous" and "Next" with the button variant `outline` and that no file under `client/src` changes, verified with `grep -c 'variant="outline"' client/src/components/Paging.tsx` printing 2 and `git diff --stat origin/main...HEAD -- client/src` printing nothing
- [x] 1.2 Confirm that the delta spec of this change validates, verified with `openspec validate name-list-controls-in-main-action --strict`

## 2. Test

- [x] 2.1 Add an end-to-end test to `client/e2e/member-list.e2e.ts` that opens the second page of a member list longer than one page and checks that "Previous" and "Next" have the background colour of a card and an edge of 1 px in light and in dark colours

## Workflow follow-up

- Archive the change after merge, which writes the new wording of the scenario "Main action" and of the requirement "Controls of a list on the page colour" into `openspec/specs/user-interface/spec.md`.
