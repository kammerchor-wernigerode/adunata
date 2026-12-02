# Proposal

## Why

Fourteen requirements in the main specs have a description longer than 500 characters, so `openspec validate --specs --strict` fails. Each of them holds several behaviors, which makes it hard to read and to test.

## What Changes

- Each long requirement keeps its header and every scenario and its description shrinks to one behavior of at most 500 characters.
- Each behavior cut from a description becomes a requirement of its own with scenarios that restate only what the old text said.
- No behavior changes. Every sentence of an old description lands in exactly one requirement.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `gatherings`: split "Save and add another gathering" and "Deadline for responses".
- `instance-configuration`: split "Mail confinement settings".
- `invitations`: split "Remind pending members" and "Calendar file with invitation and reminder".
- `responses`: split "Change a response", "Overview for organizers", "Remind action on the overview", "Calendar file on the response page", "Content of the calendar file", "Identity and updates of the calendar entry", "Columns of the CSV file", "Decline after the deadline" and "Car and free seats".

## Impact

Only the files under `openspec/specs/` change, once the change is archived. No code, API or documentation changes.
