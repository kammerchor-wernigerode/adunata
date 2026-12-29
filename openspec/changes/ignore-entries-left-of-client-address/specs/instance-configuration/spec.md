# Spec Delta

## MODIFIED Requirements

### Requirement: Trusted proxies
The operator SHALL be able to name the networks of reverse proxies that Adunata trusts. Adunata SHALL take the network address of a request from the header `X-Forwarded-For` only when the request comes from such a network. It SHALL then use the rightmost address in the header that is no trusted proxy, unless an invalid entry stands to the right of it. Without the setting Adunata SHALL trust only the loopback addresses.

#### Scenario: Header from an untrusted client
- **WHEN** a client that is not a trusted proxy sends a request with its own `X-Forwarded-For` header
- **THEN** Adunata uses the address of the connection and ignores the header

#### Scenario: Several addresses in the header
- **WHEN** a trusted proxy sends a request whose `X-Forwarded-For` header holds two addresses that are no trusted proxies and then the address of another trusted proxy
- **THEN** Adunata uses the second address

#### Scenario: Invalid entry left of the client address
- **WHEN** a trusted proxy sends a request whose `X-Forwarded-For` header holds an entry that is no IP address, with or without characters outside ASCII, and to the right of it an address that is no trusted proxy
- **THEN** Adunata uses that address

#### Scenario: Invalid entry right of the client address
- **WHEN** a trusted proxy sends a request whose `X-Forwarded-For` header holds an address that is no trusted proxy and to the right of it an entry that is no IP address, with or without characters outside ASCII
- **THEN** Adunata uses the address of the proxy that sent the request

#### Scenario: No client address in the header
- **WHEN** a trusted proxy sends a request without an `X-Forwarded-For` header or with one that holds only addresses of trusted proxies
- **THEN** Adunata uses the address of the proxy that sent the request
