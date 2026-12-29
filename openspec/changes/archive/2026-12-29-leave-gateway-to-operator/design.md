# Design

## Context

See proposal.md for the motivation. `SignInLimiter` in `server/access/adapters/src/limiter.rs` counts requests per network address in memory. `ClientAddress` in the same file takes that address from the connection or from `X-Forwarded-For` of a trusted proxy. Nothing else reads the address of a client. The limit per organizer sits in the use case `request_sign_in_link` and counts links in the database.

`parse_public_url` accepts `http` only for the host `localhost`. The session cookie takes its form from `PublicUrl::localhost_port`. With a port it is `adunata_session_<port>` without `Secure`, otherwise `__Host-adunata_session` with `Secure`. The check of local mode uses the same function.

## Goals / Non-Goals

**Goals:**

- No code of Adunata handles the network address of a client.
- One rule decides the form of the session cookie, and no setting is needed for it.
- The guides separate what Adunata needs from what they recommend.

**Non-Goals:**

- Moving `Content-Security-Policy`, `Referrer-Policy`, `X-Content-Type-Options`, `Cache-Control` or the check of `Origin` out of Adunata. They protect its own pages, and an operator who forgets one in a proxy would not notice. The nonce in the policy of the entry page also has to match its HTML.
- Loosening local mode, which writes sign-in links to the log.

## Decisions

### Remove the limit per network address without a replacement in Adunata

`limiter.rs`, `trusts_proxy` and `limiter` of `Wiring`, `Network`, `trusted_proxies` and `into_make_service_with_connect_info` go. The limit per organizer stays and bounds the mail to three links per hour and organizer. An unknown address costs a query and never causes a mail. The use case now locks the role of the organizer before it counts the links, because requests at the same moment could otherwise each count too few. The removed limit kept such bursts small. The answer is the same for every address, but an organizer causes more queries and a member without the role causes some of them. So a sender could try to tell them from strangers by the time of the answer. The old limit slowed that down. We accept this and record it as a risk. We rejected equal work for unknown addresses, because nothing can show that the times stay equal, and one limit for all requests together, because one sender could then block sign-in for everyone.

We rejected keeping the limit without the setting. Behind a proxy all clients would then share one address and one limit. We rejected a requirement for a limit in the proxy, because Caddy needs a build with an additional module for it and the infrastructure is the choice of the operator.

### Remove the support for arrays in the configuration file

`trusted-proxies` is the only setting that takes one, so `LIST_SETTING` and `Shape::TextOrList` have no use left. An array is then a value of a wrong type like any other.

### Derive the cookie from the scheme of the public URL

A function of `PublicUrl` returns the port when the scheme is `http` and nothing when it is `https`. The cookie takes its form from that result, so the form that exists for `localhost` serves every host. The port stays in the name, because browsers share cookies across the ports of a host. Local mode gets a check of its own for the host `localhost`.

An instance on `https://localhost` changes to the strict form. Its organizers sign in once more.

Two instances with HTTPS on different ports of one host still share the name of the cookie, as today outside `localhost`. A port in that name would change it for every instance to serve a rare setup.

We rejected a setting for the cookie, because it could contradict the public URL. We rejected the scheme in `X-Forwarded-Proto`, because Adunata would then have to trust a proxy again.

### Read the public URL as a browser does

The crate `url`, which Adunata uses already, parses the public URL in place of `Uri`. It refuses a port that is no port and an empty host. It also writes the host as a browser does, so an IPv6 address in its long form matches the header `Origin`. HTTP on every host makes both mistakes more likely. Each would let Adunata start and then refuse every change.

### Name the consequences of HTTP in the guide and log no warning

The operator wrote `http://` into the configuration, so a warning at each start tells them nothing new. The guide names the consequences once.

### Remove the option of the NixOS module without a message of its own

NixOS already stops the build and names an option that does not exist. Only instances on a pre-release ever set this one, so a message in the module would stay for no one. There is no deprecation before the removal, because no stable release exists yet.

### Test the rate limit of the guide against nginx

The guide shows two fragments below the plain example and says where each goes. The first is the line `limit_req_zone` above the servers. The second is a complete `location = /api/sign-in-requests` with `limit_req`, `limit_req_status 429` and its own `proxy_pass`, for the server with HTTPS. So the plain example stays complete without the limit. The VM test inserts both into the plain example at these places, in place of the check that clients have limits of their own. It tests the limit with plain nginx only. The example for the NixOS module of nginx gets none.

