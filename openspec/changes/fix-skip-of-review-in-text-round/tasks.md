# Tasks

## 1. `factory/bin/job`

- [x] 1.1 Mark the list of an empty range as the section "Every review without a call marks its list" of design.md describes. Assert in `self_check` that both branches without a call write the key and that a call writes none.
- [x] 1.2 Let the skip in `cmd_review` count a thread or remark of a remote review only as the section "A thread counts for the skip until a review judged it" describes. Assert in `self_check` that a blocking thread on an unchanged file forces the review in the round after its remote review and no longer after a round whose code review made a call.
- [x] 1.3 Let the skip ask for a change to the file of every blocking item that counts, as the section "The skip asks for a change to the file of every blocking item" describes. Assert in `self_check` that a text round that leaves the text file of a blocking comment unchanged gets a review and that one that changes it gets none.
- [x] 1.4 Let `earlier_comments` return the items that pass a review without a call, as the section "Earlier comments pass a review without a call" describes. Assert in `self_check` this sequence. A remote review leaves a thread that does not block. The review of the next round leaves a blocking `todo`, a comment that the builder answers and a comment that it does not answer. A text round changes the file of the `todo` and skips its review. A second text round changes a text file. Its `earlier-comments.json` holds both comments that do not block and not the `todo`. It holds the thread once. Its review is skipped too.
- [x] 1.5 Let `open_before_merge` and `settled_before_merge` reach back as the section "The check before the merge reaches back past a review without a call" describes. Assert in `self_check` for the sequence of task 1.4 that `job merge` refuses with the id of the comment without a reply and the new end of the refusal, that `replies.json` accepts a reply to that id and that the job then passes the check. Assert that a praise without a reply is not named and that a round whose review made a call names no earlier comment.
- [x] 1.6 Update the docstrings of `cmd_review`, `earlier_comments` and `open_before_merge`.

## 2. Builder and orchestrator

- [x] 2.1 Update `.claude/agents/builder.md` as the section "The builder replies to a comment that it fixed" describes. Reword the two places of its section "Text round" that the design quotes. Search the file for other places that let an issue or a fix stand in for a reply.
- [x] 2.2 Update `.agents/skills/factory/SKILL.md`. That covers the prompt of a text round, the step `code`, the paragraph about the settle check with the new end of the refusal and the sentence that the orchestrator adds to the prompt of the settle run. Search `AGENTS.md` and `factory/NOTICE.md` for other places that describe when the code review is skipped or which comments need a reply before the merge.

## 3. Integration

- [x] 3.1 Run `factory/bin/job self-check` and `factory/checks.sh`.
- [x] 3.2 When the main checkout holds `factory/jobs/` with the folders 075 to 084, check the rules that read only round files against them. Copy the folders to a folder under `/tmp` and set `FACTORY_JOBS` to it. Never write to `factory/jobs/` of the main checkout, start no review and call no command that writes to GitHub. The numbers are the first three digits of the job folders. The blocking items that count for the skip must be `r4-code-2` alone in round 5 of 075, `r4-code-5` alone in round 5 of 077 and `r4-code-4` alone in round 5 of 084. The blocking thread of round 4 of 075 must count. `earlier_comments` for round 3 of 081 must return the seven comments of round 1 that do not block. The check before the merge must name `r3-code-2` and `r3-code-5` for 081 and no earlier comment for 078 and 080. Leave out the condition about changed files, because the commits that `review_since` named are gone. Name the result in the pull request without local paths and without job numbers.
