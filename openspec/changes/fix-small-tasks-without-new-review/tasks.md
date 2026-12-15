# Tasks

## 1. Text round in `factory/bin/job`

- [x] 1.1 Let `is_text_round` accept a blocking comment, thread or remark that is a small task, as the sections "A small task" and "When a round is a text round" in design.md define it. Let `text_round_follows` pass the labels. Extend `check_text_rounds` in `self_check` with these cases. A `todo` on `server/src/main.rs` gives a text round. An `issue (blocking)` on it gives none. A thread without a valid label on a code file gives none. The cases that hold today still hold.
- [x] 1.2 Let `job review` skip the call as the section "When `job review` skips the call" describes. Extend `check_review_of_text_round` with these cases. A text round that changes 20 lines of a code file gets no call. One that changes 21 lines gets one. A normal round with a change of one line gets one.
- [x] 1.3 Let `next_round` raise `round_limit` for a text round, as the section "The round limit" describes. Assert in `self_check` that a text round after a normal round raises the limit by one and that a normal round and a second text round in a row leave it.

## 2. Builder, orchestrator and documentation

- [x] 2.1 Update the section "Text round" of `.claude/agents/builder.md` as the section "What the builder may change" describes.
- [x] 2.2 Update `.agents/skills/factory/SKILL.md`, `factory/NOTICE.md` and the title of the chip in `factory/dashboard.html` as the section "Dashboard and documentation" describes. Search each file for other places that describe a text round or the round limit.

## 3. Integration

- [x] 3.1 Run `factory/bin/job self-check` and `factory/checks.sh`.
- [x] 3.2 Copy the folders of the jobs of the pull requests #313, #300, #302, #317 and #329 from `factory/jobs/` of the main checkout to a folder under `/tmp` and set `FACTORY_JOBS` to it. Never write to `factory/jobs/` of the main checkout. Check that `text_round_follows` is true for round 2 of #313, round 4 of #300, rounds 1 and 2 of #317 and round 3 of #329. Check that it is false for round 1 of #313 and round 1 of #302. Name the result in the pull request.
