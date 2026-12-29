# ADR 0039: Zustand for client state that outlives a page

## Context

[ADR 0008](0008-client-libraries.md) names a library for routing, server state and forms. It names none for the state that the client itself owns and that has to survive the change to another page, such as the order that a person chose for a list.

Each feature therefore solves this on its own. Several modules read and write the storage of the browser, and some of them build a small store from a `Map`, a set of listeners and `useSyncExternalStore`. They differ in what happens when the browser refuses to write. Some lose the value once the page unmounts and others keep it in memory.

Coding agents write most of the code. Without a rule, each of them adds another variant.

## Decision

We will use Zustand, licensed under MIT, for client state that outlives a page. Its middleware `persist` writes to the storage of the browser, through one adapter that all stores share.

The concept for the [state of the client](../arc42/08-cross-cutting-concepts.md#state-of-the-client) says which kind of state belongs where and what the adapter does.

We considered TanStack Store, which TanStack Router already installs. It does not write to the storage of the browser, and that is the main need here. TanStack Persister, the package for that, has a single release, 0.1.1. We considered Redux, which is larger than the need because TanStack Query already holds the data of the server. We considered modules built by hand, which cause the differences described above.

## Status

Accepted. Extends the list of libraries in [ADR 0008](0008-client-libraries.md), which otherwise holds.

## Consequences

Every store that writes to the storage of the browser treats a refusal and invalid data the same way.

A value that the browser refuses to store lasts until the page reloads, unless its store has a fallback of its own.

A store reads the storage of the browser once, when its code loads. A store for a preference therefore has to listen for changes from other tabs, and a list that is open in two tabs changes in both.

A store lives as long as the page is loaded. Tests that render the client have to reset it, and a store that holds personal data has to be cleared when the session of the organizer ends.

The client ships one more dependency.
