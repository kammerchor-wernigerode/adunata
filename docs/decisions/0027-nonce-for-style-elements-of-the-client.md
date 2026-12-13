# ADR 0027: Nonce for style elements of the client

## Context

The `Content-Security-Policy` of [ADR 0011](0011-personal-links-in-the-url-fragment.md) admits only scripts and styles of Adunata and therefore no inline style. The dialogs of the client come from Radix. A modal dialog locks the page behind it with a style element that it appends to the document. The text of that element holds the width of the scroll bar, which the library measures when the dialog opens and which differs between machines and window states. The browser drops the element and logs a violation of the policy. The page behind the dialog then keeps its scroll bar.

## Decision

We will send a fresh nonce in the policy of every entry page `index.html`, which Adunata serves at `/`, at `/index.html` and at every other path whose last segment has no dot and that no file or API route answers, and in the HTML of that response. The nonce is 256 random bits from the generator of the operating system, written as 64 hexadecimal characters. The policy of that response is `default-src 'self'; style-src 'self' 'nonce-<nonce>'; frame-ancestors 'none'`. Every other response, also a script, style or font of the client, keeps `default-src 'self'; frame-ancestors 'none'`. The client reads the nonce from the HTML and hands it to the libraries that add style elements.

We considered a hash of the style, which cannot match because the text of the style changes with the width of the scroll bar. We considered a rule in the style sheet in place of the added style, but the library still appends its element. We considered an own overlay without the scroll lock of the library, which would lose the compensation for the scroll bar and the blocking of wheel and touch. We considered a patch of the library, which breaks with each update. `'unsafe-inline'` would admit every inline style.

## Status

Accepted

## Consequences

Dialogs lock the page behind them under the policy, and the browser logs no violation. Scripts still come only from Adunata, so ADR 0011 keeps holding.

The server renders the entry page for each response in place of serving the embedded file as it is. It sends the page with `Cache-Control: no-cache`, so that no shared cache hands one nonce to several visitors.

A style element without the nonce stays blocked. A library that adds one without taking the nonce breaks the policy again.

A proxy must not replace the `Content-Security-Policy` of the entry page and must not add one there that restricts `style-src-elem`, `style-src` or `default-src`. The proxy cannot know the nonce of a response. A policy it sets replaces the one of Adunata and lacks the nonce. A policy it adds applies next to the one of Adunata, and the browser obeys both. Either way the dialogs lose their scroll lock.

The client depends on `get-nonce` (MIT) directly, which the lock file held already.
