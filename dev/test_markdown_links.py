import os
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

SCRIPT = Path(__file__).with_name("markdown_links.py")


def isolated(root):
    """An environment in which Git sees no repository above `root`."""
    env = {name: value for name, value in os.environ.items() if name not in ("GIT_DIR", "GIT_WORK_TREE", "GIT_INDEX_FILE")}
    env["GIT_CEILING_DIRECTORIES"] = os.pathsep.join({str(Path(root).parent), str(Path(root).resolve().parent)})
    return env


def run(command, root, cwd=None):
    return subprocess.run(command, cwd=cwd or root, env=isolated(root), capture_output=True, text=True)


def script(root, *args, cwd=None):
    return run([sys.executable, str(SCRIPT), *args], root, cwd)


def git(root, *args):
    run(["git", *args], root).check_returncode()

TARGET = """\ufeff# Workflow `review`

## Same
## Same
## D2: `Option<StyleNonce>`
## A &amp; B
## The _main_ thing
## a < b > c
## /factory run <n>

Sub
---

<a id="Explicit"></a>

## Twice
## Twice
## Twice-1
"""

SOURCE = """[ok](target.md#workflow-review) [ok](target.md#same-1) [ok](/docs/target.md) [ok](#local)
[ok](paren_(1).md) [ok](target.md#Workflow-Review)
[web](https://example.com) [mail](mailto:a@example.com) `[code](missing.md)`

## Local

```sh
[fenced](missing.md)
```

[missing file](missing.md)
[missing heading](target.md#nowhere)
[outside](../../outside.md)
[ref]: gone.md
[^1]: A footnote, not a link.
[ok](target.md#d2-optionstylenonce) [ok](target.md#a--b) [ok](target.md#the-main-thing)
- Item

    ```md
    [fenced in list](missing.md)
    ```

`<!--` [after comment marker](after.md)

```mermaid
A --> B
```
[title in parentheses](untitled.md (title))
[ok](target.md#factory-run-) [ok](target.md#sub) [ok](target.md#explicit)
[Note]: remember to run it
> ```md
> [quoted](missing.md)
> ```
```code``` opens no fence, so [late](late.md) is checked
[ok](target.md#twice-1) [ok](target.md#twice-1-1)
<!--
```
-->
[after fence in comment](comment.md)
```md
> ```
[quoted fence inside a fence](missing.md)
```
> ```md
> [quoted](missing.md)
[after quote](quote.md)
> <!--
[after quoted comment](quoted-comment.md)
-->
> Text <!-- an inline comment
[lazy line inside the comment](missing.md) -->
> > ```
> [after deep fence](deep.md)
> ```
> > ```
> [inside quoted fence](missing.md)
> ```
[ok](target.md#a--b--c) \\[escaped\\](missing.md)
Text <!-- a --> <!-- b
[hidden](missing.md)
--> <!-- reopened without end
[after reopened comment](reopened.md)

Note: <!-- the arrow in the fence below closes nothing
[before blank line](before-blank.md)

```mermaid
A --> B
```
[after mermaid](after-mermaid.md)
<!-- a block comment --> [same line as block comment](missing.md)
[after one-line block comment](one-line.md)
Text <!-- a
b --> c <!-- d
[hidden again](missing.md) -->
Text <!-- a fence ends this paragraph
```
A --> B
```
[after fence below comment](fence-stop.md)
## Heading <!-- a heading holds one line
[after heading](heading-stop.md) -->
Text <!-- a list item ends this paragraph
- item
[after list item](list-stop.md) -->
Text <!-- a block quote ends this paragraph
> quoted
[after quote start](quote-stop.md) -->
Text <!-- a thematic break ends this paragraph
***
[after break](break-stop.md) -->
Text <!-- an HTML block ends this paragraph
<!-- one line -->
[after block start](block-stop.md) -->
Text <!-- an HTML block of several lines ends this paragraph
<!-- block
--> [rest of the closing line of the block](missing.md)

    <!-- indented by four spaces, so no block
[after indented comment](indented.md)

<!-- note --> <a id="kept"></a>
<!--
a block of several lines
--> <a id="kept-too"></a>
[ok](#kept) [ok](#kept-too)
<!-- never closed
```
[fenced after open comment](missing.md)
```
[hidden by open block comment](missing.md)
"""


