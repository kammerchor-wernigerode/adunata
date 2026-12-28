# Tasks

## 1. Keep the chosen grouping

- [x] 1.1 Add the optional callback for a pick of the shown option to `client/src/components/SelectField.tsx`, as design.md describes, and let `Overview.tsx` store the shown grouping through it. Verify with a test in `overview.integration.test.tsx` that starts without a section, picks "Status" in "Group by", answers the next fetch with sections and expects "Status", the option "Section" and headings by status. Cover the pick by mouse and by Enter. The test fails without the fix
- [x] 1.2 Verify with tests in the same file that the rows change to groups by section after such a fetch when the organizer left the select alone, closed the list with Escape or pressed an arrow key in it before Escape
- [x] 1.3 Verify with a test in the same file and `emulateCoarsePointer` that "Nothing" and then "Status" in the native select holds after such a fetch. Write no test for a pick of the shown option there, because `selectOptions` of user-event fires a `change` event that no browser fires
