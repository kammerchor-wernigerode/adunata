# Proposal

## Why

The sign-in page accepts a mail address such as `ada@bücher-.example` and tells the person to check the inbox. No domain can have a label with a hyphen at its edge, so the person waits for a mail that never arrives. The page already refuses the same typo in an ASCII label, such as `ada@bucher-.example`.

## What Changes

- The request for a sign-in link counts an address as incomplete when a label of its domain, as typed, starts or ends with a hyphen. This now also holds for a label with characters outside ASCII.
- The person sees the existing message for an incomplete address at the field, and no request goes out.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `organizer-access`: The requirement "Domain outside ASCII in the request for a sign-in link" gains the rule about hyphens at the edge of a label.

## Impact

- `client/src/routes/_public/sign-in/-components/RequestSignIn.tsx` and `client/src/routes/_public/sign-in/sign-in.integration.test.tsx`
- No change to the API, the server, the texts or the dependencies
