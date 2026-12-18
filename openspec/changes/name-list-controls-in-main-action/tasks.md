## 1. Spec

- [x] 1.1 Confirm that `client/src/components/Paging.tsx` still renders "Previous" and "Next" with the button variant `outline` and that no client file changes, verified with `git diff --stat origin/main -- client` printing nothing
- [x] 1.2 Confirm that the delta spec of this change validates, verified with `openspec validate name-list-controls-in-main-action --strict`

## Workflow follow-up

- Archive the change after merge, which writes the new wording of the scenario "Main action" into `openspec/specs/user-interface/spec.md`.
