# Context and scope

## Business context

Adunata is one instance per ensemble. People use it through a browser. It sends mail through the ensemble's mail server and keeps its data in PostgreSQL.

```mermaid
flowchart LR
  organizer[Organizer] -- manages gatherings and members --> adunata[Adunata]
  member[Member] -- answers invitations --> adunata
  operator[Operator] -- configures, updates and monitors --> adunata
  adunata -- sign-in links, invitations, reminders, changes and cancellations --> mailServer[Mail server]
  mailServer -- delivers mail --> member
  mailServer -- delivers sign-in links --> organizer
  adunata -- stores data --> postgres[(PostgreSQL)]
```

|Partner|Sends to Adunata|Receives from Adunata|
|-|-|-|
|Organizer|Sign-in requests, members, gatherings, invitations and responses on a member's behalf|Sign-in links by mail, the member list, the data of one member as a JSON file and the overview of responses with totals and as a CSV file|
|Member|Responses through the personal link|Invitation, reminder, change and cancellation mail, the response page with the attendees and the calendar file of the gathering, which the calendar application of the member reads|
|Operator|Configuration and the start, update and stop of the service|Health status and logs|
|Mail server|Acceptance or rejection of each mail|Mail to deliver|
|PostgreSQL|Stored data|Queries and schema migrations|

## Technical context

|Partner|Channel|
|-|-|
|Organizer and member|HTTP from a browser, directly or through a reverse proxy that can add HTTPS. The public URL may use either scheme, see [ADR 0040](../decisions/0040-tasks-of-a-gateway-left-to-the-operator.md).|
|Operator|Environment variables, an optional configuration file and secret files, the health endpoint `/api/health`, the commands `adunata healthcheck` and `adunata config`, JSON logs on standard output and the [exit status](../operating/installation.md#commands) of a failed start|
|Mail server|SMTP|
|PostgreSQL|The PostgreSQL protocol over a Unix socket or over TCP, with TLS as `sslmode` in the database URL sets, see [ADR 0020](../decisions/0020-tls-to-the-database-configured-in-its-url.md)|
