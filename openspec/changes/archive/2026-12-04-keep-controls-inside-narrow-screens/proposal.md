## Why

At 390 px with the text at 200 %, three controls leave the page. On the overview of a gathering, "Mitglieder zum Einladen auswählen" and "CSV herunterladen" run past the right edge and the page scrolls sideways. On pages without navigation, such as sign-in, the language select in the header cuts off "Deutsch". A person who enlarges text on a phone cannot read or reach them. The existing checks run in English and after every member is invited, so they miss the long German labels.

## What Changes

- The trigger "Mitglieder zum Einladen auswählen" and the link "CSV herunterladen" on the overview wrap their label, stay at least 44 px high and keep the page from scrolling sideways.
- The language select in the header of pages without navigation shows the full name of the chosen language. Where the row lacks the space, label and select move to a line of their own.
- An end-to-end check covers the overview in German at 390 px with 200 % text while a member is still uninvited.
- An end-to-end check covers the sign-in page in German at 390 px with 200 % text, including that the select does not clip its own text.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `responses`: the buttons of the overview stay complete at 390 px with enlarged text, also in German with uninvited members.
- `localization`: the language select of the header shows the full name of the language at 390 px with enlarged text.

## Impact

- `client/src/routes/_organizer/gatherings/$gatheringId/-components/InviteMembers.tsx` and `DownloadOverview.tsx`
- `client/src/l10n/LanguageSwitcher.tsx`, possibly `client/src/components/RootLayout.tsx`
- New end-to-end checks in `client/e2e/`
- No server, API or data change
