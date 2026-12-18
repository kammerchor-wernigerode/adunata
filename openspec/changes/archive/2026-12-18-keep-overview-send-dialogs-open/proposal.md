## Why

An organizer can close the dialogs "Remind members?", in German "Mitglieder erinnern?", and "Notify members?", in German "Mitglieder benachrichtigen?", on the overview of a gathering while their send runs. When the send then fails, the dialog is gone and its alert "Something went wrong. Try again." never shows, so the organizer believes the mails went out. The dialog "Remind the line-up?", in German "Mitwirkende erinnern?", of a project already stays open during its send.

## What Changes

- While the send of "Remind members?" or "Notify members?" runs, Escape, "Back", in German "Zurück", and a click outside leave the dialog open, and "Back" is disabled like the button that sends.
- A successful send still closes the dialog by itself. A failed send leaves it open with its alert, and Escape, "Back" and a click outside close it again.
- The button "Remind 2 members" opens no dialog while the send and the reload of the overview run, as "Notify 4 members" already does.
- The three dialogs share one hook in `client/src/hooks/` that holds a dialog open during its send, so that a new dialog gets the rule by using it. "Remind the line-up?" moves to it and keeps its behaviour.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `responses`: the dialogs "Remind members?" and "Notify members?" stay open during their send, and the dialog of "Notify members" closes with Escape only while no send runs.

## Impact

- `client/src/hooks/`: a new hook that composes `useSubmission` with the open state of a dialog. `useSubmission` and its other callers stay unchanged.
- `client/src/routes/_organizer/gatherings/$gatheringId/-components/RemindPending.tsx`, `NotifyMembers.tsx` and `client/src/routes/_organizer/projects/-components/RemindLineUp.tsx` use the hook.
- Tests in `client/src/routes/_organizer/gatherings/$gatheringId/overview.integration.test.tsx`. The tests of "Remind the line-up?" in `client/src/routes/_organizer/projects/projects.integration.test.tsx` stay and must pass.
- `docs/arc42/08-cross-cutting-concepts.md`, section "User interface".
- No change to the server, the API or the texts.
