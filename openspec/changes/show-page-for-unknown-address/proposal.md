## Why

An address that no page has shows only the English words "Not Found". The page has no heading, no text in the language of the person and no way on.

## What Changes

- An unknown address shows the main heading "This page does not exist", in German "Diese Seite gibt es nicht", the text "Check the address.", in German "Prüfe die Adresse.", and one link.
- With a valid session the link is "To the gatherings", in German "Zu den Treffen". Without one it is "To the sign-in", in German "Zur Anmeldung".
- The session alone decides the frame of every unknown address, also of one that starts like the address of a page, such as `/gatherings/5/no-such-page`. Without a session such an address no longer leads to the sign-in page, and it no longer loads the gathering.
- No destination of the navigation is current on an unknown address, also when it starts like the address of a destination.
- The focus stands on the main heading once the page has opened, also on the first load.
- The dialog "Menu" may go without sliding out on a navigation to or from an unknown address, because the frame mounts anew there.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `user-interface`: New requirements describe the page for an unknown address and its focus. "Frame by session" names the new page in place of "Not Found". "Navigation of the organizer area" has no current destination on any unknown address. "Look and motion of the dialog 'Menu'" allows the dialog to go without sliding out on the way to or from one.

## Impact

- `client/src/app/`: the page for an unknown address, the navigation and the lookup of the opened route that the breadcrumbs use
- `client/src/router.ts`: where the router shows an unknown address
- `server/locales/`: three new texts per language
- `docs/arc42/`: section 8
- No change to the API, the database, the settings or the dependencies
