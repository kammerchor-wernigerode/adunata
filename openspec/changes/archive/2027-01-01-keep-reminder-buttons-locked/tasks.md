# Tasks

## 1. Reminder of the line-up of a project

- [x] 1.1 Give `MailLineUp` an optional prop for the key of `useDialogSubmission` and let `ProjectLineUp` pass `projects/${projectId}/remind` for the reminder only. Verify that the notification passes no key and that the existing tests in `client/src/routes/_organizer/projects/projects.integration.test.tsx` pass.
- [x] 1.2 Add a test to `describe('action "Remind line-up" of a project')` in that file, modelled on "invites nobody a second time when the organizer leaves the page during the send and comes back". It leaves the page during a held send, comes back, finds "Remind line-up" locked and "Notify line-up" enabled, presses the reminder without a dialog or a second request, and finds it enabled after the answer. Verify that it fails on an assertion without 1.1 and passes with it.

## 2. Reminder on the page of a gathering

- [x] 2.1 Let `RemindPending` pass `gatherings/${gathering.id}/remind` to `useDialogSubmission`. Verify that the existing tests in `client/src/routes/_organizer/gatherings/$gatheringId/overview.integration.test.tsx` pass.
- [x] 2.2 Add a test to `describe('remind pending members')` in that file that leaves the page during a held send, comes back, presses the locked button without a dialog or a second request, and finds it enabled after the answer. Verify that it fails on an assertion without 2.1 and passes with it.
