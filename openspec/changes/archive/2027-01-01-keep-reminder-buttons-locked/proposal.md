# Proposal

## Why

An organizer who leaves the page while reminders are being sent and comes back before the server answers finds the button enabled again. A second send then reminds the same members twice, and the links of the first mail stop working.

## What Changes

- "Remind line-up ({count})", in German "Mitwirkende erinnern ({count})", on the page of a project stays locked while the reminders of this project are being sent, also after the organizer left the page and came back.
- The button "Remind {count} members", in German "{count} Mitglieder erinnern", on the page of a gathering does the same for this gathering.
- A running reminder locks no button of another project or gathering, and it does not lock "Notify line-up" on the page of a project after a return.

The server still accepts a second reminder. The other dialogs that send mails stay as they are.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `projects`: gains the lock of "Remind line-up" after a return to the page.
- `responses`: gains the same lock for the reminder on the page of a gathering, next to the requirement about closing its dialog.

## Impact

- Client: `MailLineUp.tsx` and `ProjectLineUp.tsx` in `client/src/routes/_organizer/projects/-components/`, `RemindPending.tsx` in `client/src/routes/_organizer/gatherings/$gatheringId/-components/` and the integration tests of both pages.
- No change of the server, the API, the texts, the settings or the dependencies.
