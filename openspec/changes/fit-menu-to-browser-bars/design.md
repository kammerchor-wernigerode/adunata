# Design

## Context

See the proposal for the motivation. What shapes the approach:

- `client/src/index.css` sets the background of `html` to the dimmed page colour as soon as an overlay exists. The rule dims the room of the scroll bar. It stands inside `@supports (scrollbar-gutter: stable)`.
- `client/index.html` sets no `viewport-fit`, so Safari paints the strips beside a page held sideways itself. It takes the colour of a fixed layer once and holds it until the layer is gone. Apple does not document this. [Measurements by a third party](https://1ar.io/updates/safari-26-liquid-glass-web/) describe it.
- The keyframes of `tw-animate-css` 1.5.0 contain a `rotate()` that makes the whole `transform` invalid in Chrome 133.
- `react-remove-scroll-bar` sets the padding of `body` to 0 and its `position` to `relative` while a dialog locks the page.
- `OrganizerMenu` keeps the dialog mounted with `leaving` until the animations of the content element have finished. During that time the `data-state` of Radix still says `open`.
- A prototype with the wanted behaviour was accepted on an iPhone, held upright and sideways.

## Goals / Non-Goals

**Goals:**

- One rule for the colour around the page that serves every dialog.
- Insets that a test can set, because no engine of Playwright reports a safe area.

**Non-Goals:**

- The scaling of the other dialogs in Chrome 133. Nobody has checked it, and the fix for the dialog "Menu" does not touch their keyframes.
- Popovers, lists of a select and the account menu beside the safe area.
- Lines that continue under the Dynamic Island on a phone held sideways.

## Decisions

### Page fills the screen and `#root` holds the safe area

The viewport gets `viewport-fit=cover`. `:root` defines `--safe-left`, `--safe-right` and `--safe-bottom` from `env(safe-area-inset-*, 0px)`, and every rule reads these properties. A test sets them on the root element. `#root` gets the side insets as padding, the page colour and a height of at least `100dvh`. Padding on `body` was rejected, because the scroll lock removes it and the page would jump.

The top inset gets no rule. The client has no web app manifest, so it always runs in a tab, where the bars of the browser cover the top and the inset is 0. A rule for the dialog alone would also move "Close" away from "Menu".

### Elements at an edge of the window

- `LegalFooter` ends the page, so its lower padding becomes `max(1rem, var(--safe-bottom))`. Without links the page ends with the 3rem below `main`, which is more than the inset. Padding on `#root` was rejected, because the frames are as high as the window and a short page would then scroll.
- `Sidebar` and `SkipLink` are fixed without a `left`, so they start where `#root` places them and need nothing on the left. The skip link gets the right inset in its right margin, because its width counts to the edge of the window. The sidebar gets the bottom inset as `max(1rem, var(--safe-bottom))` in its lower padding and as scroll padding, so an entry that scrolls into view stops above it.
- `ActionBar` stands inside `#root`, so its sides are clear. Its lower padding becomes the larger of 0.75rem and the bottom inset, limited by `--bar-room`, so a bar in a window too low for it to stick keeps its 0.75rem. A bar that can stick but rests at the end of its card keeps the room, because CSS does not say whether a bar sticks at the moment. The scroll padding follows the height of the bar already.
- The other dialogs stay fixed and centred. Their largest width and height subtract twice the larger inset of the two sides, or twice the bottom inset, because a centred box loses the same room on both sides. `RemindLineUp.tsx`, `NewLinksQuestion.tsx` and `NotifyMembers.tsx` repeat the limit of the height today. It moves into `DialogContent` with the vertical scrolling, so it stands once per dialog component and `RemindPending.tsx` gains it too.

### Overlay and dialog "Menu" are absolute

`body` gets `position: relative` for good, so an absolute overlay with `inset: 0` is as high as the page and as wide as the screen without a measurement. Fixed layers were rejected, because Safari then changes its strips before and after the page.

The dialog stands at the scroll position of the page and is `100dvh` high. The scroll position goes into a custom property when the dialog opens, and again on `scroll` and `resize` while it is open, because turning a phone changes both. The property is set through `style.setProperty`, which the Content Security Policy allows, as `ActionBar` does for the scroll padding. The listeners belong to `sheet.tsx`, so every sheet has them. The one on `scroll` runs in the capture phase, because the account menu measures its trigger in that phase and has to find the dialog in its new place.

A pseudo-element of the content element draws the surface and its edge 8rem beyond the window at the top and at the bottom. The content element itself keeps to the window, because it is the containing block of the fixed account menu while it slides, and an open account menu would otherwise jump by 8rem. An element inside it is `100dvh` high, scrolls and holds the bottom inset as padding and scroll padding. The left inset is padding of the surface, so the lines between the entries start at the safe area. Tests that measured or scrolled the dialog use that inner element, which gets a `data-slot`.

### Width of the dialog

The media query `((orientation: portrait) and (width < 30rem)) or (width < 19rem)` gives the dialog the full width without an edge. A square window counts as upright. The second part covers a low window with enlarged text, where 18rem and a scroll bar leave no page to see beside the dialog. Everywhere else the width is `min(18rem + var(--safe-left), 100%)`. A media query fits here although the layout of a page follows its container, because the reason is the shape of the screen and the bars around it. Section 8 of arc42 names this exception.

The limit of 100% also makes the dialog fill a window that the media query does not match, for example with text that the page enlarges or beside a large safe area. So the edge and the colour around the page follow the measured width and not the media query. `sheet.tsx` compares the width of the dialog with that of `body` before the first paint, and again when the size of the dialog or of the window changes, and marks the dialog with a data attribute. A second media query was rejected, because it knows neither the safe area nor the text size of the page.

### One rule for the colour around the page

`html` and `body` always have the page colour. While an overlay exists, both get a transition of `background-color` and, unless the overlay is leaving, the dimmed colour. A permanent transition was rejected, because it fades the page in on load. The rule leaves the `@supports` block, because the bars need it in every browser.

|Overlay|Opening|Closing|State that says it is leaving|
|-|-|-|-|
|Sheet|240 ms `ease-out`|180 ms `ease-in`|a data attribute that `SheetContent` sets from `leaving`|
|Dialog and alert dialog|100 ms `ease`|100 ms `ease`|`data-state="closed"`|

So the other dialogs need only their own time and no mechanism of their own. They fade too. Where the dialog "Menu" is as wide as the window, `html` and `body` take the surface colour instead of the dimmed one.

The browser interpolates towards `color-mix()` in another colour space than the overlay blends in, so both may differ by a few percent on the way. The specification allows 5 percentage points, which the prototype keeps.

### Keyframes with `translate`

`index.css` defines the keyframes of the sheet with the property `translate`, and `sheet.tsx` uses them instead of `slide-in-from-left` and `slide-out-to-left`. An update or an override of `tw-animate-css` was rejected, because it would change every other animation as well. The existing rule for reduced motion covers animation and transition.

### Documentation of the decisions

Section 8 of arc42, "User interface", gets one rule: the page fills the whole screen, the root element alone keeps the content clear of the safe area, and an element fixed to an edge of the window or at the end of the page keeps clear of it itself. The same row says that the dialog "Menu" and its backdrop continue under the bars of the browser and are not fixed, while the other dialogs and their backdrops are. The rule that layout follows its container names dialogs and the calendar of a day field as exceptions, because they follow the window already. It says when the dialog "Menu" fills the window, also because of enlarged text or the safe area, and gives the reason. No other section changes. No decision needs a record, because section 8 holds the rules of the user interface and no existing record changes.

## Risks / Trade-offs

- [No engine of Playwright shows bars or reports a safe area] → The tests set the custom properties. The pull request names the check on a real iPhone, upright and sideways, as open. It covers the dialog "Menu" and one page each with a form, a list and another dialog.
- [Safari may still hold the colour of the fixed overlay of another dialog] → The check on the iPhone covers a question such as "Delete Anna Bergmann?" and looks at the colour of the bars while it opens and closes. Their overlay stays fixed, because nothing was measured there.
- [The surface reaches below the end of a page scrolled to its end and makes the document higher] → The page is locked, and the scroll position stays. A test opens the dialog on a page scrolled to its end.
- [`viewport-fit=cover` reaches every page] → Without a safe area every inset is 0, so the existing tests of the layout hold unchanged.
