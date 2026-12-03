## 1. Texts

- [x] 1.1 Add `members-mail-copied-of` to `server/locales/en.ftl` ("Mail address of { $name } copied") and `server/locales/de.ftl` ("Mailadresse von { $name } kopiert")

## 2. Member list

- [x] 2.1 In `client/src/routes/_organizer/members/index.tsx`, drop `role="status"` from the visible count and keep its ref, `tabIndex={-1}` and text
- [x] 2.2 Add a visually hidden `<p role="status">` before the copy status region that holds the announced count, updated at once after a filter change or page turn and 500 ms after the last search change
- [x] 2.3 Give the copy button the name `members-mail-copied-of` with the member's name while `copiedKey` matches

## 3. Tests

- [x] 3.1 Update `members.integration.test.tsx` for the new order of status regions and the new button name
- [x] 3.2 Add tests for the scenarios "Announce a search once typing pauses", "Announce a filter change", "Visible count while typing" and "Copy a mail address"

## 4. Documentation

- [x] 4.1 Add the row about delayed announcements to the accessibility table in `docs/arc42/08-cross-cutting-concepts.md`
