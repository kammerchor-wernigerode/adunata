# Proposal

## Why

`job merge` refuses to merge while a comment of the last local review or a thread of the last remote review has no reply. That check runs only for a job in `approve`. A job that waits for a person in `needs-human` never reaches it.

In the run that merged #300 to #343, a person approved two such jobs in the chat. `job merge` does not accept a job in `needs-human`, so the orchestrator merged both with `gh pr merge`, although the skill allows a merge only through the script. The job of #300 merged with six comments of its last local review unanswered, three of them blocking. Eight threads of its remote review stayed unresolved. Nobody read the six comments again until a later count found them.

A person can also merge the pull request on GitHub. `job queue` then moves the job to `merged`, whatever its last review left open, and nothing names the open comments.

Each settle run also files one issue per comment that is worth keeping. The same run left 41 open issues without a label for ten pull requests.

## What Changes

- `job merge` accepts a job in `needs-human` that has a pull request. The flag `--approved` states the approval of a person. It skips the check of `human_paths` and keeps every other check.
- Such a job is settled before the merge like a job in `approve`. The settle run then also answers comments that block.
- `job merge` refuses such a job while a check of the pull request is pending or failed.
- For such a job the script posts the replies and resolves the threads of the newest remote review of the job, also when that review belongs to an earlier round.
- When a person merges a pull request on GitHub with comments or threads without a reply, the script names them in one comment on the pull request.
- A settle run files at most one issue for the job. That issue collects every comment that is worth keeping.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. The software factory is tooling for development and has no capability in `openspec/specs/`.

## Impact

- `factory/bin/job`: `job merge`, the check before a merge and the step to `merged`.
- `.agents/skills/factory/SKILL.md`: what the orchestrator does when a person approves a job in the chat.
- `.claude/agents/builder.md`: the section "Settle run".
- `AGENTS.md` and `factory/NOTICE.md`, where they describe the merge and the settle run.
- A job in progress needs no migration.
