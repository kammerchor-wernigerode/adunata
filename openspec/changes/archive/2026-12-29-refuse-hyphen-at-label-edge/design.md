# Design

## Context

`isDomain` in `RequestSignIn.tsx` accepts a domain that matches `hostName`. For any other domain it tests `internationalName` against the typed text and `hostName` against the host name that `URL` returns. `hostName` refuses a hyphen at the edge of a label, but the conversion to Punycode moves that hyphen into the label. `bücher-.example` becomes `xn--bcher--3ya.example` and `-bücher.example` becomes `xn---bcher-4ya.example`. Both match.

## Goals / Non-Goals

**Goals:**

- Every label of a typed domain follows the same rule for hyphens, whether it is ASCII or not.

**Non-Goals:**

- The forms for members and the checks of the server stay as they are. The issue concerns the sign-in page.
- Signs that the conversion treats as a dot or a hyphen, such as `。` or `－`, get no rule of their own. The rule reads the ASCII hyphen and the ASCII dot as typed.

## Decisions

**Check the typed domain before the conversion.** `isDomain` also refuses a domain outside ASCII in which a hyphen stands at the start, at the end or next to a dot. One regular expression beside the existing ones covers every label. Decoding the Punycode of the converted host name would find the same hyphen, but it needs a library or code of our own.

**Keep the existing message.** The field shows the same text as for `ada@bucher-.example`, because the person makes the same mistake and corrects it the same way.

**No change to `docs/arc42/` and no decision record.** The section "Validation and error handling" of `docs/arc42/08-cross-cutting-concepts.md` covers invisible characters and the part before the at sign, and neither rule changes. How the sign-in page recognises a mistyped domain is behavior that the capability `organizer-access` holds, so the decisions here affect no architecture and no existing record.

## Risks / Trade-offs

- [The rule refuses a valid address] → No valid label starts or ends with a hyphen. The test with `bücher-laden.example` shows that a hyphen inside a label still passes.
