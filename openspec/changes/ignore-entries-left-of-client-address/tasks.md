# Tasks

## 1. Client address

- [x] 1.1 Extend the unit test `client_address_behind_proxies` in `server/access/adapters/src/limiter.rs` with these cases: an invalid entry left of a client address, an entry with a byte outside ASCII left of it in the same line, each of the two right of it, an invalid entry in an earlier header line, a line with a byte outside ASCII after a line with a client address, and a header with only trusted proxies. Verify that the cases with an invalid entry on the left fail on an assertion before task 1.2.
- [x] 1.2 Change `client_address` to search the entries from the right and to stop at the first one that is no trusted proxy, with entries split as bytes, as design.md describes. Verify that the tests of the crate pass and that `request_through_a_trusted_proxy` in `server/src/access.rs` still passes.
