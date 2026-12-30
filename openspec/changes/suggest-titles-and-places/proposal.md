# Proposal

## Why

Many gatherings share a title and a place, such as a regular rehearsal in the same room. Organizers type both again for every gathering, which takes time and leads to different spellings of the same place.

## What Changes

- "Title" and "Places (optional)" in the form of a gathering suggest titles and places of stored gatherings, for a new and for a stored gathering.
- The list opens with the first letter typed, shows at most 5 suggestions and orders them by the match and then by how many gatherings have the value.
- The search is a simple fuzzy search that ignores case. A place that is already chosen is left out.
- New values can still be typed freely. The keys, announcements and rules of the field of the places stay, and Enter chooses a suggestion only when the arrow keys marked one.
- A managed list of titles or places is out of scope.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `gatherings`: the fields for title and places suggest values, and the field of the places no longer excludes suggestions.
- `user-interface`: the list of gatherings behind the suggestions neither holds the form back nor shows a failure.

## Impact

Only the client changes: `GatheringForm.tsx` and `PlacesField.tsx` in `client/src/routes/_organizer/gatherings/-components/` and new files beside them. Section 8 of `docs/arc42/` names the suggestions as secondary data. API, database, catalogs and dependencies stay as they are.
