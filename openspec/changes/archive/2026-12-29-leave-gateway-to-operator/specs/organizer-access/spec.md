# Spec Delta

## ADDED Requirements

### Requirement: Limit of sign-in links per address
Adunata SHALL limit how many sign-in links it sends to one address within a period. It SHALL NOT limit requests by the network address they come from. In local mode the limit per address SHALL not apply, as the capability local-mode describes.

#### Scenario: Repeated requests
- **WHEN** someone requests sign-in links for the same address more often than the limit allows while local mode is off
- **THEN** Adunata sends no further link until the period ends and shows the same confirmation

#### Scenario: Requests at the same time
- **WHEN** four requests for a sign-in link for the same organizer arrive at the same moment while local mode is off
- **THEN** Adunata sends three links

#### Scenario: Requests for many addresses
- **WHEN** 21 requests for a sign-in link within one hour name addresses that belong to no organizer and a further one names an active organizer
- **THEN** Adunata sends the link to the organizer

### Requirement: Session over HTTP and HTTPS
The session cookie SHALL follow the scheme of the public base URL. With HTTPS the browser SHALL send it only over HTTPS and only to the host of the instance. With HTTP the cookie SHALL work without HTTPS on every host, and its name SHALL hold the port of the public base URL, because browsers share cookies across the ports of a host. In both cases no script SHALL be able to read the cookie, and the browser SHALL not send it with a request from another site.

#### Scenario: Sign in over HTTP
- **WHEN** the public base URL is `http://adunata.example.org:8080` and an organizer opens the instance there and signs in with a valid link
- **THEN** the browser keeps the session, and the next request for an organizer function succeeds

#### Scenario: Sign in over HTTPS
- **WHEN** the public base URL is `https://adunata.example.org` and an organizer signs in with a valid link
- **THEN** the cookie is named `__Host-adunata_session` and carries `Secure`, `HttpOnly`, `SameSite=Strict` and `Path=/`

#### Scenario: Two instances on one host
- **WHEN** two instances have the public base URLs `http://choir.example.org:8080` and `http://choir.example.org:8081` and an organizer signs in to both in one browser
- **THEN** both sessions last

#### Scenario: Sign out over HTTP
- **WHEN** an organizer who signed in over HTTP signs out
- **THEN** the browser drops the cookie, and a further request with the old session is rejected

## REMOVED Requirements

### Requirement: Limited sign-in requests
**Reason**: A limit per network address is a task of a gateway.
**Migration**: The requirement "Limit of sign-in links per address" replaces it and keeps the rest.
