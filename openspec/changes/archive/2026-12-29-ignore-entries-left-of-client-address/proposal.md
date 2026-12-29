# Proposal

## Why

One invalid entry in `X-Forwarded-For` makes Adunata ignore the whole header and use the address of the proxy as the address of the client. A proxy that appends to the header passes on what the client sent, so all requests with an invalid value share one limit of 20 sign-in requests per hour, although the last entry holds the true address.

## What Changes

- For a request from a trusted proxy, Adunata reads the entries of `X-Forwarded-For` from the right and stops at the first address that is no trusted proxy. Entries further left have no effect, valid or not.
- An invalid entry that Adunata meets before such an address still leads to the address of the proxy.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `instance-configuration`: The requirement "Trusted proxies" says which entry of the header counts and what an invalid entry does.

## Impact

- `client_address` in `server/access/adapters/src/limiter.rs` and its unit test
- No change to settings, the API, dependencies or the limit itself
- The example for nginx in the installation guide is out of scope, because #737 covers it
