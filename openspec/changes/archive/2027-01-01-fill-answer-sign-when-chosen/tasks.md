# Tasks

## 1. Signs of the answers

- [x] 1.1 Add an end-to-end test to `client/e2e/project.e2e.ts` that opens the page of a project for an asked member and reads the computed fill and edge of the three circles in one card. Before a choice all three are outlined on the surface colour. After "Maybe" and after "No" only the circle of the chosen answer has the primary colour. Verify that it fails on an assertion without 1.2.
- [x] 1.2 Give the signs of the three options in `client/src/participation/ResponseForm.tsx` the look from design.md, outlined at rest and filled with the primary colour once chosen. Verify that the test of 1.1 passes.
- [x] 1.3 Give the sign of "I decline" in the same file the same classes. Add an end-to-end test on a personal link after the deadline. Verify that it finds the circle outlined, filled after a press and outlined again after a second press.
- [x] 1.4 Verify that `pnpm run lint`, `pnpm run build` and `pnpm run test:integration` pass in `client/` and that lists still show the filled check mark for an accepted invitation.
