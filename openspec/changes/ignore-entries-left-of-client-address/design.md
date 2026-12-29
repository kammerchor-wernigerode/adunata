# Design

## Context

See proposal.md for the motivation. `client_address` in `server/access/adapters/src/limiter.rs` parses all entries into one `Option<Vec<IpAddr>>` and only then searches from the right. A single failure empties the list.

The function also drops a header line that `HeaderValue::to_str` refuses, which happens when any byte of the line is outside ASCII. A proxy that appends writes its entry into the same line, so a client that sends such a byte causes the same fault. A dropped line also lets the search go on to an earlier line.

## Goals / Non-Goals

**Goals:**

- Nothing that a client sends to the left of the entry of the proxy changes the result.

**Non-Goals:**

- Other forms of an entry, such as an address with a port, which stays invalid
- The limit itself and the example for nginx in the installation guide

## Decisions

### Search from the right without a list

The function goes through the header lines and their entries from the right, skips each trusted proxy and stops at the first entry that is anything else. A valid address there is the client. An invalid entry there leads to the address of the proxy, as does the end of the header. Parsing happens during the search, so entries further left are never read.

Skipping invalid entries and searching on was rejected. An entry left of an invalid one may come from the client, who could then choose the address that the limit counts.

### Entries are split as bytes

The function splits each line at the commas as bytes and converts each entry on its own. An entry that is not valid text is an invalid entry like any other, on either side of the client address. Keeping `to_str` for the whole line was rejected, because one byte outside ASCII on the left would still hide the entry of the proxy.

An empty entry stays invalid, as today.

### Tests

The unit test `client_address_behind_proxies` grows by the cases of the delta. The function takes the peer, the headers and the trust rule as arguments, so no test needs a server. The integration test `request_through_a_trusted_proxy` in `server/src/access.rs` already covers the wiring.

### Architecture documentation

No section of arc42 changes. The section "Cross-cutting concepts" in `docs/arc42/08-cross-cutting-concepts.md` already says that the network address is the rightmost entry that is no trusted proxy, and the code now follows it. The spec holds the case of an invalid entry.

No decision needs a record, because section 8 holds the subject and no existing record changes.

## Risks / Trade-offs

- [A trusted proxy writes an entry that is no plain address, such as one with a port] → All its clients share one limit, as today.
