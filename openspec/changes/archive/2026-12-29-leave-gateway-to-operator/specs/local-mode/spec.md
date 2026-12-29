# Spec Delta

## MODIFIED Requirements

### Requirement: Local mode only on localhost
Adunata SHALL refuse to start in local mode unless the host of the public base URL is `localhost` and the listen address is a loopback address.

#### Scenario: Public URL on another host
- **WHEN** an operator runs `adunata serve --local` with the public base URL `https://adunata.example.org`
- **THEN** Adunata exits with a non-zero status before it opens a port or touches the database and names the public base URL as the reason

#### Scenario: Listen address on every interface
- **WHEN** an operator runs `adunata serve --local` with the public base URL `http://localhost:8080` and the listen address `0.0.0.0:8080`
- **THEN** Adunata exits with a non-zero status before it opens a port or touches the database and names the listen address as the reason

#### Scenario: Public URL with HTTP on another host
- **WHEN** an operator runs `adunata serve --local` with the public base URL `http://adunata.example.org:8080` and a loopback listen address
- **THEN** Adunata exits with a non-zero status before it opens a port or touches the database and names the public base URL as the reason

### Requirement: No limit per address in local mode
In local mode Adunata SHALL send a sign-in link for every request for an active organizer, however many links it created for that address within the period.

#### Scenario: Request after several restarts
- **WHEN** Adunata in local mode created more sign-in links for an organizer within one hour than the limit per address allows
- **AND** that organizer requests another link through the sign-in page
- **THEN** Adunata sends the mail and writes the link to its log
