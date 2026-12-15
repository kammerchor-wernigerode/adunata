# Design

## Context

A review writes its comments to `round-<N>/comments-<r>.json`. `job sync` renders them as `round-<N>/review-<r>.md` with ids such as `r2-code-1`. A comment blocks with the decoration `blocking` or with the label `todo`, `chore` or `typo` without `non-blocking`. When no comment of a round blocks, `job publish` pushes the branch and waits for CI and the review bots.

The builder writes its replies to `replies.json` in the job folder. `check_replies` runs at the step from `build` to `gate` and refuses a reply to an id that `earlier_comments(job)` does not list. That function lists the comments of the newest earlier round with reviews and the threads of the newest remote review that objected. In the round after a remote review, the ids of the local review before it are therefore already valid keys.

Point 5 of `.claude/agents/builder.md` starts with "When reviews asked for changes". The prompt of the orchestrator after `remote CHANGES` names only `review-remote.md`. So the builder of such a round has no reason to open `review-code.md` of the round before.

After a remote review that passes, the job is in `approve` and the orchestrator runs `job merge`. No builder runs after that point.

A comment that raises again an earlier comment that did not block and that the builder answered carries the reply of that earlier comment in `round-<N>/earlier-comments.json`. Such a comment is settled.

## Goals / Non-Goals

Goals:

- Every comment of a local review is read by a builder before the job merges.
- The run that settles the last comments ends the job. It starts no further round.

Non-Goals:

- No fix of code or text in the settle run. A change to the branch after the last review needs gate, review and push again. That review writes new comments, so the job would end only at its round limit. A maintainer decided that a text comment gets an issue there too.
- No new stage. The job stays in `approve` while the builder settles.
- No change for a pull request that a person merges by hand, for example from `needs-human`. The factory cannot hold that merge.
- No change for a review thread of a bot that does not block in a remote review that passes. The three final remote reviews of jobs 056 to 058 list no thread. The thread stays open on the pull request.
- No settling of the notes of `review-openspec.md`. They have no ids, and a SUGGESTION there never blocks.
- No duty to reply to a comment that the builder fixed in a round. The next review drops a comment that the fix settles.

## Decisions

### The builder reads a review that passed

Point 5 of `builder.md` applies to every `review-*.md` in the round folder the prompt names, whether its review asked for changes or passed. The rule itself stays. The builder fixes each comment that blocks and decides about every other comment as the author of the change. To decide means to fix it, to decline it with a reason in `replies.json` or to file an issue without a label.

The prompts in `SKILL.md` for `remote CHANGES`, for feedback after a remote review and for every other feedback name the local reviews of the round before with the words `decide about every comment of its review-*.md files`. The text round keeps its rule that a comment about code gets a reply or an issue and never a change to the code.

`factory/bin/job` needs no change for this part, because `check_replies` already accepts those ids.

### An open comment

A comment is open when all of this holds:

- It stands in a `comments-<r>.json` of the current round.
- Its label is not `praise`. A compliment asks for no decision.
- `replies.json` holds no reply under its id.
- It raises no settled comment again. `round-<N>/earlier-comments.json` gives no reply for the id in its `reraises`.

A function without I/O takes the comments of the round, the earlier items and the replies and returns the ids of the open comments. A remote review that passed means that no comment of the round blocked, so the function need not look at decorations.

### `job merge` refuses a job with open comments

For a job in `approve`, `cmd_merge` checks for open comments before it compares the paths with `human_paths`. A person who gets the pull request then finds every issue filed.

When a comment is open, `job merge` changes nothing but its count of refusals and exits with a refusal that the orchestrator can match:

```text
<job-id>: settle first, <n> comments have no reply: r4-code-1, r4-code-3, r4-ui-2
```

