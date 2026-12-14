# Design

## Context

`job publish` ends in the stage `remote` and prints `remote PASS` when CI and the review bots raised nothing that blocks. `advance` then moves the job to `approve`. The orchestrator starts the role `approver`, which writes `decision.md` with `APPROVE` or `ESCALATE` on its first line. For `APPROVE` the orchestrator runs `job merge`, which moves the job to `merging`, checks for a conflict with the base and merges the head that the remote review verified. For `ESCALATE` it runs `job advance <id> needs-human`, which posts the decision on the pull request and labels the issue.

`escalate(job, why)` writes a `decision.md` for an escalation that the approver did not make. `give_up` sends a job to `needs-human` with a reason. `factory/config.json` already holds one list of paths, `protected_paths`, which the gate reads.

## Goals / Non-Goals

Goals:

- No agent runs between a remote review that passes and the merge.
- A pull request waits for a person only when it changes deploy, CI, operation or the instructions of agents.

Non-Goals:

- No change to the stages of a job. `approve` and `merging` stay, so that the state machine, the dashboard and the jobs in `factory/jobs/` keep their meaning.
- No change to the other reasons for `needs-human`: the last round, a dispute, a conflict with the base, a timeout or a failed push.
- No change to `protected_paths` or to the gate.
- No new check of acceptance criteria. The gate, the reviews and CI stay the checks of a job.

## Decisions

### The paths that wait for a person

`factory/config.json` gains the key `human_paths`, with the same pattern syntax as `protected_paths`.

```json
"human_paths": [".github/*", "flake.nix", "nix/*", "deploy/*", "docs/operating/*", "AGENTS.md", "*/AGENTS.md", "CLAUDE.md", "*/CLAUDE.md", ".claude/*", ".agents/*", ".coderabbit.yaml", "openspec/config.yaml"]
```

The guides under `docs/operating/` stand for operation. A job that changes how an operator installs, configures or runs an instance changes a guide there. Job 057 did, when it told operators to change the policy of their proxy.

The instructions of agents wait too: `AGENTS.md` and `CLAUDE.md` in any folder, `.claude/`, `.agents/`, `.coderabbit.yaml` and `openspec/config.yaml`. Every later session of an agent and every later review follows them, so a fault there shows only after the merge. The gate refuses only a change to an existing file under `protected_paths`, and CI runs only `editorconfig` for a pull request that touches nothing else.

A function without I/O takes the changed paths of a branch and the patterns and returns the paths that match. It matches with `fnmatch`, as `factory/bin/gate` does for `protected_paths`, so `*` also matches `/`.

The changed paths are those of `git diff --name-only <merge base>...<verified head>`, where the verified head is the `COMMIT` of the final `review-remote.md`. That is the content the merge would add, without what a merge of the base brought into the branch.

### `job merge` decides

`job merge` runs for a job in `approve` or `merging`, as today. For a job in `approve` it first reads the changed paths.

- No path matches: it writes `decision.md` with `APPROVE` and one sentence that says no path of deploy, CI, operation or the instructions of agents changed. It then merges as today.
- A path matches: it sends the job to `needs-human`. `decision.md` starts with `ESCALATE` and lists each matching path under `## Why`, with the sentence that a person merges the pull request once the change to deploy, CI, operation or the instructions of agents is right. The pull request gets the decision as a comment and the issue gets the label, as for every escalation with a pull request.

A job in `merging` only merges. It passed the check before.

`advance` no longer needs a `decision.md` of an agent for the step from `approve`. It refuses `merging` when a path matches, so that a call by hand cannot pass the check. It always accepts `needs-human`, because `job feedback` sends a job in `approve` there before the builder gets the feedback. A move by hand with `job advance <id> needs-human` from `approve` writes its own `decision.md`, as one from `publish`, `remote` or `merging` does, because no agent writes one any more.

Alternative considered: remove the stage `approve`. It would change the state machine, the dashboard and the meaning of old jobs for no gain. The stage now means that the script decides.

Alternative considered: let the review bots or a label on the issue decide. A list of paths needs no model and gives the same result on every run.

### The orchestrator

The branch `remote PASS` of the skill `factory` runs `factory/bin/job merge <id>` in the background and reads its last line: `merged PR #<pr>` or `needs-human: …`. The step **approve** of the skill goes away, with the row of the approver in its table of roles. A job that a new session finds in `approve` or `merging` resumes with `job merge`. The skill says so where it describes resuming, and its other places that name the stage `approve` follow.

### What goes away with the role

`.claude/agents/approver.md` is deleted. Three things that the approver wrote are no longer written:

- The list of acceptance criteria with a verdict for each. `reviewer-openspec` checks the scenarios of the change in the last local round. A small fix without an OpenSpec change gets no such reviewer, so only the builder tests its criteria.
- The explanation of a failed or cancelled check that is not counted. The final `review-remote.md` lists those checks, and the `decision.md` of a job that waits for a person repeats that line.
- The section "For the human". The `decision.md` of the script names the paths. The pull request holds the summary of `build.md`.

### Documentation and dashboard

`AGENTS.md` describes the pipeline and who verifies a pull request of the factory. Both places name the approver and change. `factory/NOTICE.md` lists the roles and how the factory differs from its original. `factory/dashboard.html` labels the column of the stages `approve` and `merging` with `approver · merge`. It becomes `paths · merge`. Every other file that names the approver follows, found with a search for `approver`.

### Significance

The change touches tooling for development only. It needs no architecture decision record and no change to `docs/arc42/`.

## Risks / Trade-offs

- A pull request that changes access, a migration, a dependency or the mails of Adunata merges with no person looking. The gate, the code review, CI and the review bots are then the only checks.
- A change of deploy or operation outside the listed paths merges at once. The list is configuration, so a path is added in one line.
- `docs/operating/*` makes a pull request wait whenever it changes a guide for operators, also for a small correction. The pull requests of jobs 055 and 057 changed one, so 2 of the last 7 jobs would have waited.
- A pull request that fails an acceptance criterion and passes every review merges. No decision up to job 055 found such a case.
- The path check compares against the merge base. A job whose branch merged the base shows only its own changes.

## Migration Plan

None. A job in `approve` takes the new path with the next `job merge`. A `decision.md` of the approver in a finished job stays as it is.
