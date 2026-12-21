# Architecture constraints

## Technical constraints

|Constraint|Explanation|
|-|-|
|Self-hosting|Each ensemble runs its own instance on its own server. There is no central service.|
|Small shared hardware|The reference installation shares a virtual machine with 2 vCPUs and 4 GB of RAM with an identity provider, a collaborative editor and databases.|
|NixOS at the reference installation|The server of the reference installation runs NixOS, so Adunata has to run as a NixOS service.|
|Low concurrency|At most about 10 people use one instance at the same time.|

## Organizational constraints

|Constraint|Explanation|
|-|-|
|License|Adunata is open source under the AGPL-3.0, see [`LICENSE`](../../LICENSE).|
|Licenses of dependencies|Every dependency of server and client, including tools for build and test, has a license approved by the OSI. A package that only tools for build and test use may have another license if [`client/license-exceptions.json`](../../client/license-exceptions.json) names it with a reason. Adunata meets the conditions of each license in every artifact it ships.|
|Team|One maintainer acts as architect. Coding agents write and review almost all code.|
|Hosting of the project|The repository and its CI run on GitHub.|

## Conventions

|Convention|Where it is defined|
|-|-|
|Rules for agents, code style, language and documentation|[`AGENTS.md`](../../AGENTS.md)|
|Planning of changes with OpenSpec|[`openspec/config.yaml`](../../openspec/config.yaml)|
|Architecture decision records|[ADR 0029](../decisions/0029-records-for-decisions-without-a-place-in-arc42.md)|
|Formatting of every file|[`.editorconfig`](../../.editorconfig)|
