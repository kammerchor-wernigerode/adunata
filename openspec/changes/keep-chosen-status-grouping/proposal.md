# Proposal

## Why

An organizer loses the grouping they picked in the overview of a gathering. While the ensemble has no section, "Group by" already shows "Status", and picking "Status" there has no effect. When someone else then adds the first section and the overview is fetched again, the rows switch to groups by section, although a choice should hold while the page is open.

## What Changes

- Picking "Status" in the list of "Group by" counts as a choice, also while "Status" is already shown. It then holds when the first section appears.
- An organizer who picks nothing, or closes the list without a pick, still gets groups by section once a section exists.
- The native select of a phone or tablet reports nothing when someone picks the option it already shows. There such a pick is no choice. A pick of another option and then of "Status" is one.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `responses`: "Grouping of the overview" says that picking the option already shown is a choice, and names the exception of the native select.

## Impact

- Client: `SelectField.tsx` in `client/src/components/` and `Overview.tsx` of the overview, with tests in `overview.integration.test.tsx`.
- The other selects, the server, the API, the catalogs and the dependencies do not change.
