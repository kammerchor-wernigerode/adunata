# Proposal

## Why

Access is the second context that moves to the [target architecture](../../../../docs/arc42/05-building-block-view.md#white-box-server). Roster is not done while the routes of members answer through a translating layer in the binary, and that layer stays until Access owns the organizer role in every ring. `access.rs` holds routes, rules and SQL in one file, builds a mail itself and is the old module that every other old module calls for the check of a session.

## What Changes

- Access gets the crates `access-domain`, `access-application` and `access-adapters` under `server/access/`. Its tables `organizers`, `sign_in_links` and `sessions` move into the schema `access`.
- A new technical building block, the crate `use-case`, holds what the application rings of every context share. That is the opaque technical error and the port for transactions. Roster uses it instead of its own copy.
- **BREAKING** The organizer role becomes a resource of Access in the API. `GET /api/organizers` lists who holds the role, `PUT /api/organizers/{memberId}` grants it and `DELETE /api/organizers/{memberId}` revokes it. `/api/members` loses the field `organizer`. `/api/session` and `/api/sessions` answer with a type of Access instead of the member of Roster.
- The translating layer for `/api/members` in the binary goes. The inbound adapter of Roster serves these routes.
- The client reads the roles next to the members and saves the role in a request of its own after the member. The pages keep their layout and their texts.
- An adapter of Access receives the domain events of Roster and calls use cases of Access. The functions of `access.rs` that the adapter in the binary called go.
- Access defines ports for the mail with the sign-in link, for secrets and for the present. The binary implements them. The adapter for the mail is a transitional structure until Delivery moves.
- The old modules keep one extractor in the binary for the check of a session. It is a transitional structure that each context removes for its routes when it moves.
- The routes of Access stand under the layer of the binary that logs each action and handles a technical error. A request for a sign-in link keeps its answer when a technical error occurs, and the log holds the identifier.
- `dev/structure.py` knows the crate `use-case` and the crates of Access.
- A member who loses the organizer role loses the sessions and the unused sign-in links at once. A new record, ADR 0030, supersedes two sentences of ADR 0010 for that and for how a link is redeemed.
- `docs/arc42/` sections 5, 6, 8, 9, 10 and 11 follow the new state.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `organizer-access`: The role of an organizer is granted and revoked on its own, apart from the other fields of a member. A refused role leaves the saved fields of the member as they are. A session that ended with the role stays ended when the role returns.
- `service-operation`: The log entry for each action and the identifier of a technical error also hold for sign-in, sessions and the organizer role.

## Impact

- Server: new crates `server/use-case`, `server/access/domain`, `server/access/application` and `server/access/adapters`. `server/src/access.rs` and `server/src/members.rs` keep their integration tests and lose their routes, rules and SQL. `access.rs` then holds what the binary gives Access, and `server/src/roster.rs`, `api.rs`, `main.rs`, `responses.rs` and `secret.rs` change. `actions.rs` is new and holds the layer that logs each action. The crate `web` gets what the inbound adapters of both contexts share. `roster-application` and `roster-adapters` change where they use the shared types and where the routes of members move in.
- Database: migration `0019` creates the schema `access` and moves three tables into it. The foreign keys into `roster.members` stay as they are.
- API: `client/openapi.json` and the generated client code change with the routes named above.
- Client: the member list, the member form and the types of the session.
- Tests: the integration tests of `access.rs` and `members.rs` stay in the binary and run against the new routes. New tests without a service cover the rules and use cases of Access.
- No new library. Each new crate uses libraries that the workspace already holds.
- Built by hand, not by the software factory.