When `replies.json` exists, `job merge` checks it before the merge. In `approve` a key is valid when it is the id of a comment of the current round or an id that `earlier_comments(job)` lists. A key with an empty reply is refused, as today. The `HEAD` of the worktree must be the commit that the remote review verified, because the settle run makes no commit. An uncommitted change needs no check, because `gh pr merge --match-head-commit` merges the verified head and the gate may leave a rewritten tracked file such as `client/src/routeTree.gen.ts` without Nix. When `replies.json` or `HEAD` fails these checks, `job merge` sends the job to `needs-human` with the reason. A plain refusal would leave the job in `approve` with no move for the orchestrator.

`job merge` counts its refusals with `settle first` in `settle_refusals` of `job.json`, and a new round resets the count. Once the count reaches two, `job merge` sends the job to `needs-human` itself, with the reason that comments stay without a reply and their ids. The count lives in the job, so it survives a new session of the orchestrator. `job advance <id> needs-human` from `approve` writes only that the job was sent by hand, so the orchestrator could not give the reason.

The check at the step from `build` to `gate` stays as it is. In a round after a settle run, `replies.json` may still hold the ids of that run. The builder rewrites the file in every round, as `builder.md` says, so those ids leave with the first rewrite. The settle run can only come before a round when a person sends a job in `needs-human` back with feedback.

### The settle run

The orchestrator matches `settle first` and starts a new `builder` with the header of the job and this prompt:

```text
Settle round <N>. Read round-<N>/review-*.md and the code each comment points at, nothing else. Reply to each comment that the refusal names: <ids>. Change no file of the branch and make no commit.
```

`builder.md` gains a section "Settle run" next to "Text round":

- The job passed every check and review. What is left are comments that do not block and that no builder has read.
- This section replaces every other section of `builder.md` except "Where you work". The sections on replies, the build, the tests, the commit and `build.md` would otherwise ask for a commit, a run of `factory/checks.sh` and a rewritten `replies.json`. Read only the reviews of the round and the code each comment points at.
- Decline a comment with a reason or file an issue for debt worth keeping with `gh issue create` and no label. A reply that files an issue names it.
- Add the replies to `replies.json` under the ids of the comments. The file is one JSON object of ids and texts. Create it when it is missing. Keep every reply that the file already holds.
- Change no file of the branch, make no commit, run no check and leave `build.md` as it is.
- A comment that would be worth a fix gets an issue that says so.

The builder starts with the model and effort that `job.json` gives it, as in every round. The prompt limits what it reads, so the run stays small.

After the builder ends, the orchestrator runs `job merge` again. When `job merge` still refuses with `settle first`, the orchestrator starts the builder once more with the new refusal. After the second settle run `job merge` sends the job to `needs-human` itself, as the section above describes.

The cost of the run counts for the job, because `cost_usd` finds the transcript by the job folder in the first prompt.

### Documentation

`AGENTS.md` says in "Pull requests" that the factory merges at once after CI and the review bots raised nothing that blocks. It gains one sentence, which says that a comment of the last review that does not block gets a reply or an issue first. `factory/NOTICE.md` gets the same fact where it describes Conventional Comments in the factory. The step **merge** of `SKILL.md` describes the refusal and the settle run.

The dashboard needs no change. The job shows `approve` during the settle run. The builder's cost appears with the job.

### Significance

The change touches tooling for development only. It needs no architecture decision record and no change to `docs/arc42/`.

## Risks / Trade-offs

- A settle run costs one more builder per job with open comments. → It reads only the comments and the code they point at. The alternative is the loss of the comments.
- The builder may decline every comment to end fast. → The author rule of Conventional Comments already trusts the builder with that choice in every round. Each reply stays in `replies.json` for a person to read.
- Many small issues. → The builder files an issue only for debt worth keeping. The issue has no label, so the factory never builds it by itself.
- `job merge` counts every refusal, also one that a resumed session gets before the settle run started. → The job then goes to a person one settle run early. That failure is safe. A count of settle runs instead would need a record that the run started.
- A comment of the round before a remote CHANGES needs no reply at merge, because a builder may have fixed it. → The review of the next round raises again what the fix leaves open, and `job merge` checks that comment.
- A comment that a fix would settle in minutes becomes an issue. → Accepted, because a fix would start a new round. Such a comment mostly meets a builder earlier, in the round after the first remote review.
