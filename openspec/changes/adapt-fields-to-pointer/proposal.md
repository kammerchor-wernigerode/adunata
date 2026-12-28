# Proposal

## Why

People on a phone or a tablet choose a day in a calendar that Adunata draws, although their device has a day picker that they know. People with a mouse see the list of a select in the look of their browser, which does not match the menus of Adunata.

## What Changes

- On a device whose primary pointer is coarse, each day field becomes the native day field of the device.
- On every other device, each select with a single choice becomes the select of shadcn. A device with a coarse pointer keeps the native select.
- The forms check each day in the client on saving, because the day picker of iOS offers days outside the limits.
- The calendar closes once a day is chosen.

Fields for the time, chips, checkboxes and the field of the places stay as they are.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `user-interface`: which kind of day field and select a device gets, and the calendar that closes after a choice.
- `responses`: the check of the days of arrival and departure in the form.
- `gatherings`: the check of first day, last day and deadline in the form.

## Impact

- Client: `DatePicker`, a new shared component for selects, `ResponseForm`, `GatheringForm`, `MemberForm`, `LanguageSetting`, `LanguageSwitcher` and the selects of the overview of a gathering.
- Texts: two new entries in both catalogs of `server/locales/`.
- Tests: the tests that use a select or a day, plus end-to-end tests on an emulated phone.
- Documentation: `docs/arc42/08-cross-cutting-concepts.md`.
- Issue #397: this change adds the checks of the day fields, which that issue lists as missing, and of an empty title and missing places in the form of a gathering, so that one press of "Save" marks every empty field. Every other field and the shared way to turn a reason into a text stay in the issue.
- No change to the API, the database or the dependencies. `Select` comes from `radix-ui`, which the client already uses.
