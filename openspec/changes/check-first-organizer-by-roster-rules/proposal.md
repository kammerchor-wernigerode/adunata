# Proposal

## Why

The configuration accepts a name or a mail address of the first organizer that Roster refuses later, such as a name of 101 characters. The start then opens the database, fails to create the member and exits with status 1, although the cause is a setting. An operator expects status 78 and a message that names the setting.

## What Changes

- A first or last name of the first organizer with more than 100 characters is a problem of the configuration.
- A mail address of the first organizer with more than 254 characters is a problem of the configuration too.
- The message names the setting and the limit, never the value. It appears together with every other problem before Adunata touches the database.
- The check applies the rules of Roster for a member, so the configuration holds no copy of the limits.
- The check runs at every start while the mail address is set. An instance that already has an organizer and holds such a value in its settings started until now and stops with status 78 after the update.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `instance-configuration`: gains the limits of the names and of the mail address of the first organizer.

## Impact

- `server/src/configuration.rs`: the check of the first organizer and one new kind of problem.
- `server/roster/domain` and `server/roster/application`: Roster offers its limits with the types of a name and a mail address.
- `docs/operating/configuration.md`, `docs/operating/installation.md` and section 8 of `docs/arc42/`.
- No change to the HTTP API, the database, the client or the dependencies.
