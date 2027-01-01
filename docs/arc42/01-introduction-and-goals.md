# Introduction and goals

Adunata is a web application for choirs and instrumental ensembles. Organizers invite members to gatherings, such as a rehearsal weekend, a rehearsal camp during the week or a concert. Members reply whether and when they attend, whether they need or offer a bed and whether they come by car. Ensembles install Adunata on their own servers.

## Requirements overview

The requirements live as capabilities in [`openspec/specs/`](../../openspec/specs/). This document does not repeat them.

|Capability|What it covers|
|-|-|
|[instance-configuration](../../openspec/specs/instance-configuration/spec.md)|How operators configure an instance and how Adunata checks the configuration|
|[localization](../../openspec/specs/localization/spec.md)|Languages of the client and of mail, catalogs and date formats|
|[mail-delivery](../../openspec/specs/mail-delivery/spec.md)|Sending mail through the outbox with encryption and retries|
|[service-operation](../../openspec/specs/service-operation/spec.md)|Installing, starting, migrating, monitoring and stopping an instance|
|[local-mode](../../openspec/specs/local-mode/spec.md)|Starting a debug run on `localhost` with a default organizer and sign-in links in the log|
|[organizer-access](../../openspec/specs/organizer-access/spec.md)|Signing in and out as an organizer and granting the organizer role|
|[member-roster](../../openspec/specs/member-roster/spec.md)|The list of members that organizers keep|
|[gatherings](../../openspec/specs/gatherings/spec.md)|Creating, editing and cancelling gatherings|
|[invitations](../../openspec/specs/invitations/spec.md)|Inviting members to a gathering and managing their personal links|
|[responses](../../openspec/specs/responses/spec.md)|How members answer, what they see of others and what organizers see|
|[ensemble-sections](../../openspec/specs/ensemble-sections/spec.md)|The sections of an ensemble, such as voice or instrument groups, with their names and order|
|[projects](../../openspec/specs/projects/spec.md)|Projects as collections of gatherings, with name, description, span and order|
|[user-interface](../../openspec/specs/user-interface/spec.md)|Look and behavior that every page shares, and the shared blocks that show days, periods of presence, alerts, choices and states|

## Quality goals

The goals are ordered by priority.

|Priority|Goal|What it means for Adunata|
|-|-|-|
|1|Operability|An operator without operations experience installs, configures, updates and monitors an instance by following the documentation.|
|2|Data protection and security|Adunata stores only the personal data that gatherings and the planning of projects need, shows each person only what their role allows and keeps secrets and invitation links out of logs and storage.|
|3|Reliability|An action either completes or changes nothing, also when it touches several parts of the server. Two people who change the same data at the same time never lose a change. A technical error reaches the person only as an identifier and leaves one entry in the log.|
|4|Maintainability|A change stays inside the building block that owns the rule. Rules run in tests without a service. A maintainer or a coding agent finds the place of a rule from the documentation and from the path of a file.|
|5|Accessibility|Members and organizers use every function with a keyboard, a screen reader or enlarged text, also on a phone.|
|6|Localization|Every text in the client and in mail appears in the reader's language, starting with German and English.|
|7|Efficiency|One instance runs next to other services on a small shared server.|

Reliability ranks above maintainability, because an action that touches several contexts has to complete or fail as a whole, even where separate contexts would suggest separate transactions. Maintainability ranks above efficiency, because more abstraction costs some performance.

## Quantities

The quantities size one instance.

|Quantity|Value|Source|
|-|-|-|
|People who use an instance at the same time|At most about 10|[Architecture constraints](02-architecture-constraints.md#technical-constraints)|
|Hardware of the reference installation|A virtual machine with 2 vCPUs and 4 GB of RAM, shared with other services|[Architecture constraints](02-architecture-constraints.md#technical-constraints)|
|Mails per gathering|A few hundred|[ADR 0006](../decisions/0006-outbox-for-mail.md)|

## Stakeholders

|Role|Expectations of this documentation|
|-|-|
|Organizer|None directly. Organizers are represented through the quality goals and the capabilities.|
|Member|None directly. Members are represented through the quality goals and the capabilities.|
|Operator|Knows what Adunata needs to run and where to find the operating documentation.|
|Maintainer in the architect role|Keeps the structure, the decisions and the risks in view and judges changes against them.|
|Coding agent|Finds where a fact belongs and which constraints, decisions and concepts apply before writing code.|
|Contributor|Understands the structure well enough to propose a change in the right place.|
