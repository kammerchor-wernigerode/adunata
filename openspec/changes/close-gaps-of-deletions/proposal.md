# Proposal

## Why

Organizers delete a gathering, a project, a member or a section after a withdraw period of ten seconds. On the overview of a gathering the other actions stay live during that period, so a cancellation pressed in the period loses the cancellation mails of the members. The warning of the period vanishes when the rows of the overview go, while the timer still deletes. "Back" after a deletion opens the deleted page again, and a long title or name without spaces scrolls the page sideways on a phone.

## What Changes

- While the withdraw period of "Delete gathering" runs, every other control of the overview of the gathering that acts on the page is disabled. The lock ends when the deletion is withdrawn or fails and holds only for the gathering whose period runs.
- The lock belongs to the open page. It ends when the organizer leaves while the request to delete is under way, and a late failure of that request leaves the lock of a new period in place.
- During the period the section "Delete gathering" keeps its warning and its withdraw button, also when the rows of the overview go. After the period it still shows a withdrawal or a failure without the rows. When the page cannot show the gathering, the deletion is withdrawn.
- After the deletion of a gathering, a project, a member or a section, the list that opens replaces the page of the deletion in the history, so "Back" leads past it.
- The warning and the withdrawn message of each of the four deletions wrap a long word. So does the sentence of consequence of a member, which names the member.
- The runtime view holds the full list of what the deletion of a gathering removes, and the retention concept links to it instead of repeating it.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `gatherings`: lock of the overview during the withdraw period, the warning and the outcome that stay while the rows go and "Back" after a deletion.
- `projects`: "Back" after the deletion of a project.
- `member-roster`: "Back" after the deletion of a member.
- `ensemble-sections`: "Back" after the deletion of a section.
- `user-interface`: long words in the texts of a deletion wrap.

## Impact

- Client: the page of a gathering in `client/src/routes/_organizer/gatherings/$gatheringId/index.tsx` and its component `DeleteGathering`, the components `DeleteProject`, `DeleteMember` and `DeleteSection`, and the navigation after a deletion in `ProjectForm`, `MemberForm`, `SectionForm` and the page of a gathering.
- The `fieldset` of the lock on the page of a gathering carries `data-slot="sections"`, so the band above "Delete gathering" keeps its height.
- Client tests in the integration tests of those routes, and the end-to-end test `client/e2e/withdraw.e2e.ts` for the band and the long title on the page of a gathering.
- Documentation: `docs/arc42/06-runtime-view.md` and `docs/arc42/08-cross-cutting-concepts.md`.
- No change to the server, the API or the texts in `server/locales/`.
