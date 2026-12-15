## 1. Building blocks

- [x] 1.1 Add `command` with the command line tool of shadcn and name the license of every added package in the commit
- [x] 1.2 Give `SearchField` an optional `placeholder` that defaults to `label`, with a test
- [x] 1.3 Add the hook `usePausedValue` in `client/src/hooks/` with a test
- [x] 1.4 Add `invite` and `invited` to `HistoryState` in `client/src/router.ts`

## 2. Catalogs

- [x] 2.1 Remove `invitations-invite-all`, `invitations-choose` and `invitations-invite-chosen` from `server/locales/en.ftl` and `server/locales/de.ftl`
- [x] 2.2 Add every text of the page and the two links in English and German as the issue quotes them

## 3. Page of the choice

- [x] 3.1 Add the route `invite/index.tsx` with the search parameter `step`, the redirect for a closed gathering, the tab title, `RouteError` and `LoadFailed`
- [x] 3.2 Build the step "Choice": heading with the line of the gathering, the preselection combobox, the fieldset "Members" with search, chips, status line and "Clear all ticks", the rows and the sticky bar with its `ResizeObserver`
- [x] 3.3 Build the preselection: options, search, separator, "All active members ({count})", applying without removing ticks, the result in the status line and the error when the invitations of an option fail to load
- [x] 3.4 Build the step "Check": count, the sentence about all active members, the names per section, the warning, the alert region, "Send" and "Back to the choice"
- [x] 3.5 Move the focus as the issue says after a change of the step, "Clear all ticks", "Reset search", applying a preselection and "Back to the choice"
- [x] 3.6 Send `memberIds`, open the overview with `invited` on success and keep the step with its error alert on failure

## 4. Overview

- [x] 4.1 Replace `InviteMembers` in `InvitationActions.tsx` by the link "Invite members" or "Invite more members", or `invitations-everyone-invited`, and delete `InviteMembers.tsx`
- [x] 4.2 Show `invitations-sent` from `HistoryState` as a success alert with `data-arrival-focus`

## 5. Tests

- [x] 5.1 Rewrite `invitation-actions.integration.test.tsx` for the three states of the link and the success alert
- [x] 5.2 Add integration tests of the page for every state and behaviour the issue lists under Tests, and for each scenario of the delta specs

## 6. Documentation

- [x] 6.1 Update the sequence of inviting in `docs/arc42/06-runtime-view.md`
