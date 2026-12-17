# Tasks

## 1. Factory

- [x] 1.1 Replace `review.level` in `factory/config.json` by `review.levels` and add `review_level` to `factory/bin/job`, as the section "The level follows the number of earlier reviews with a call" of design.md describes. Assert in `self_check` the levels for zero, one, two and five earlier calls and for a list with one entry.
- [x] 1.2 Let `cmd_review` count the earlier reviews with a call and pass the level to the prompt. Assert in `self_check` that a round after one review with a call and one review without a call gets `high`, that a review of the whole branch after two calls gets `xhigh` and that a round with `job["feedback"]` set gets `xhigh`.
- [x] 1.3 Write the key `level` as the section "A review records its level" describes. Assert in `self_check` that a review with a call writes it and that both reviews without a call write none.
- [x] 1.4 Update the docstring of `cmd_review`. Search `factory/` for every other use of `review.level` or of the word `xhigh` and bring it in line.

## 2. Workflow

- [x] 2.1 Change the step `Pull request context` of `.github/workflows/review.yaml` and the prompt of the step `Claude` as the section "The workflow counts its earlier reviews" describes. Keep the rule for a pull request of the factory and the output `reviewed`. Add the notice and the fallback of the prompt.
- [x] 2.2 Run the changed loop by hand against the runs of #437 with read-only calls of `gh api`. Its pushes had four reviews, so the loop must report the newest reviewed commit and the level `medium`. Run it against a pull request with one review and check for `high`. Name the result in the pull request without local paths.
- [x] 2.3 Split the workflow into the jobs `Review scope` and `Review` as the section "The check `Review` says whether a review ran" describes. Check the result with `actionlint`.

## 3. Texts

- [x] 3.1 Update `docs/maintenance/ci.md`, `.agents/skills/factory/SKILL.md` and `factory/NOTICE.md` as the section "The texts follow" describes. Search `AGENTS.md`, `CONTRIBUTING.md` and `docs/` for another text that names the level of a review.

## 4. Integration

- [x] 4.1 Review the whole branch with the review command of the agent, because the check `Review` cannot run on this pull request. Run `factory/bin/job self-check`, `python3 dev/comments.py`, `python3 dev/markdown_links.py` and `factory/checks.sh`.
