---
name: delete-comment
description: Review the code comments of Adunata one by one. Delete each comment that repeats the code, is out of date or excuses a shortcut, file an issue for each shortcut and move architectural decisions into the architecture documentation or a decision record. Use it when the user types /delete-comment with or without paths, asks to clean up, audit or remove comments, when `python3 dev/comments.py` or the flake check `comments` fails, and whenever a change of yours added a comment to code.
---

# Delete comment

Code in Adunata holds no comments. A comment that repeats the code goes out of date when the code changes, and nothing checks it. A comment that excuses a shortcut lets the shortcut stay, because the next reader takes the excuse as settled. Names, types and tests say what code does. Decision records in `docs/decisions/`, the architecture documentation in `docs/arc42/` and the specs in `openspec/specs/` say why.

`dev/comments.py` enforces this for comments that remain. `dev/comments-baseline.json` holds the number of comment lines that each file may still have. The check fails when a file has more comment lines than that number, and when the baseline names a file that is gone. A file with fewer only gets a note, so that two pull requests that delete the same comment never break `main`. Lower the number with `--update` in the change that deletes a comment, so that no later change can add a comment in its place. The factory hands a change of the baseline to a person, because `factory/config.json` lists it under `human_paths`.

```sh
python3 dev/comments.py           # check every tracked file against the baseline
python3 dev/comments.py --list    # print each counted comment as file:line: text
python3 dev/comments.py --update  # write the current counts after a deletion
```

## What the check counts

It counts `//`, `///`, `//!`, `/* */` and `/** */` in Rust, TypeScript and JavaScript, `#` in Python, shell and Nix, and Python docstrings. It ignores these:

- Directives for tools, such as `// @vitest-environment`, `/// <reference>`, `oxlint-disable`, shebangs and `# noqa`.
- Generated code in `client/src/api/generated/` and `client/src/routeTree.gen.ts`.
- Rust `///` that is input to the program. On an item that derives `ToSchema` or `IntoParams`, on a `#[utoipa::path]` handler and on their fields and variants, `///` becomes a description in the OpenAPI document. On an item that derives `Parser`, `Subcommand`, `Args` or `ValueEnum` of clap, it becomes the text of `--help`.
- Python docstrings of a script that prints `__doc__` as its usage, such as `factory/bin/job` and `factory/bin/gate`. The check counts them, but the review keeps them.

The script reads code with a small scanner of its own, not with the parsers of the languages. It misses a comment inside `${}` of a template literal and counts `//` in the text of a JSX element. Write neither.

The check ignores the Rust `///` of the third item, but the review does not. A tautology there is still a tautology. Deleting it changes the OpenAPI document or `--help`, which step 5 handles.

## Steps

1. Run `python3 dev/comments.py --list` and keep only the paths the user named. Add the Rust `///` that the check ignores in the same files.
2. Read each comment next to its code and give it exactly one category. Judge every comment by reading it. A keyword search finds candidates, but it cannot tell a tautology from a comment that adds a fact, so a category from a script is a guess.
    - **Tautology.** It repeats what the name, the signature, the types or the code next to it already say. `/// The member with this id.` above `fn find(id: i64) -> Option<Member>` is one, and so is a struct doc that restates the name of the struct. A comment that adds a unit, an invariant, a lock order, a security reason, a reference such as an RFC or an edge case is no tautology. The maintainer wants every tautology gone, so decide a close case by asking what a reader loses without the comment.
    - **Stale.** It names code or behaviour that no longer exists or no longer matches. Check it against the code before you call it stale.
    - **Excuse.** It admits a shortcut, a workaround or a known limit. `ponytail:`, "for now", "only until" and "workaround" are typical words.
    - **Decision record.** It explains a decision without which the code would look wrong or arbitrary.
    - **Keep.** It fits none of these. A forced category deletes a fact or files a pointless issue, so leave such a comment for a later round.
3. Act on the category.
    - Tautology or stale: delete the comment lines. Change no code and rename nothing, so that the review of the deletion stays short.
    - Excuse: delete the comment and open a GitHub issue. Write it in plain English with short sentences, one fact each, and no filler. The issue names the file and the function, describes the shortcut and a proper fix and quotes the deleted comment. Give it no label `factory`, because that label starts a build. A person adds it once they want the fix.
    - Decision record: search `docs/decisions/`, `docs/arc42/` and `openspec/specs/` for the decision. Where one of them states it, delete the comment and name the file in the report. Otherwise find the home of the decision as [ADR 0029](../../../docs/decisions/0029-records-for-decisions-without-a-place-in-arc42.md) and the table "Where a decision is documented" of the skill `arc42` say. A decision about the architecture goes into the section of `docs/arc42/` that holds its subject, with its reason. Write a record from `docs/decisions/_decision_template.md` only when no section fits. Then delete the comment. A decision that is no decision about the architecture keeps its comment.
    - Keep: leave the comment.
4. Keep a comment whose deletion leaves an empty block that a linter rejects, such as an empty `catch`. Note it in the report.
5. If you deleted a Rust `///` that the check ignores, regenerate the OpenAPI document and the client as [API contract](../../../CONTRIBUTING.md#api-contract) describes.
6. Run the linters of the languages you touched, then `python3 dev/comments.py --update`. Commit the new baseline together with the deletions.
7. Report the count per category, the lines deleted, the issues opened and the decisions documented, each with its file.

## Many files

With more than about 200 comments, split the files into groups of about 150 comments and give each group to a subagent. Give every subagent the same categories and actions from this file and have it write a ledger with one row per comment: file, line, number of lines, category, action and a reason of its own. A ledger whose reasons repeat word for word shows a script at work, so read it before you accept it. Collect the issue drafts and record proposals from all groups and file them yourself, so that no subagent opens an issue twice.

## A new comment

A change that adds a comment fails the check. Remove the comment. Put the fact into a name, a type or a test, or put the decision into the architecture documentation, a record or a spec as step 3 describes. Raise a number in the baseline only when the user agrees in the conversation. A file that moves takes its number along, so run `python3 dev/comments.py --update` after a rename.
