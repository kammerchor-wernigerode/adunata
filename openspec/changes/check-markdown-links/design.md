# Design

## Context

The repository tracks about 500 Markdown files. Most of them sit in `openspec/changes/archive/`. Links between them are relative, as `AGENTS.md` asks. The flake check `lint` and `factory/checks.sh` hold every check that the gate of the software factory runs.

## Goals / Non-Goals

**Goals:**

- Find every link from a tracked Markdown file to a missing file or heading of the repository.
- Fail the gate of the software factory on such a link.
- Make the repair part of every archive of an OpenSpec change.

**Non-Goals:**

- Checking external links. They need the network, which the Nix sandbox does not have.
- Running the check in CI for pull requests that change only documentation or OpenSpec artifacts.

## Decisions

### One Python script with only the standard library

The factory already runs Python 3 in `factory/bin/`. A script with only the standard library needs no package and runs on every POSIX system with Python 3.9 or later. A Markdown parser from a package would add a dependency for what a few regular expressions cover. The script lives in `dev/`, next to the other tooling for development, so that `factory/checks.sh`, the flake and the skill call the same file.

### What counts as a link

The script reads inline links, images and reference definitions. A footnote such as `[^1]: Text` is no reference definition. It skips fenced code, code spans and HTML comments, because examples of broken links live there. A fence may be indented, as in a list item. It closes only on a line with nothing but the fence characters. The script removes comments only after fences and code spans, so `<!--` inside code opens no comment. A target may hold one level of balanced parentheses, as in `notes_(1).md`. It skips a target with a scheme such as `https:` and a target that starts with `//`. A target that starts with `/` resolves from the root of the repository, as GitHub resolves it. A target outside the repository is broken.

### Anchors follow GitHub

A fragment that points into a Markdown file must match a heading of that file. The script derives the anchor of a heading from its text. It reduces links to their text, removes tags and decodes entities such as `&amp;`. It removes emphasis with underscores. Of a code span it keeps only the characters that an anchor can hold. It lowercases the text and drops every character other than letters, digits, `_`, `-` and spaces. Each space becomes `-`. The text of a code span counts. A fragment matches without regard to case, as GitHub finds it. Duplicate anchors get `-1`, `-2` and so on. The script does not check a fragment that points into another kind of file, such as `#L10` of a source file.

### Which files the script reads

Without arguments the script checks the files that `git ls-files` lists. A folder outside Git, such as `node_modules/`, `.worktrees/` or `factory/jobs/`, never counts. The Nix sandbox has no `.git`, so the flake check passes the files that `find` lists in the source of the flake, which holds only tracked files.

A target must exist on disk. Inside a Git repository Git must also track it. A link to an ignored file such as `CLAUDE.local.md` then fails locally as it fails in Nix. A file to check that Git tracks but that is gone from disk, as after an archive that is not staged yet, gets a line `file: file not found`. Inside a Git repository the root is the top folder of the repository, so the script runs from any folder of the checkout. Outside a Git repository, as in the Nix sandbox, the root is the current folder.

### The archive step

The OpenSpec skills stay as `openspec update` generates them. `AGENTS.md` makes the check part of every archive. The pull request of an archive runs `factory/checks.sh` before its push like any other pull request. The description of the skill `markdown-links` names the archive, so an agent loads the skill after the move.

### Significance

No decision of this change is architecturally significant. No operator and no running instance of Adunata notices it. It concerns tooling for development, so it drafts no decision record.

### Architecture documentation

No section in `docs/arc42/` changes. `CONTRIBUTING.md` lists the check. `AGENTS.md` and `docs/maintenance/ci.md` say where it runs.

## Risks / Trade-offs

- The regular expressions miss rare Markdown forms, such as a setext heading, nested parentheses in a link target or emphasis that spans several words with underscores inside. Such a form can pass a broken link or fail a good one. None of the files uses them today.
- A pull request that changes only documentation or OpenSpec artifacts gets no link check in CI. The gate and `factory/checks.sh` before each push cover it.
- A link to a main spec that only an unarchived change creates must point to the delta spec until the archive. After the archive the script reports the link. Whoever archives points it to the main spec.
