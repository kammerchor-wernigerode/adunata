# Design

## Context

`PageHeader.tsx` lays out the name and a group with the optional link and the language switcher in a wrapping flex row. The name has `basis-14 grow`, which is 56 px, and the row has `gap-x-6`, which is 24 px. `EnsembleName` sets `wrap-anywhere`, so a name narrower than its word breaks inside it.

Measured in Chromium with the fonts of the client:

|Part|Width|
|-|-|
|"Adunata" in small letters|73.6 px|
|Row at 320 px with a classic scrollbar of 15 px|273 px|
|Row at 320 px without a scrollbar that takes room|288 px|
|Label and select in English, native select of a touch device|179.9 px|
|Label and select in English, select of a mouse device|173.6 px|

The worst case at 320 px is the native select with a classic scrollbar. It leaves 273 - 179.9 - 24 = 69.1 px for the name, so the word breaks. The other cases fit today, with 1.8 px to spare for a mouse device.

The basis is also narrower than the word. With the link in the header, the row therefore keeps the name beside the group in places where the word does not fit. On a phone at 412 px in German the name gets 65.9 px and breaks.

## Goals / Non-Goals

**Goals:**

- The row never gives the product name less room than its word needs.

**Non-Goals:**

- The header of the organizer area with its navigation, including `OrganizerFrame.tsx` and `OrganizerSidebar.tsx`.
- A change to `LanguageSwitcher` or the select components, which other places use too.
- Fewer lines for a long name of an ensemble.

## Decisions

### Product name and long name

The issue decides that "Adunata" stays on one line beside the language select at 320 px and at 360 px, and that a long name of an ensemble still wraps.

### A basis as wide as the word and a smaller gap

The name gets `basis-19`, which is 76 px, and the row gets `gap-x-3`, which is 12 px. In the worst case the row needs 76 + 12 + 179.9 = 267.9 px of 273 px, and the name grows to 81.1 px. Both values hold at every width, so no breakpoint is needed. The gap between the link and the language switcher stays `gap-x-6`, because it is no part of the shortage.

Because the basis covers the word in the typeface of the client, the group moves to the next row whenever the word would not fit beside it. The basis is in rem, so this holds with larger text too. The 5 px to spare are for text at 100 %. With larger text the select can stand below the name at 320 px, which the requirement allows.

Alternatives considered:

- Only a smaller gap. It repairs the sign-in page, but the basis stays narrower than the word. With `gap-x-2` the name breaks on a phone at 390 px in German with the link, where it is whole today.
- Only a larger basis. With `gap-x-6` the language select moves to a second row at 320 px.
- A narrower select or a hidden label on narrow screens. It changes a control that works, and the gap alone gives enough room.
- `whitespace-nowrap` for the product name without a minimum width. The word would then run into the group instead of moving it to the next row.

### The word as minimum width of the product name

The basis fits only the typeface of the client. While that typeface loads or when it fails to load, the browser shows a serif of the system, which can be wider. A minimum font size in the browser widens the word too, without changing rem. Measured in Chromium at 320 px in English, the word needs 82.5 px in Verdana, gets 81.1 px and breaks.

`EnsembleName` therefore gives the product name `min-w-min wrap-normal`. The row then never makes it narrower than its word, whatever the typeface, and the group moves to the next row instead. Only the product name gets these classes. The name of an ensemble keeps `min-w-0 wrap-anywhere`, because it has to wrap beside the select. `EnsembleName` is the place that tells the two names apart, so the header of the organizer area gets the classes as well. There the name has at least 8rem beside the button "Menu" and a row of its own in the sidebar. Both are more than the word needs in the typeface of the client, so nothing changes in it.

The basis stays, because it keeps the select on the row in the typeface of the client, as the numbers above show.

This needs no decision record and no text in `docs/arc42/`, because it is a detail of the layout and the capability `user-interface` holds the rule.

### Tests in the end-to-end suite

Only a browser lays out the row, so the tests stand in `client/e2e/language.e2e.ts` beside the test of the long name. The narrow case needs `hasTouch: true` without `isMobile`, because only that pairs the native select with a classic scrollbar. With `isMobile: true` or with a mouse the word fits today, and the test would pass without the fix. The test of wider letters spaces them out, because no wide typeface is installed on every machine that runs the tests.

### Architecture documentation

The change affects no section of `docs/arc42/`.

## Risks / Trade-offs

- [The worst case leaves about 5 px, so a longer label or another font could use it up] → The test at 320 px fails when the select leaves the row or the word breaks.
- [With the link, the group moves to a second row at a few widths where it stood beside a broken name] → The whole word is worth the second row, which narrower phones show already.
