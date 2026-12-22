---
name: markdown-links
description: Check and repair the links between Markdown files of Adunata with dev/markdown_links.py. Use after moving, renaming or deleting a Markdown file or a heading, after archiving an OpenSpec change, before committing documentation, specs or OpenSpec changes and whenever factory/checks.sh or the flake check markdownLinks reports a broken link.
---

# Markdown links

`dev/markdown_links.py` checks every link from one Markdown file of the repository to another file or heading. It runs in any folder of the checkout with Python 3 and no packages. The development shell of the flake provides Python 3.

```sh
python3 dev/markdown_links.py            # every tracked Markdown file below the current folder
python3 dev/markdown_links.py a.md b.md  # only these files
```

The script prints nothing and exits 0 when every link resolves. For each broken link it writes one line to stderr and exits 1:

```text
docs/arc42/README.md:12: 05-building-blocks.md#server: heading not found
```

A file to check that Git tracks but that is missing on disk gets a line of its own, such as `docs/old.md: file not found`. Stage the move or deletion with `git add` and run the script again.

## What it checks

|Link|Check|
|-|-|
|`[text](other.md)`, `![alt](image.svg)`, `[label]: other.md`|The file exists inside the repository. Inside a Git repository Git must track it|
|`[text](other.md#heading)`, `[text](#heading)`|The Markdown file has a heading with that anchor|
|`[text](/docs/file.md)`|Resolved from the root of the repository|

Anchors follow GitHub. The script lowercases the heading and drops every character other than a letter, a digit, `_`, `-` or a space. Each space becomes `-`. The second heading with the same anchor gets `-1`, the third `-2`. A fragment matches without regard to case. Setext headings and explicit anchors such as `<a id="name"></a>` count too.

It skips links with a scheme such as `https:` or `mailto:`, so it never reaches the network. It also skips fenced code, code spans and HTML comments, so an example of a broken link belongs in a fenced block. It reads a subset of CommonMark, and [Limits](#limits) lists the forms it misreads.

## Limits

These forms fail a good link:

- a link in an indented code block, because a list item indents its text the same way
- Markdown link syntax in an HTML block other than a comment, such as `<div>`, which GitHub shows as text
- a code span that spans several lines
- a parenthesis escaped with `\` in a link target

These forms pass a broken link:

- a link in HTML, such as `<a href>` or `<img src>`
- a reference such as `[text][label]` without a definition of `label`
- a heading in a block quote or a list item, or a setext heading of several lines
- nested parentheses in a link target
- emphasis with underscores that spans several words with underscores inside

A comment of several lines in a list item, after a list marker that cannot interrupt a paragraph or after a lazy line of a block quote can end at the wrong line. It then hides a link or shows one. No Markdown file of the repository has such a comment.

Move an example of a broken link into a fenced block. For another false report, change the form of the link.

## Repairing a broken link

1. Run the script and read each reported line.
2. For `file not found`, find where the file lives now, for example with `git log --follow --name-status -- <old path>` or `git ls-files | grep <name>`. Point the link there with a path relative to the file that contains it. If the file exists but Git does not track it yet, add it with `git add` or remove the link.
3. For `heading not found`, open the target and take the anchor of the heading as GitHub derives it. Change the link, not the heading, unless the heading is wrong.
4. For `points outside the repository`, the path has one `../` too many.
5. Run the script again until it prints nothing.

A repair changes only the target of a link. It keeps the text of the link and of the sentence around it.

## Archiving an OpenSpec change

Archiving moves `openspec/changes/<name>/` one level deeper to `openspec/changes/archive/<date>-<name>/`. A relative link from the change to a file outside the change then needs one more `../`. A link between two files of the change stays as it is, and so do links to a heading and links from the root. Every link elsewhere to the change needs the new path. After the sync, a link to `openspec/changes/<name>/specs/<capability>/spec.md` points to `openspec/specs/<capability>/spec.md` instead. Without arguments the script reads the files that Git tracks, so stage the move and the synced main specs with `git add --all openspec` first. Then run the script and repair every link before the commit.

## Where it runs

`factory/checks.sh` runs the script, so the gate of the software factory fails on a broken link. With Nix the check is `markdownLinks` of the flake target `lint`. The gate also runs the tests of the script in `dev/test_markdown_links.py`, as the check `scriptTests` of the same target. [Tests and lints](../../../CONTRIBUTING.md#tests-and-lints) names the command for them.