class MarkdownLinksTest(unittest.TestCase):
    def test_reports_only_broken_links_to_stderr(self):
        with tempfile.TemporaryDirectory() as root:
            docs = Path(root, "docs")
            docs.mkdir()
            (docs / "target.md").write_text(TARGET)
            (docs / "source.md").write_text(SOURCE)
            (docs / "paren_(1).md").write_text("")
            (docs / "bad.md").write_bytes(b"\xff")
            result = script(root, "docs/source.md", "docs/target.md", "docs/bad.md")
        self.assertEqual(result.returncode, 1)
        self.assertEqual(result.stdout, "")
        self.assertEqual(
            result.stderr.splitlines(),
            [
                "docs/source.md:11: missing.md: file not found",
                "docs/source.md:12: target.md#nowhere: heading not found",
                "docs/source.md:13: ../../outside.md: points outside the repository",
                "docs/source.md:14: gone.md: file not found",
                "docs/source.md:23: after.md: file not found",
                "docs/source.md:28: untitled.md: file not found",
                "docs/source.md:34: late.md: file not found",
                "docs/source.md:39: comment.md: file not found",
                "docs/source.md:46: quote.md: file not found",
                "docs/source.md:48: quoted-comment.md: file not found",
                "docs/source.md:53: deep.md: file not found",
                "docs/source.md:62: reopened.md: file not found",
                "docs/source.md:65: before-blank.md: file not found",
                "docs/source.md:70: after-mermaid.md: file not found",
                "docs/source.md:72: one-line.md: file not found",
                "docs/source.md:80: fence-stop.md: file not found",
                "docs/source.md:82: heading-stop.md: file not found",
                "docs/source.md:85: list-stop.md: file not found",
                "docs/source.md:88: quote-stop.md: file not found",
                "docs/source.md:91: break-stop.md: file not found",
                "docs/source.md:94: block-stop.md: file not found",
                "docs/source.md:100: indented.md: file not found",
                "docs/bad.md: cannot read",
            ],
        )

    def test_is_silent_when_every_link_resolves(self):
        with tempfile.TemporaryDirectory() as root:
            Path(root, "a.md").write_text("# A\n\n[b](b.md#b)\n")
            Path(root, "b.md").write_text("# B\n\n[a](a.md#a)\n")
            result = script(root, "a.md", "b.md")
            outside_git = script(root)
        self.assertEqual((result.returncode, result.stdout, result.stderr), (0, "", ""))
        self.assertEqual(
            (outside_git.returncode, outside_git.stderr), (1, "not a Git repository, name the files to check\n")
        )

    def test_reports_link_to_untracked_file_in_git_repository(self):
        with tempfile.TemporaryDirectory() as root:
            Path(root, "a.md").write_text("[b](b.md)\n[gone](gone.md)\n")
            Path(root, "b.md").write_text("# B\n")
            Path(root, "gone.md").write_text("# Gone\n")
            Path(root, "new.md").write_text("# New\n\n[new](#new)\n")
            git(root, "init", "--quiet")
            git(root, "add", "a.md", "gone.md")
            Path(root, "gone.md").unlink()
            result = script(root)
            untracked = script(root, "new.md")
        self.assertEqual(
            (result.returncode, result.stderr.splitlines()),
            (1, ["a.md:1: b.md: file not found", "a.md:2: gone.md: file not found", "gone.md: file not found"]),
        )
        self.assertEqual((untracked.returncode, untracked.stderr), (0, ""))

    def test_resolves_links_from_a_subfolder_against_the_repository(self):
        with tempfile.TemporaryDirectory() as root:
            Path(root, "docs").mkdir()
            Path(root, "a.md").write_text("# A\n")
            Path(root, "docs", "b.md").write_text("[a](../a.md) [root](/a.md#a)\n")
            git(root, "init", "--quiet")
            git(root, "add", ".")
            result = script(root, "b.md", cwd=Path(root, "docs"))
        self.assertEqual((result.returncode, result.stderr), (0, ""))


if __name__ == "__main__":
    unittest.main()
