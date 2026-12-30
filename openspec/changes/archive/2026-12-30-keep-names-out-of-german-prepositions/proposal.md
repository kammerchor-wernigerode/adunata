# Proposal

## Why

Many German texts put the name of a gathering, a project, a section or a place directly behind a preposition. German changes the preposition with the gender of the name, which Adunata does not know, so mails and pages read wrong for many names. No requirement says how a text handles a name, so new texts repeat the mistake.

## What Changes

- The capability `localization` says how a German text handles the name of a gathering, a project, a section or a place.
- About 30 German texts put a fixed word before the name, such as "Are you coming to { $title }?", in German "Kommst du zum Treffen { $title }?". Before several projects the word stands in the plural.
- The German sentence of the cancellation mail no longer names the places. The head of the mail keeps showing them.
- The German subject of the reminder of a project lets the name follow a colon.
- A test over the German catalog finds a name behind a preposition or an article where the variable tells that it is such a name.
- The English texts stay as they are.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `localization`: new requirements for names in German texts
- `gatherings`: German texts of the cancellation mail and of the project line of a row
- `invitations`: German project line of the invitation mail and the reminder mail
- `projects`: German texts of the mails, the pages and the step "Check the change"
- `responses`: German texts of the dialog of "Notify line-up", of a gathering without members and of the page "Line-up at this gathering"
- `ensemble-sections`: German end of a row of the list "Members"
- `user-interface`: German project line on pages about a gathering

## Impact

- `server/locales/de.ftl`
- One more argument with the number of projects at the places in the client and in `server/participation/adapters/src/gathering_head.rs` that pass joined names of projects
- Tests that assert a changed German text
- No API, no stored data and no dependency. Mails that are already queued keep their text.
