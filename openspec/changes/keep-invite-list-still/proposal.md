# Proposal

## Why

On the page "Invite members" the list of members moves down as soon as the first member is ticked, because the button "Clear all ticks", in German "Alle Häkchen entfernen", appears above it at that moment. The next row is then no longer where the organizer is about to click.

## What Changes

- The list of members in the step "Choice" gets a head with one checkbox, "Select all shown", in German "Alle angezeigten auswählen". It shows whenever the list shows a row, so a tick moves nothing.
- The checkbox is empty, mixed or ticked, depending on the shown rows that have a checkbox. A press ticks all of them, or clears them once all are ticked. Ticks on hidden rows with a checkbox stay. A press that clears also drops the ticks of members who have lost their checkbox.
- A press also ticks members who were already asked for a project. A preselection still leaves them out.
- The button "Clear all ticks" goes from the invite pages of a project and of a gathering.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `invitations`: the step "Choice" gains the head of the list with its checkbox.
- `projects`: the checkbox in the head becomes a way to tick an asked member.

## Impact

- `client/src/participation/invite/ChoiceStep.tsx`, which both invite pages share, and `client/src/components/ui/checkbox.tsx`, which gains the look of the mixed state.
- The message `invite-clear` in `server/locales/en.ftl` and `server/locales/de.ftl` gives way to a new one.
- The tests of both invite pages and one browser test. No API, no data and no dependency changes.
