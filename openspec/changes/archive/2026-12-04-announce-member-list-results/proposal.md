## Why

The member list announces too much in one place and too little in another. The member count is a `<p role="status">` whose text changes on every key press in the search field, so a screen reader announces it again and again while someone types. While the copy button shows its check mark, its accessible name is only "Mail address copied", so a screen reader user does not hear whose address it was, although the requirement "Icon buttons" asks that an icon button in a list says for whom it acts.

## What Changes

- The visible member count keeps updating on every key press. A screen reader hears the count of a search only once typing has paused, and then once.
- A change of the filter and a turn of the page still announce the count. The count stays the focus target after a page turn. Its texts do not change.
- While the copy button shows its check mark, its accessible name names the member, for example "Mail address of Ada Lovelace copied", in German and English.
- The separate copy status region stays with its texts unchanged.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `member-roster`: "Member list" gains the announcement of the count while searching. "Copy mail address of a member" names the member in the confirmed state of the button.

## Impact

- `client/src/routes/_organizer/members/index.tsx` and its test `members.integration.test.tsx`.
- `server/locales/de.ftl` and `server/locales/en.ftl`, the text `members-mail-copied` gains the variable `name` for the button. The copy status region needs a text without a name.
- No API, server logic or other page changes.
