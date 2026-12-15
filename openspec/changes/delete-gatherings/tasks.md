# Tasks

## 1. Server

- [x] 1.1 In `server/src/invitations.rs`, let `cancellation_mail` take the invitation id as `Option<i64>`, keep `cancel_gathering` passing `Some(invitation_id)`, and add the `pub` function that cancels an open gathering in the caller's transaction and queues its cancellation mails without an invitation, as design.md describes. Verify that the existing tests of the cancellation pass unchanged.
- [x] 1.2 In `server/src/gatherings.rs`, add `delete_gathering` for `DELETE /api/gatherings/{id}` with its `utoipa` path (204, 401, 404) to `routes!(get_gathering, change_gathering, delete_gathering)`, and the function that locks with `find_for_update`, queues the mails of an open gathering through 1.1 and deletes the row in one transaction, in the order of design.md. Verify with the tests of 1.3.
- [x] 1.3 Add integration tests in `server/src/gatherings.rs` for the scenarios of "Delete gatherings" and "Mail on deleting an open gathering": 401 without a session, 404 for an unknown id, an open gathering with two notified, one not notified and one taken-out invitation (two mails with an empty `invitation_id`, the member, the subject of a cancellation and a calendar file with `STATUS:CANCELLED` and `SEQUENCE:1`), every row of the referring tables gone and the project kept, a waiting invitation mail dropped, a cancelled gathering whose waiting cancellation mail goes with no new mail, an ended gathering without mail, and a queued mail that the delivery sends after the gathering is gone. Verify with `cargo test` in `server/`.
- [x] 1.4 Add integration tests for "Deletion waits for the lock of the gathering": a deletion that waits while another transaction holds `SELECT 1 FROM gatherings WHERE id = $1 FOR UPDATE`, and a change of the gathering that waits behind a deletion and answers 404. Verify with `cargo test` in `server/`.
- [x] 1.5 Add a test that a personal link of a deleted gathering opens the page of an invalid link. Verify with `cargo test` in `server/`.
- [x] 1.6 Regenerate the OpenAPI document and the client code with `pnpm run generate` in `client/`, so `deleteGathering` exists. Verify that `pnpm run check:generated` passes.

## 2. Catalogs

- [x] 2.1 Add `gathering-delete`, `gathering-delete-mails`, `gathering-delete-responses`, `gathering-delete-pending` and `gathering-delete-paused` with the texts of design.md to `server/locales/en.ftl` and `server/locales/de.ftl`, and rename `project-deleted` to `gatherings-deleted` in both catalogs and in `client/src/routes/_organizer/gatherings/index.tsx`. Verify that the tests of the catalogs pass and `grep -rnE "(^|[^-])project-deleted" client/src server/src server/locales` finds nothing.

## 3. Client

- [x] 3.1 Add `DeleteGathering.tsx` under `client/src/routes/_organizer/gatherings/$gatheringId/-components/`, built like `DeleteProject.tsx` with `useWithdrawPeriod`, `WithdrawButtons`, `Section`, the sentence of consequence, the warning in `role="status"` and the error in `role="alert"`. It takes the gathering, reads the overview rows with `useOverview` and computes the number of mails and whether a response exists as design.md says. Treat 204 and 404 as deleted. Verify with the tests of 3.3.
- [x] 3.2 Render `DeleteGathering` on the overview in `client/src/routes/_organizer/gatherings/$gatheringId/index.tsx` below `InvitationActions`, in every state, once the overview rows are known. On deletion remove the queries of the gathering, invalidate the gathering list and the queries of projects and navigate to `/gatherings` with the state `deleted` holding the title. Verify with the tests of 3.3.
- [x] 3.3 Add integration tests in `delete-gathering.integration.test.tsx` next to `overview.integration.test.tsx` for the scenarios of "Section to delete a gathering", "Sentence of consequence of a deletion" and "Warning while a gathering is deleted": the section in an open, a cancelled and an ended gathering, no "Edit gathering" in the header of a cancelled one, no dialog, one request after ten seconds, withdraw, withdraw by moving to another gathering, pause, a 500 with `error-unexpected`, a 404 that opens the list, and each text with one mail, 12 mails, responses only and nothing. Verify with `pnpm run test:integration` in `client/`.
- [x] 3.4 Add tests in `client/src/routes/_organizer/gatherings/$gatheringId/delete-gathering.integration.test.tsx` for "Alert after deleting a gathering": the alert with the focus after a deletion, the address `/gatherings` without the title, and the list opened after deleting a gathering reached from a project. Verify with `pnpm run test:integration` in `client/`.

## 4. Documentation

- [x] 4.1 Update `docs/arc42/05-building-block-view.md` with the function that queues the cancellation mail of a deleted gathering in the interface of `invitations`. Verify that every link in the file resolves.
- [x] 4.2 Add the section "Deleting a gathering" to `docs/arc42/06-runtime-view.md` with a sequence diagram and a table of its steps: lock, cancel and queue the mails of an open gathering, delete. Verify that the diagram renders as Mermaid and every link resolves.
- [x] 4.3 Name the deletion of a gathering in the retention concept of `docs/arc42/08-cross-cutting-concepts.md`, with what its foreign keys delete and why that is the exception to the rule that each module deletes its own rows. Verify that every link in the file resolves.
- [x] 4.4 Add "until an organizer deletes it" to the entry "Cancellation" in `docs/arc42/12-glossary.md`. Verify that it matches "Cancel gatherings" in the delta spec.
