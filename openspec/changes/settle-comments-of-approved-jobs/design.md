# Design

## Context

`cmd_merge` in `factory/bin/job` accepts a job in `approve` or `merging`. For a job in `approve` it calls `settled_before_merge`. That function refuses with `settle first` while `open_before_merge` returns the id of a comment of the round or of a thread of its `review-remote.md` that has no reply in `replies.json`. A `praise` needs none. After `SETTLE_RUNS` refusals the job goes to `needs-human`. Once all are answered, `cmd_merge` posts the replies with `post_builder_replies` and resolves the threads with `resolve_remote_threads`. It then checks `human_paths`, probes for a conflict with the base and merges the commit that `review-remote.md` of the round names as verified.

A round that stops before the push has no `review-remote.md`. `advance` to `needs-human` pushes the commits that GitHub lacks.

A job reaches `merged` on three ways. `cmd_merge` merges it. `cmd_queue` and `await_remote` find that the pull request is merged on GitHub and call `advance` with `merged`. `advance` removes the worktree of a job that reaches a terminal stage, so no agent can work on a merged job.

The ruleset of `main` requires the check `Verdict`. `factory/config.json` names the checks that the factory waits for in `ci.wait_for`.

The skill says that merges happen only through `factory/bin/job merge`. It names no step for a person who approves a job in the chat.

Evidence from the run that merged #300 to #343:

|Job of|Stage before the merge|Merged with|Left open|
|-|-|-|-|
|#300|`needs-human` after a dispute in round 5|`gh pr merge` by the orchestrator|6 comments of round 5 without a reply, 3 of them blocking, and 8 unresolved threads of the remote review of round 2|
|#329|`needs-human` at the round limit|`gh pr merge` by the orchestrator|1 thread of round 5 without a reply in `replies.json`|

## Goals / Non-Goals

**Goals:**

- A job that a person approves in the chat merges through the script and is settled before the merge.
- A merge on GitHub never leaves an open comment or thread unnamed.
- A settle run adds at most one issue.

**Non-Goals:**

- A settle run after a merge on GitHub. The worktree is gone by then and the case is rare. The script names the open comments instead.
- Jobs that are merged today.
- Comments of earlier rounds. The check covers the comments of the last round, as it does today.
- The issues that the builder files in a fix round.
- A fix of a blocking comment in the settle run. The settle run changes no file.

## Decisions

### `job merge` for a job in `needs-human`

`job merge` accepts a job in `needs-human` that has a pull request, and only with the flag `--approved`. The orchestrator passes the flag only when a person said to merge that job. After the merge the script records in a comment on the pull request that a person approved it and that the check of `human_paths` did not run. A job in `needs-human` without a pull request is refused.

The commit to merge is the head of the pull request on GitHub. The script refuses when the worktree is not at that head, because then a commit is not pushed or the branch moved.

The steps then follow those of a job in `approve`, with three differences:

- The settle check also covers the threads of the newest `review-remote.md` of the job, whatever round it belongs to. The script posts the replies on those threads and resolves them. A thread that the pull request holds resolved needs no reply. When those threads lie in an earlier round, the refusal `settle first` names the file, so that the orchestrator passes it to the settle run.
- The check of `human_paths` does not run, because the person approved the change.
- The script reads the checks of the pull request before the settle check, so that a pending check costs no settle run. A check of `ci.wait_for` passes when GitHub reports it as passed or skipped. While one is pending, failed, cancelled or not reported, the script refuses and names the check with its state.

A refusal leaves the job in `needs-human` and changes nothing but the count of refusals of the settle check. It writes no `decision.md`. A move to `needs-human` resets the count, so the approval of a person starts with `SETTLE_RUNS` settle runs, even when the job escalated because its settle runs were used up. After `SETTLE_RUNS` refusals of the settle check the script refuses for good and names the open ids, so that the person decides.

A conflict with the base and a refusal by GitHub leave the job in `needs-human` too. The script prints the cause.

Alternative: let the person merge on GitHub only. Rejected, because a person who answers in the chat expects the orchestrator to act. The orchestrator then merges without the script.

Alternative: settle after the merge. Rejected, because the worktree of a merged job is gone and a reply after the merge needs a second state of a job that is not finished.

### The settle run of an approved job

`open_before_merge` leaves out only a `praise`, an answered comment and a settled comment raised again. For a job in `needs-human` it therefore returns comments that block too.

The orchestrator starts the settle run with the prompt it has today. The section "Settle run" of `.claude/agents/builder.md` says that the job passed every check and review. It gets these additions:

- The newest `review-remote.md` of the job lists the threads. After the approval of a person it can belong to an earlier round than the one the prompt names.
- A settle run may follow the approval of a person. Comments that block can then be among those to answer.
- A comment that blocks and holds goes into the issue of the job. One that does not hold gets a reply with the reason.

### One issue per settle run

The builder of a settle run files at most one issue. It collects every comment and thread that is worth keeping, grouped by kind, with the file of each. Each reply that refers to it names that one issue. A settle run that keeps nothing files none.

The script does not count issues. The rule lives in `builder.md`.

Alternative: no issue at all. Rejected, because a blocking comment that a person merged over would then end as a reply on a closed pull request.

### A merge on GitHub

When `advance` moves a job to `merged` from a stage other than `merging` and `open_before_merge` returns an id, it posts one comment on the pull request. The comment lists each open comment with its id, label, subject, file and line. It lists each open thread with its link. A thread that the pull request holds resolved counts as answered, because the push of a later round resolved it. `job summary` names such a job. It finds the open ids again from the files of the job and keeps no state for it, so it also names jobs that were merged on GitHub before this change.

The step to `merged` never fails because of this. An invalid `replies.json` answers nothing, so every comment and thread is named. A missing file of the round and a refusal by GitHub are printed and skipped, because `job queue` runs the step for every job in one loop.

### Documentation

- `.agents/skills/factory/SKILL.md`: the pipeline overview, the step **merge**, the sentence on a merge by hand, what to do when a person approves a job in the chat and that the orchestrator waits and runs `job merge` again while a check is pending.
- `AGENTS.md`, section "Pull requests": that a job a person approves is settled before the merge.
- `factory/NOTICE.md`: the sentence on the settle run.
- `factory/dashboard.html` stays as it is.
- No section of arc42 changes, because the factory is tooling for development.

### Significance

No decision of this change is architecturally significant. No operator and no running instance of Adunata notices how the factory answers its review comments. The change drafts no decision record.

## Risks / Trade-offs

- `job merge` for `needs-human` merges a change of `human_paths` without a second look. → The orchestrator runs it only on the word of a person. The skill says so.
- A blocking comment ends in an issue without a label that nobody builds. → The person approved the merge with that comment open. The issue keeps it visible.
- One issue for many comments is harder to close in parts. → It replaces up to 14 issues per job, which nobody triaged.
- A merge on GitHub still gets no reply per comment. → The comment on the pull request names every open one, so none is lost unread.

## Migration Plan

None.
