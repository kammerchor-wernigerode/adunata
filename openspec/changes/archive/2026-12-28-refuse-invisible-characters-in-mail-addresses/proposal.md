# Proposal

## Why

A pasted mail address can bring an invisible character along, such as a zero width space. Adunata accepts some of these addresses and stores the character, so the address looks right but is not the address of the member. Which ones it accepts depends on the versions of two crates, and that holds the crate `email_address` at 0.2.9.

## What Changes

- The server refuses a mail address that holds an invisible character, wherever the character stands, by a rule of its own. The rule covers the address of a member, the sender, the contact mail address, the address of the first organizer, the address that confines mail and the address given to `grant-organizer`.
- The form of a member, the form of the contact mail address and the request for a sign-in link refuse such an address before a request goes out and show the error at the field. They do the same for a sign outside ASCII before the at sign.
- Letters outside ASCII stay allowed where they are allowed today, as in `ädä@exämple.org`. Other characters outside ASCII before the at sign, such as `„` and `…`, stay refused, by a rule of Adunata instead of the crate `email_address`. Letters and digits outside ASCII become allowed inside a quoted part too, as in `"ädä"@example.org`.
- The sign-in page also refuses the mistyped addresses that the browser refuses today, such as `ada@example,org`, also when the sign is a full-width one, as in `ada@example，org`.
- **BREAKING** for an operator whose environment or configuration file holds such an address. Adunata names the setting and exits with status 78. A space inside a quoted part before the at sign, as in `"ada lovelace"@example.org`, counts as invisible too.
- A migration repairs a stored contact mail address, so that an update does not stop an instance. An older release does not start on the migrated database, because it could store such an address again.
- `email_address` rises to 0.2.10, the newest version that `lettre` allows. Its entry under `ignore` for Dependabot and the paragraph about it go away.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `member-roster`: defines invisible characters, refuses them in the address of a member and checks the address in the form
- `instance-configuration`: refuses invisible characters in the four settings that hold a mail address
- `instance-settings`: refuses them in the contact mail address, in the client too, and repairs a stored one
- `organizer-access`: refuses them in the argument of `grant-organizer` and in the request for a sign-in link

## Impact

- Server: `server/roster/domain`, `server/roster/application` (export), `server/roster/adapters` (tests), `server/src/configuration.rs`, `server/src/main.rs`, a migration and its tests in `server/src/database.rs`
- Client: `client/src/lib/`, `MemberForm.tsx`, `ProjectForm.tsx` (moves a helper), `settingValues.ts`, `RequestSignIn.tsx`
- Dependencies: `server/Cargo.lock`, `.github/dependabot.yml`
- Documentation: `docs/arc42/08-cross-cutting-concepts.md`, `docs/operating/configuration.md`, `docs/maintenance/dependency-updates.md`
- No change to the HTTP API, its error codes or the message catalog
