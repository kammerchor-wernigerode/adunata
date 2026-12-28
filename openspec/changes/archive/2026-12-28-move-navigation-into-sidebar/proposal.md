## Why

The header of the organizer area holds the name of the ensemble, the navigation and the account menu in one row, and that row wraps already. Later features add destinations such as sheet music, concerts and finances, and a row in the header cannot hold them.

## What Changes

- From a width of 62rem of the room it stands in, the organizer area has a sidebar of 16rem at its left. It holds the name of the ensemble, the destinations and the account menu.
- Below 62rem, a header with the button "Menu", in German "Menü", opens the same destinations and the account menu in a dialog.
- Sidebar and frame form one block of at most 80rem in the middle of the window. Its place depends on the width of that room alone.
- The current destination gets a bar and the selected surface in addition to weight and underline. The underline of the other destinations becomes quieter.
- The account menu opens upwards, stays inside a low window and shows the whole name on its button.
- A page outside the organizer area always shows the language select. With a session it shows the link "To the gatherings", in German "Zu den Treffen", in place of navigation and account menu.
- The staffing block, the filters of a gathering and the sections of the member list open from 44rem instead of 48rem.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `user-interface`: The organizer area has a wide form with a sidebar and a narrow form with a header and a dialog. The requirements for header, navigation, place of the frame, landmarks and focus follow.
- `organizer-access`: The account menu stands at the end of the sidebar or of the dialog, wraps the name and stays inside the window. Pages outside the organizer area do not show it.
- `localization`: The area decides where the choice of language stands, not the session.
- `projects`: The personal page of a project shows the link to the gatherings with a session. Two pages no longer share their width with a header.
- `responses`: Staffing block and filters of the overview change their form at 44rem.
- `member-roster`: The sections of the member list open from 44rem.

## Impact

- Client: `client/src/app/`, `client/src/components/ui/` with the new components `sheet` and `sidebar`, `client/src/index.css`, the three components that open at 48rem and the lists whose container is their card.
- Catalogs: three new texts in `server/locales/en.ftl` and `server/locales/de.ftl`.
- Integration and end-to-end tests that look for navigation, account menu or header.
- `docs/arc42/` sections 5, 8 and 12.
- No change to API, data or mails, and no new dependency.
