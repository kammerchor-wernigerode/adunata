# Spec Delta

## ADDED Requirements

### Requirement: Log entry for actions on sign-in, sessions and roles
For each request for a sign-in link, each sign-in, each sign-out and each action of an organizer that lists, grants or revokes the organizer role, Adunata SHALL write one log entry that names the action and the status of its answer. The entry SHALL contain no personal data and no secret. The check of a session that goes with another action SHALL write no entry of its own.

#### Scenario: Sign-in that succeeds
- **WHEN** an organizer signs in with a valid link
- **THEN** the log holds one entry with the name of the action and the status 201, and the entry holds neither the mail address nor the secret of the link

#### Scenario: Check of a session inside an action
- **WHEN** a signed-in organizer grants the role to a member
- **THEN** the log holds one entry for the grant and none for the check of the session

#### Scenario: Request without a session
- **WHEN** a request for the current session arrives without a session
- **THEN** the log holds one entry with the name of the action and the status 401

#### Scenario: Request beyond the limit per address
- **WHEN** someone requests one sign-in link more for the address of an organizer than the limit allows
- **THEN** the log holds one entry with the name of the action and the status 202, and the entry does not hold the mail address

### Requirement: Recommended reverse proxy
The installation guide SHALL recommend a reverse proxy with HTTPS and SHALL say that Adunata does not require one. It SHALL give one complete example of a reverse proxy that serves HTTPS and sets `Strict-Transport-Security`. It SHALL say that Adunata does not set `Strict-Transport-Security`. The example SHALL leave the `Content-Security-Policy` of Adunata as it is.

#### Scenario: Response through the example proxy
- **WHEN** a client requests `/` over HTTPS through a proxy with the configuration of the guide
- **THEN** the response has status 200, one header `Strict-Transport-Security` with a `max-age` and exactly the `Content-Security-Policy` header that Adunata sent, apart from the value of the nonce

#### Scenario: Read whether a proxy is needed
- **WHEN** an operator reads the part about the reverse proxy
- **THEN** it recommends a reverse proxy with HTTPS, says that Adunata also runs without one and names HTTPS, the redirect from HTTP, `Strict-Transport-Security`, compression, an access log, limits for slow and idle connections and a rate limit as tasks that Adunata leaves to it

### Requirement: Documented operation over HTTP
The installation guide SHALL say that an instance can run with a public base URL that uses HTTP, and SHALL name what follows from it.

#### Scenario: Read what follows from HTTP
- **WHEN** an operator reads the part about HTTP
- **THEN** it says that whoever is on the way between browser and Adunata can read and change the pages and can use the personal links and the session of an organizer
- **AND** it says that other web applications on the same host name get the session cookie, whatever their port
- **AND** it says that a browser can warn before it opens a public address over HTTP
- **AND** it says that the buttons that copy text do not work outside `localhost`, because browsers offer the clipboard only over HTTPS
- **AND** it says that the public base URL has to be the address that people open in the browser, because Adunata refuses every change from another address

#### Scenario: Read about a move to HTTPS
- **WHEN** an operator reads the part about HTTP
- **THEN** it says that organizers sign out before the instance moves to HTTPS, because a session that somebody read over HTTP otherwise stays valid until it expires
- **AND** it says that a personal link that somebody read stays valid until a new mail replaces it or an organizer revokes it

#### Scenario: Reach Adunata without a proxy
- **WHEN** an operator sets the listen address and the public base URL as the guide describes for an instance without a reverse proxy
- **THEN** a browser opens the instance at the public base URL through a network address of the host that is no loopback address
- **AND** the guide says for each installation method which address or port to open and that the service itself listens on no port below 1024
- **AND** it says that a published port of a container can bypass the firewall of the host and that nothing limits slow and idle connections without a proxy

### Requirement: Documented rate limit in the reverse proxy
The installation guide SHALL show for nginx how to limit requests for sign-in links per network address. It SHALL call the limit optional and say that Adunata limits the links per organizer without it. It SHALL say that Caddy needs an additional module for such a limit.

#### Scenario: Limit of the example
- **WHEN** one network address sends more requests for a sign-in link through nginx with the example of the guide than the example allows
- **THEN** nginx answers the further ones with status 429 and passes none of them to Adunata
- **AND** a request from another network address reaches Adunata

#### Scenario: Read what people see beyond the limit
- **WHEN** an operator reads the part about the rate limit
- **THEN** it says that the sign-in page shows an error message when the proxy refuses a request
- **AND** it says that the limit also slows down a sender who tries to find out which addresses belong to organizers or members
- **AND** it says that the limit does not hold back a sender who keeps changing the IPv6 address

## MODIFIED Requirements

### Requirement: Configuration file of the NixOS module
The NixOS module SHALL have an option for the path of a configuration file. The service SHALL read the file even when only root may read it. A setting that the module passes from an option, including the default of an option, SHALL win over the same setting in the file. When a configuration file is named, the module SHALL refuse an option whose value is empty, because Adunata takes an empty variable as not set.

#### Scenario: File that only root may read
- **WHEN** an operator sets `services.adunata.configFile` to a file that belongs to root with mode `0600` and sets `imprint-url` in the table `legal`
- **AND** leaves `services.adunata.legal.imprintUrl` unset
- **THEN** Adunata starts and `GET /api/legal-links` returns that address as `imprintUrl`

#### Scenario: Option and file set the same setting
- **WHEN** the file sets `name` in the table `ensemble` and `services.adunata.ensemble.name` holds another name
- **THEN** `GET /api/legal-links` returns the name from the option

#### Scenario: Default of an option and the file
- **WHEN** the file sets `listen-address` in the table `http` to `127.0.0.1:9000` and the operator leaves `services.adunata.http.listenAddress` at its default
- **THEN** Adunata listens on `127.0.0.1:8080`

#### Scenario: Empty option next to a file
- **WHEN** an operator sets `services.adunata.configFile` and sets `services.adunata.smtp.host` to an empty string
- **THEN** the evaluation of the configuration fails, and the message names `ADNT_SMTP_HOST`

#### Scenario: No file named
- **WHEN** an operator leaves `services.adunata.configFile` unset
- **THEN** the unit of the service sets no `ADNT_CONFIG_FILE` and loads no credential for it

## REMOVED Requirements

### Requirement: Log entry for each action on sign-in, sessions and roles
**Reason**: The scenario about the limit per network address has no subject any more.
**Migration**: The requirement "Log entry for actions on sign-in, sessions and roles" replaces it and keeps the rest.

### Requirement: Documented reverse proxy
**Reason**: Adunata requires no reverse proxy and reads no `X-Forwarded-For`.
**Migration**: The requirement "Recommended reverse proxy" replaces it and keeps the rest.
