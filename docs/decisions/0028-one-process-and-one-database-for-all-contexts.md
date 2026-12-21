# ADR 0028: One process and one database for all contexts

## Context

Ensembles host Adunata themselves, often without operations experience. At most about 10 people use one instance at the same time. Each additional process or service adds work for every operator.

The server consists of bounded contexts, which the [building block view](../arc42/05-building-block-view.md#white-box-server) describes. Separate contexts could run as separate processes, could each own a database and could each commit on their own. An action such as a gathering that joins a project changes data of two contexts. Reliability ranks above maintainability among the quality goals.

## Decision

We will run all contexts in one process. We will keep the data of all contexts in one PostgreSQL database, with one schema per context. We will run each action in one transaction, also when it changes data of several contexts.

We considered separate services per context, which add deployment and operations work without a benefit at this scale. We considered a transaction per context with a later exchange of events, which leaves the contexts in disagreement for a time and cannot refuse an action that another context forbids.

## Status

Accepted. Supersedes [ADR 0007](0007-modular-monolith.md).

## Consequences

Operators run one process and back up one database. An action either changes every context it touches or none. The database user of Adunata needs the right to create schemas in its database.

Whether one transaction can pass through the ports of several contexts without much code is not proven yet. If the first context that is built shows that it cannot, a new record supersedes this one.

The contexts are coupled at run time through the shared transaction. A slow or failing part of one context delays or fails the whole action.

The structure of the code inside the process is no part of this record. The [building block view](../arc42/05-building-block-view.md) and the [cross-cutting concepts](../arc42/08-cross-cutting-concepts.md) describe it.