We rejected one example that includes the limit, because an operator would have to take lines out to get the plain setup. We rejected a second complete example, because it repeats the server with HTTPS.

The guide only describes the limit for Caddy, because nixpkgs builds Caddy without the module.

### Describe access without a proxy for each installation method

The unit of the NixOS module and the example unit take every capability away, so Adunata binds no port below 1024. The public URL therefore carries a port, such as `http://adunata.example.org:8080`, unless something else forwards port 80.

|Method|What the operator changes|
|-|-|
|NixOS|`http.listenAddress` to `[::]:8080` and the port in `networking.firewall.allowedTCPPorts`|
|Container|The published port from `127.0.0.1:8080:8080` to `8080:8080`|
|Release binary|`ADNT_HTTP_LISTEN_ADDRESS` to `[::]:8080` and the port in the firewall|

No VM test covers this. It is a listen address and a published port, and task 2.3 opens an instance through a network address once.

### Text of the product site

The entry about the reverse proxy leaves the list "Requirements", in German "Voraussetzungen". The sentence "A reverse proxy with HTTPS in front of Adunata is recommended, for example Caddy or nginx.", in German "Empfohlen ist ein Reverse Proxy mit HTTPS vor Adunata, zum Beispiel Caddy oder nginx." follows directly below the list. The descriptions of the page and of `llms.txt` name PostgreSQL and mail server and no reverse proxy.

### Drop the fixed network of the container examples

The examples for Docker and Podman set a subnet and a gateway only so that `ADNT_HTTP_TRUSTED_PROXIES` can name the gateway. Both go from the guide. `nix/test.nix` relies on the subnet for PostgreSQL and its firewall, so the test adds it to the network file from the guide.

## Architecture documentation

|Section|Change|
|-|-|
|3 Context and scope|The channel of organizers and members is HTTP from a browser, directly or through a reverse proxy that can add HTTPS. The section says that the public URL may use either scheme.|
|4 Solution strategy|The row "Sign-in" links the new record.|
|7 Deployment view|The proxy is an optional, recommended node. The element table links the list of tasks in the installation guide and the record. The trusted proxies go from the table of ways to run Adunata.|
|8 Cross-cutting concepts|"Authentication and authorization" names the limit per organizer and the rule for the cookie. "Concurrency" says that requests for one organizer take turns. "Process model" no longer names the limit in memory.|
|9 Architecture decisions|The new record joins the table, and ADR 0010 counts as partly superseded.|
|11 Risks and technical debt|A new accepted risk. A sender of many requests for sign-in links could learn from the time of the answers who is an organizer or a member. A limit in the proxy slows that down.|
|12 Glossary|"Trusted proxy" goes.|

## Decision record

The change reverses parts of ADR 0010, so it needs a record under ADR 0029. The other decisions need none:

- The removal of arrays and the check of the public URL are details of the configuration, which the spec `instance-configuration` and the configuration reference document.
- The missing warning about HTTP is part of the record. The guide names the consequences.
- The removal of the option without a message and the fixed network of the examples concern the NixOS module and the guide. Neither changes the structure.
- Access without a proxy has its place in section 7.
- The test of the rate limit concerns tests, which ADR 0029 excludes.
- The text of the product site is no architecture.

The record for the limit and the cookie is [ADR 0040](../../../../docs/decisions/0040-tasks-of-a-gateway-left-to-the-operator.md).

## Risks / Trade-offs

- [One client requests links for every organizer whose address it knows] → Each organizer gets at most three mails per hour. The guide shows a limit for nginx.
- [An operator sets `https://` as the public URL, but people open the instance over `http://`] → The browser drops the cookie and the check of `Origin` refuses the request. The guide says that the public URL has to be the address that people open.
- [A configuration file still holds `trusted-proxies`] → Adunata stops before it touches the database and names the key. The pull request holds the text for "Before you update" in its description, because that section becomes the message of the tag and has no file in the repository.
- [The change `ignore-entries-left-of-client-address` is not archived yet and modifies the requirement "Trusted proxies", which this change removes] → Archive it before this one. In the other order its delta finds no requirement to modify. Its code lies only in `limiter.rs` and goes with that file.
