# Design

## Context

See proposal.md for the motivation. The facts that shape the approach:

- `MailLineUp` returns `null` once it has no recipient and its dialog is closed. It moves the focus to `main h1` only in `onCloseAutoFocus`, so nothing handles a button that leaves later.
- Once the button is out of the document, `document.activeElement` is the body. An effect that runs after the removal cannot tell whether the button held the focus or whether nothing did.
- The dialog calls `onCloseAutoFocus` in a timeout after its content is unmounted. When the read returns during the closing animation or before that timeout, `MailLineUp` returns `null` without rendering the dialog again. The handler that then runs is the one of the last render that had a recipient. Its `nobodyLeft` is `false`, so it leaves the focus to the dialog, whose button is gone.

## Goals / Non-Goals

**Goals:**

- One place covers "Notify line-up" and "Remind line-up", because both are a `MailLineUp`.

**Non-Goals:**

- The focus on "Back" after a failure without a recipient, the focus on the notice after a successful send and the return of the focus to a button that stays are unchanged.
- Other questions before a mail and the hook `useFocusAfterQuestion` stay as they are. That hook handles a button that is gone when the question closes, not one that leaves later.

## Decisions

### The button hands the focus on as it is removed

A callback ref on the button returns a cleanup. React runs it before it removes the element, so the cleanup can still compare `document.activeElement` with the button and focus `main h1` when they match. The callback has to be stable across renders, because React also runs the cleanup when the ref changes, and the focus would then leave a button that stays. An effect that looks for the focus on the body was rejected, because it would also pull the focus to the heading when the organizer had clicked an empty part of the page. Tracking `focus` and `blur` events was rejected as more state for the same answer.

The heading takes the focus with `preventScroll`. The button keeps the focus while the organizer scrolls, so a background read would otherwise make the page jump although the organizer did nothing. The closing dialog focuses the heading through the same function. So the page also keeps its position when the read returns while the dialog closes or is still open.

The rule follows the removal and not its cause. So it also covers a later read that finds nobody, such as the one after the browser regains the focus.

### The closing dialog looks for the button in the page

`onCloseAutoFocus` decides by whether the button with `triggerId` is in the document at that moment, not by `nobodyLeft` of the render that created the handler. This covers the read that returns while the dialog closes. `MailQuestion` already looks up its button the same way.

The handler also runs when the whole page leaves with the dialog open, as after a send answered with status 401. The button is then missing too, while the sign-in page already holds the focus on its field. So the handler moves the focus only when nothing holds it, which is when `document.activeElement` is the body, as `MailQuestion` does.

### Records and architecture documentation

No decision needs a record in `docs/decisions/`, because section 8 of `docs/arc42/` holds the subject "focus" under "User interface" and no record changes. No section of `docs/arc42/` changes either. Section 8 names the hooks that several pages share, and this rule stays inside one component and follows the target that section already names.

## Risks / Trade-offs

- [The cleanup also runs when the organizer leaves the page while the button holds the focus] → The heading of the old page then takes the focus for a moment. The focus after a route change is set later and wins, as section 8 describes.
