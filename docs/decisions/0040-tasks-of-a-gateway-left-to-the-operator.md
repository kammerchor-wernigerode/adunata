# ADR 0040: Tasks of a gateway left to the operator

## Context

[ADR 0010](0010-sign-in-by-mail-link.md) limits sign-in requests per network address. Behind a reverse proxy Adunata learns that address only from `X-Forwarded-For`, so the operator has to name the proxies that Adunata trusts. A wrong value makes all clients share one limit. Reverse proxies offer such limits for any application.

ADR 0010 also gives the session cookie a form that needs HTTPS on every host except `localhost`. An instance on another host therefore cannot run over HTTP, for example in a closed network. Operators differ in their infrastructure. Adunata cannot judge it.

## Decision

We will leave the tasks of a gateway to the operator. The documentation recommends a reverse proxy for them. Adunata requires none. The [installation guide](../operating/installation.md#reverse-proxy) lists the tasks.

We will not limit sign-in requests per network address and will not read the network address of a client. The limit of sign-in links per organizer stays.

We will let the session cookie follow the scheme of the public URL. With HTTPS it is named `__Host-adunata_session` with `Secure`, `HttpOnly`, `SameSite=Strict` and `Path=/`. With HTTP it drops prefix and `Secure`. Its name then ends with the port of the public URL.

We considered a limit that Adunata requires from the proxy, a setting for the form of the cookie and a warning in the log about HTTP.

This record supersedes the limit per network address and the rule for the form of the cookie in ADR 0010.

## Status

Accepted

## Consequences

Adunata holds no network address of a client, also not in memory. Operators have one setting less that can be wrong.

Without a limit in front of Adunata, one client can send any number of requests for sign-in links. Each costs a query. An organizer gets at most three mails per hour from them. The time of the answers could tell the client which addresses belong to organizers or members. No limit slows such guessing down any more.

When a proxy refuses a request, the sign-in page shows an error. The limit of Adunata showed the usual confirmation.

Over HTTP, whoever is on the way between browser and Adunata can read and change pages, take over a session or use a personal link. Other web applications on the same host name get the session cookie too.
