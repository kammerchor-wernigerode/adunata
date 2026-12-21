# ADR 0029: Records for decisions without a place in arc42

## Context

[ADR 0001](0001-record-architecture-decisions.md) asks for a record for each decision that affects the structure, quality attributes, dependencies, interfaces or construction techniques of Adunata. That covers almost every decision about the architecture.

The architecture documentation follows arc42. Its sections hold decisions too, each next to the structure or the concept it shapes. A decision about the cut of the server then has two homes, the record and the building block view, and the two can drift apart.

Gernot Starke, "Effektive Softwarearchitekturen", 10th edition, section 5.4.7, places a decision in the part of the documentation that holds its subject and keeps a record only for a decision that fits none of these parts.

## Decision

We will document a decision about the architecture in the section of `docs/arc42/` that holds its subject, with its reason and the alternatives that were rejected.

|Decision about|Section|
|-|-|
|An external interface|Context and scope|
|The structure or the dependencies of building blocks|Building block view, and the runtime view for what happens over time|
|Several building blocks, a technology, a framework or a product|Cross-cutting concepts|
|The way to fulfil an essential quality goal|Solution strategy|

We will write a record in `docs/decisions/` only for a decision that fits none of these sections. A decision that changes or reverses an existing record also gets a record, so that the earlier one is marked as superseded.

Tooling for development, tests and CI is no architecture and gets neither.

Format, file names, numbering and the rule that a record is never deleted stay as ADR 0001 describes them.

## Status

Accepted. Supersedes the rule of [ADR 0001](0001-record-architecture-decisions.md) for which decision gets a record.

## Consequences

Each decision has one home. A reader who looks for the reason of a structure finds it next to the structure.

The records hold fewer decisions. A reader who looks in `docs/decisions/` for the reason of the cut of the server finds none there and has to read the building block view.

A decision inside the architecture documentation has no history of its own. Git holds what it said before.

The existing records about a technology stay, because a record is never deleted. A change of such a decision gets a new record. A new decision about a technology goes to the cross-cutting concepts.
