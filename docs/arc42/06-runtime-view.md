# Runtime view

The scenarios show the target architecture, and the [state of the migration](11-risks-and-technical-debt.md#state-of-the-migration) says which part of the code follows it. Each scenario names building blocks of the [building block view](05-building-block-view.md#white-box-server) and the rings of the [structure of a context](08-cross-cutting-concepts.md#structure-of-a-context).

## A use case from request to commit

The scenario "A member answers an invitation" shows how one action passes the rings of [Participation](05-building-block-view.md#participation), where the secret of the link finds its invitation and where the transaction begins and ends.

```mermaid
sequenceDiagram
  actor Member
  participant Client
  participant Http as Participation, HTTP adapter
  participant UseCase as Participation, use case
  participant Port as Participation, repository port
  participant Repo as Participation, PostgreSQL adapter
  participant Domain as Participation, domain
  participant Database as PostgreSQL
  Member->>Client: answers the invitation
  Client->>Http: request with the personal link and the answer
  Http->>Http: reads the secret and the answer
  Http->>UseCase: calls the use case with secret and answer
  UseCase->>Port: begins the transaction
  UseCase->>Port: loads the invitation of the link for a change
  Port->>Repo: is implemented by
  Repo->>Database: reads and locks the invitation
  Repo-->>UseCase: invitation
  UseCase->>Domain: gives the answer to the invitation
  alt the domain accepts the answer
    Domain-->>UseCase: changed invitation
    UseCase->>Port: stores the invitation
    Port->>Repo: is implemented by
    Repo->>Database: writes the invitation
    UseCase->>Port: commits the transaction
    UseCase-->>Http: result
    Http-->>Client: response
  else the domain refuses the answer
    Domain-->>UseCase: error of the domain
    UseCase->>Port: rolls back the transaction
    UseCase-->>Http: error of the domain
    Http-->>Client: refusal with a code
  end
```

1. Participation, HTTP adapter receives the request, reads the secret from the header and turns the answer into the words of the application. A body that breaks its format is refused here, before any use case runs, see [validation and error handling](08-cross-cutting-concepts.md#validation-and-error-handling).
2. Participation, use case begins the transaction through a port, because the application knows no database, see [transactions](08-cross-cutting-concepts.md#transactions). The transaction covers everything until the use case returns.
3. Participation, repository port is the trait that the use case knows. Participation, PostgreSQL adapter implements it, locks the invitation of the link and loads it as a whole aggregate, see [concurrency](08-cross-cutting-concepts.md#concurrency).
4. The use case asks [Planning](05-building-block-view.md#planning) through a port for the gathering of the invitation. Participation, domain holds the invitation and decides with this gathering whether the answer is valid. It accepts the answer or ends with an error of the domain.
5. After an accepted answer, Participation, use case stores the invitation through the port and commits. Only then does the HTTP adapter answer. After an error of the domain it rolls back and stores nothing.

## A domain event across two contexts with a refusal

The scenario "An organizer deactivates the last active organizer" shows a domain event that takes effect inside the transaction of its use case and that another context refuses. [Roster](05-building-block-view.md#roster) announces the event and [Access](05-building-block-view.md#access) refuses.

```mermaid
sequenceDiagram
  actor Organizer
  participant Client
  participant RosterHttp as Roster, HTTP adapter
  participant RosterUseCase as Roster, use case
  participant RosterDomain as Roster, domain
  participant RosterPort as Roster, event port
  participant AccessAdapter as Access, event adapter
  participant AccessUseCase as Access, use case
  participant AccessDomain as Access, domain
  participant AccessRoster as Access, Roster adapter
  Organizer->>Client: deactivates a member
  Client->>RosterHttp: request
  RosterHttp->>RosterUseCase: calls the use case
  RosterUseCase->>RosterUseCase: begins the transaction through a port
  RosterUseCase->>RosterDomain: deactivates the member
  RosterDomain-->>RosterUseCase: member and event "about to be deactivated"
  RosterUseCase->>RosterPort: announces the event
  RosterPort->>AccessAdapter: is implemented by
  AccessAdapter->>AccessUseCase: asks whether the member may be deactivated
  AccessUseCase->>AccessRoster: asks through its port which organizers are active
  AccessRoster->>RosterUseCase: calls the query of Roster
  RosterUseCase-->>AccessRoster: active members
  AccessRoster-->>AccessUseCase: active organizers
  AccessUseCase->>AccessDomain: checks the organizer role without the member of the event
  AccessDomain-->>AccessUseCase: refuses, the member is the last active organizer
  AccessUseCase-->>AccessAdapter: error of the domain
  AccessAdapter-->>RosterUseCase: error of the domain
  RosterUseCase->>RosterUseCase: rolls back the transaction through a port
  RosterUseCase-->>RosterHttp: error of the domain
  RosterHttp-->>Client: refusal with a code
```

1. Roster, use case begins the transaction and asks Roster, domain to deactivate the member. The aggregate returns the member and the event.
2. Roster, use case announces the event through Roster, event port, a trait of its own application ring. Roster knows no other context. Access, event adapter implements the port, and the binary gives it to the port, see [how contexts connect](08-cross-cutting-concepts.md#how-contexts-connect). This is the arrow "is notified by" of the building block view.
3. Access, event adapter translates the event into a call of Access, use case. Access, use case asks Roster through its port which organizers are active. Access, Roster adapter implements the port and calls a query of Roster. The diagram shows the commands and the queries of Roster as one participant. Roster has not stored the change yet, so the answer still holds the member of the event, and Access, domain leaves this member out. It then finds that the member holds the organizer role and is the last active organizer, and it refuses. The check runs under the lock that [concurrency](08-cross-cutting-concepts.md#concurrency) names for a rule about a set.
4. The error of the domain travels back through the port and both use cases. Roster, use case ends without a change and the transaction rolls back, so nothing is stored in either context. Roster, HTTP adapter answers with a code that the person can act on.

The course without a refusal differs in step 3. Access, domain accepts, Roster, use case stores the member and commits. Access, use case deletes the role, the unused sign-in links and the sessions of the member before it answers, and the one transaction holds the changes of both contexts.

## A technical error

The scenario "The database fails while an invitation is stored" shows where a technical error ends the action and who writes the log entry. The person sees only an identifier.

```mermaid
sequenceDiagram
  actor Organizer
  participant Client
  participant Central as Binary, error handling
  participant Http as Participation, HTTP adapter
  participant UseCase as Participation, use case
  participant Repo as Participation, PostgreSQL adapter
  participant Database as PostgreSQL
  Organizer->>Client: invites members
  Client->>Central: request
  Central->>Http: passes the request on
  Http->>UseCase: calls the use case
  UseCase->>UseCase: begins the transaction through a port
  UseCase->>Repo: stores the invitation through the port
  Repo->>Database: writes the invitation
  Database-->>Repo: fails
  Repo-->>UseCase: technical error
  UseCase->>UseCase: rolls back the transaction through a port
  UseCase-->>Http: technical error
  Http-->>Central: technical error
  Central->>Central: writes one log entry with a new identifier
  Central-->>Client: response with the identifier only
```

1. Participation, PostgreSQL adapter is an outbound adapter. It turns the failure of the database into a technical error and returns it.
2. Participation, use case and Participation, domain do not handle a technical error. The use case ends, and the transaction rolls back, so the action changes nothing.
3. Participation, HTTP adapter returns the error and calls nothing of the binary. Binary, error handling stands around every inbound adapter and receives the error as a return value. It is the one place that writes the log entry, with a new identifier, see [logging](08-cross-cutting-concepts.md#logging).
4. Binary, error handling answers with the identifier and no detail of the failure, see [validation and error handling](08-cross-cutting-concepts.md#validation-and-error-handling).
