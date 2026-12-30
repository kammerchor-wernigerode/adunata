# Proposal

## Why

An organizer who wants to put members into the line-up of a project before anybody gets a mail does not find the way, because "Edit line-up" does not say that it adds members. The same page also opens from "Add member" on the page of a gathering, while "Add member" in the member list creates a new person. One action has two labels and one label has two actions.

## What Changes

- The buttons that open the pages of the line-up get new labels:

|Place|Label today|New label|New label in German|
|-|-|-|-|
|Page of a project|"Edit line-up"|"Set line-up"|"Mitwirkende festlegen"|
|Page of a gathering in one project|"Add member"|"Set line-up"|"Mitwirkende festlegen"|
|Page of a gathering in several projects|"Add member to {name}"|"Set line-up of {name}"|"Mitwirkende im Projekt {name} festlegen"|
|Page of a gathering, for this gathering only|"Edit the line-up at this gathering"|"Set the line-up at this gathering"|"Mitwirkende an diesem Treffen festlegen"|

- "Add member", in German "Mitglied hinzufügen", means only a new person.
- The capability `user-interface` gains rules for the labels of all actions.
- The specs name the page `/projects/<id>/line-up` after its button, so its name in them becomes "Set line-up".
- The pull request names each other label that breaks the rules and fixes none of them.

The pages behind the buttons, their titles, the endpoints and "Invite members" do not change.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `user-interface`: rules for the labels of actions, and the new name of the page in "List controls on the page colour".
- `projects`: label of the action in the section "Line-up" and the name of the page behind it.
- `responses`: labels of the links in the section "At this gathering" and for a gathering without members.
- `ensemble-sections`: reference to the renamed requirement about the bar of the page.

## Impact

- Texts in `server/locales/en.ftl` and `server/locales/de.ftl`.
- `ProjectLineUp.tsx`, `AddMember.tsx` and `EditLineUpAt.tsx` in `client/src/routes/_organizer/`, and the tests and doc comments that quote the labels.
- One sentence in `docs/arc42/08-cross-cutting-concepts.md`.
- `.claude/agents/reviewer-ui.md` needs one line from a maintainer, as `design.md` explains.
- No change to the API, the database or a dependency.
