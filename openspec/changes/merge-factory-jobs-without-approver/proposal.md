# Proposal

## Why

The role `approver` decides after CI and the review bots whether a pull request of the factory merges or waits for a person. The 49 decisions in `factory/jobs/` up to job 055 show what it decides by. 28 say APPROVE and 21 say ESCALATE. No ESCALATE names an acceptance criterion that was not met. Each one names a topic from the list in `approver.md`, such as a dependency, a migration, an architecture decision record or a rule of access.

The approver therefore does the work of a list. It reads the whole job folder and the diff with Opus to reach a result that a comparison of paths gives. The checks it repeats have run before it: the gate, the code review, `reviewer-openspec`, CI and the review bots.

Most topics of the list do not need a person. In job 057 the approver escalated for a security header, a dependency, an architecture decision record and a rule for operators. A person merged the pull request without a change. A wait of that kind holds a finished job for hours.

One topic still needs a person. It is a change to how Adunata is deployed, released, built in CI or operated, or to the instructions that agents and review bots follow. A fault there shows only after the merge, and no check of the factory covers it.

## What Changes

- **BREAKING** The role `approver` goes away. No agent decides about a merge.
- After a remote review that passes, `factory/bin/job merge` decides by the paths that the branch changed. A branch that changes a path of deploy, CI, operation or the instructions of agents goes to `needs-human`. Every other branch merges at once.
- The paths are a list in `factory/config.json` that holds `.github/`, `flake.nix`, `nix/`, `deploy/`, `docs/operating/`, every `AGENTS.md` and `CLAUDE.md`, `.claude/`, `.agents/`, `.coderabbit.yaml` and `openspec/config.yaml`.
- A pull request no longer waits for a person because it adds a dependency, migrates the database, records an architecture decision or changes who may see or change what.
- `decision.md` stays. The script writes it, with the paths that made the job wait.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. The software factory is tooling for development and has no capability in `openspec/specs/`.

## Impact

- `factory/bin/job`: the command `job merge` and the step from `approve`.
- `factory/config.json`: the new list of paths.
- `.claude/agents/approver.md`: deleted.
- `.agents/skills/factory/SKILL.md`, `AGENTS.md`, `factory/NOTICE.md`, `factory/dashboard.html` and every role that names the approver.
- A job in progress needs no migration. A job that waits in `approve` merges or escalates with the next `job merge`.
