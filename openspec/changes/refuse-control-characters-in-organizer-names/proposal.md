## Why

The server refuses control characters in the names of a member, but the names of the first organizer from the configuration skip that check. An operator who sets a tab or a line break in one of them gets a first organizer whose member form answers status 422 until someone types the name again.

## What Changes

- Adunata refuses to start with status 78 when `ADNT_BOOTSTRAP_ORGANIZER_FIRST_NAME` or `ADNT_BOOTSTRAP_ORGANIZER_LAST_NAME`, after trimming, holds a control character. It reports the problem together with every other problem, as it does for `ADNT_ENSEMBLE_NAME`.
- A name that is empty after trimming stays a missing setting that the mail address requires.
- `docs/operating/configuration.md` names the rule in the rows of both settings.
- A new test changes a stored project through PUT with a control character in the name and expects status 422 and the stored values unchanged. The requirement of the capability `projects` already covers this behaviour, so its spec stays.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `instance-configuration`: a new requirement refuses control characters in the names of the first organizer at start-up.

## Impact

- `server/src/configuration.rs`: the loader of the first organizer and its tests.
- `server/src/projects.rs`: one more test through PUT.
- `docs/operating/configuration.md`, the section on the first organizer in `docs/operating/installation.md`, the section on validation in `docs/arc42/08-cross-cutting-concepts.md` and the rows of `configuration` and `validation` in `docs/arc42/05-building-block-view.md`.
- An instance whose configuration already holds such a name no longer starts until the operator fixes the setting. The stored member is not touched.
