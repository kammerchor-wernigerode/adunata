# Proposal

## Why

A job never merges while a comment of its last local review has no reply. The builder then runs once more as a settle run and declines each comment with a reason or files an issue. That rule leaves out the review threads of the review bots.

A remote review passes when no check failed and no thread blocks. A thread with a label that does not block, such as `suggestion` or `question`, lets it pass. When the remote review of a round passes, no builder runs after it, so nobody reads those threads.

Job 063 shows the case. Its first remote review passed with five open threads of a review bot. Two have the label `suggestion`, one `suggestion (test)`, one `suggestion (performance)` and one `question`. The settle run answered the four comments of the local review. The pull request merged with the five threads open, each without a reply. No fix followed and no issue records them.

## What Changes

- A job never merges while a review thread that its last remote review lists has no reply, unless the thread is a praise. `factory/bin/job merge` refuses with `settle first` and names the threads next to the comments.
- The settle run of the builder answers those threads too. It declines each one with a reason or files an issue. It still changes no file of the branch.
- `factory/bin/job merge` posts each reply on its thread and resolves the thread before it compares the paths with `human_paths`. A person who gets the pull request finds every thread answered.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. The software factory is tooling for development and has no capability in `openspec/specs/`.

## Impact

- `factory/bin/job`: the command `job merge`, the check of `replies.json` and the functions that post replies and resolve threads.
- `.claude/agents/builder.md`: the section "Settle run".
- `.agents/skills/factory/SKILL.md`: the step **merge** and the prompt of the settle run.
- `AGENTS.md` and `factory/NOTICE.md`, where they say what gets a reply before the merge.
- A job in progress needs no migration. A job that waits in `approve` with an open thread is refused by the next `job merge` and settles then.
