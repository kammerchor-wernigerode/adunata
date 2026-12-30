# Proposal

## Why

`user-interface` settles which text a failure shows, but what happens around the text still depends on the page. A missing record redirects without a word, discards input or counts as a success. A fault in the client claims that Adunata did not answer. A failed reload takes away content that is still good.

## What Changes

- A missing record shows one page at the address that was opened, with a sentence and a link that fit the record. The redirects of the loaders and of the saves go. The redirects of a cancelled or ended gathering stay.
- After status 404 on a write, a form or a dialog keeps its input and its text ends with a link. A form also keeps its input when a reload says that its record is gone. "Cancel" never shows the record from the cache.
- A failed reload keeps the content and every input. One warning, "Adunata did not answer. You see the last state.", offers "Try again". Lists that turned into an alert so far, and both public pages, follow the same rule.
- A failed area keeps what does not need its data and names itself for a screen reader.
- A fault in the client gets a page of its own with "Reload page".
- Texts that fail after a change of the language leave the page as it is. Texts that fail at the start offer a button in both languages.
- The list of projects and the counts are critical for the form of a gathering. The form opens only with them, so a save no longer waits for the list or fails because of it.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `user-interface`: The page for a missing record, the link after status 404, the warning about the last state, the page for a fault in the client and the list of failures without a message are new. The requirements on missing records on write, on failed loads and on failed reloads change.
- `projects`: The redirects for a deleted project and for a member outside of it go, among them the way back to a deleted project. A save no longer waits for the list of projects.
- `gatherings`: The projects and the counts are critical for the form. The question to cancel stays open when the gathering is gone.
- `responses`: The page of a taken out invitation no longer redirects. The response page repeats the warning below its button. A mail from a row to a member who left loads the overview again.
- `member-roster`: The member list stays after a failed reload. The way back to it covers the link on the page for a missing record.
- `ensemble-sections`: The members in the form of a section stay after a failed reload, and a save stores their ticks.
- `instance-settings`: The sections stay after a failed reload, so the alert for the whole page no longer replaces the one of the settings.
- `localization`: What happens when texts fail to load after a change of the language and at the start.

## Impact

- Only the client changes, plus new texts in `server/locales/en.ftl` and `server/locales/de.ftl`. No route of the API, no database and no dependency changes.
- Affected are `client/src/app/`, `client/src/components/`, `client/src/hooks/`, `client/src/lib/`, `client/src/l10n/`, `client/src/api/checkedAnswer.ts` and most pages under `client/src/routes/`.
- Tests that expect a redirect or an alert in place of a list that had loaded change with the behavior.
- Sections 5 and 8 of arc42 change.
