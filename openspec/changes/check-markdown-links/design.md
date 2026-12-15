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

The script reads inline links, images and reference definitions. A reference definition ends after its target and an optional title, so prose such as `[Note]: remember it` is none. A footnote such as `[^1]: Text` is none either. It skips fenced code, code spans and HTML comments, because examples of broken links live there. A fence may be indented, as in a list item, and may sit in a block quote. A fence in a block quote closes only at the same depth of quote and ends with its quote. A quoted fence line inside a plain fence closes nothing. A backtick fence has no backtick in the rest of its line, so a line that starts with a code span opens no fence. A fence closes only on a line with nothing but the fence characters. The script removes comments only after fences and code spans, so `<!--` inside code opens no comment. A fence marker inside a comment opens no fence. Comments follow the two rules of CommonMark. A comment that starts its line, indented by at most three spaces, is an HTML block. It ends on the first line that holds `-->`, which may be its own first line, with its block quote or at the end of the file. A line of the block keeps only its explicit anchors. A comment inside a line of text hides text only when a later `-->` follows in the same paragraph. A blank line ends the paragraph, and so does each line that interrupts a paragraph in CommonMark: a fence, a heading, a thematic break, an item of a list, a deeper block quote or the start of an HTML comment block. A comment in a heading holds one line. Otherwise `<!--` is plain text. A target may hold one level of balanced parentheses, as in `notes_(1).md`. It skips a target with a scheme such as `https:` and a target that starts with `//`. A target that starts with `/` resolves from the root of the repository, as GitHub resolves it. A target outside the repository is broken.

### Anchors follow GitHub

A fragment that points into a Markdown file must match a heading of that file or an explicit anchor such as `<a id="name"></a>`. ATX and setext headings count. Front matter holds no heading. The script derives the anchor of a heading from its text. It reduces links to their text, removes tags and decodes entities such as `&amp;`. It removes emphasis with underscores. Of a code span it keeps only the characters that an anchor can hold. It lowercases the text and drops every character other than letters, digits, `_`, `-` and spaces. It keeps a space that a removed tag leaves at the end, as GitHub does for `/factory run <n>`. Each space becomes `-`. The text of a code span counts. A fragment matches without regard to case, as GitHub finds it. Duplicate anchors get `-1`, `-2` and so on. A suffix skips an anchor that an earlier heading already has, so `A`, `A` and `A-1` get `a`, `a-1` and `a-1-1`. The script does not check a fragment that points into another kind of file, such as `#L10` of a source file.

### Which files the script reads

Without arguments the script checks the files that `git ls-files` lists. A folder outside Git, such as `node_modules/`, `.worktrees/` or `factory/jobs/`, never counts. The Nix sandbox has no `.git`, so the flake check passes the files that `find` lists in the source of the flake, which holds only tracked files.

A target must exist on disk. Inside a Git repository Git must also track it. A link to an ignored file such as `CLAUDE.local.md` then fails locally as it fails in Nix. A file to check that Git tracks but that is gone from disk, as after an archive that is not staged yet, gets a line `file: file not found`. Inside a Git repository the root is the top folder of the repository, so the script runs from any folder of the checkout. Outside a Git repository, as in the Nix sandbox, the root is the current folder. A run without arguments outside Git then reports that it needs file names. A file that cannot be read gets a line `file: cannot read`. The script then goes on with the other files.

### The archive step

The OpenSpec skills stay as `openspec update` generates them. `AGENTS.md` makes the check part of every archive. The pull request of an archive runs `factory/checks.sh` before its push like any other pull request. The description of the skill `markdown-links` names the archive, so an agent loads the skill after the move.

### Significance

No decision of this change is architecturally significant. No operator and no running instance of Adunata notices it. It concerns tooling for development, so it drafts no decision record.

### Architecture documentation

In section 8 of `docs/arc42/` only the target of one link changes, from a main spec that does not exist yet to the delta spec of `join-gathering-with-invited-members`. No concept changes. `CONTRIBUTING.md` lists the check. `docs/maintenance/ci.md` says where it runs.

## Risks / Trade-offs

- The script reads a subset of CommonMark. A remark on a form outside this subset gets a reply, not a change, unless the repository uses that form. These forms fail a good link:
  - an indented code block, because a list item indents its text the same way
  - a code span that spans several lines
  - a parenthesis escaped with `\` in a link target
- These forms pass a broken link:
  - a link in HTML, such as `<a href>` or `<img src>`
  - a reference such as `[text][label]` without a definition of `label`
  - a heading in a block quote or a list item, or a setext heading of several lines
  - nested parentheses in a link target
  - emphasis with underscores that spans several words with underscores inside
- A pull request that changes only documentation or OpenSpec artifacts gets no link check in CI. The gate and `factory/checks.sh` before each push cover it.
- A link to a main spec that only an unarchived change creates must point to the delta spec until the archive. After the archive the script reports the link. Whoever archives points it to the main spec.
