# Proposal

## Why

An organizer who works with a keyboard or a screen reader can lose the focus on the page "Settings". They press "Try again", in German "Erneut versuchen", below "Details and rules", in German "Angaben und Regeln". When the settings fail again and the sections fail to load in the meantime, one alert for the whole page replaces the pressed one. The focus then rests on the body of the page and the person has to start from the top.

## What Changes

- The "Try again" of the alert for the whole page takes the focus when that alert replaces the one below "Details and rules" after a failed retry.
- The same holds when the sections fail only after the retry is over.
- A focus that the person has moved elsewhere stays there, as today.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `instance-settings`: The focus after a repeated load of the settings covers the case that the sections fail during or after the retry. It also says which target takes the focus after a retry that fails.
- `user-interface`: The rule on the focus after a retry that fails again names the page "Settings" as an exception.

## Impact

- `client/src/routes/_organizer/settings/index.tsx` and its test `settings.integration.test.tsx` in the same folder.
- No change to the API, the server, dependencies, texts or layout.
