# Proposal

## Why

Inviting is a deliberate action on chosen members. The server still takes a request to invite that names no member and mails every active member who is not invited yet, so one faulty call mails the whole ensemble. The invite pages have two smaller gaps. They rewrite the browser history on every tick, which Safari refuses after about 100 replacements in 30 seconds, so later ticks take no effect. They also show an empty list without a text.

## What Changes

- **BREAKING** `POST /api/gatherings/{id}/invitations` and `POST /api/projects/{id}/invitations` refuse a request without `memberIds` or with an empty list. They answer 422 with a field error and invite nobody.
- `POST /api/projects/{id}/reminders` keeps accepting the body `{}`.
- On the invite page of a gathering and of a project, ticking, searching, switching the view and applying a preselection no longer write to the browser history. The choice still survives a reload and "Back".
- An ensemble without active members shows "No active members yet.", in German "Noch keine aktiven Mitglieder.", in place of the list.
- The view "Selected" with nobody in it shows "Nobody is selected yet.", in German "Noch niemand ausgewählt."

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `invitations`: A request to invite names its members. The steps keep the choice without a write to the history per change. An empty list of the step "Choice" has a text.
- `projects`: The requirement that a request without `memberIds` invites every active member goes. A request to invite to a project names its members. The step "Choice" stays usable after any number of sends from the same entry of the history.
- `user-interface`: The empty view "Selected" of an invitation is an exception to the rule that an empty list offers a button that resets search and filters.

## Impact

- Server: the request types and both invitation routes in `server/participation/adapters`, the use cases `invite_members` and `ask_members` in `server/participation/application`, and tests in both crates and in `server/src`.
- API: `client/openapi.json` and the generated client. A caller that sent `{}` to invite everyone has to name the members.
- Client: both invite routes, `client/src/components/invite/` and the catalogs in `server/locales/`.
- Documentation: section 8 of the architecture documentation.
- No new dependency and no migration of the database.
