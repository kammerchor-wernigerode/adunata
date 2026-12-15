import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

SCRIPT = Path(__file__).with_name("markdown_links.py")

TARGET = """# Workflow `review`

## Same
## Same
## D2: `Option<StyleNonce>`
## A &amp; B
## The _main_ thing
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
"""


class MarkdownLinksTest(unittest.TestCase):
    def test_reports_only_broken_links_to_stderr(self):
        with tempfile.TemporaryDirectory() as root:
            docs = Path(root, "docs")
            docs.mkdir()
            (docs / "target.md").write_text(TARGET)
            (docs / "source.md").write_text(SOURCE)
            (docs / "paren_(1).md").write_text("")
            result = subprocess.run(
                [sys.executable, str(SCRIPT), "docs/source.md", "docs/target.md"],
                cwd=root,
                capture_output=True,
                text=True,
            )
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
            ],
        )

    def test_is_silent_when_every_link_resolves(self):
        with tempfile.TemporaryDirectory() as root:
            Path(root, "a.md").write_text("# A\n\n[b](b.md#b)\n")
            Path(root, "b.md").write_text("# B\n\n[a](a.md#a)\n")
            result = subprocess.run(
                [sys.executable, str(SCRIPT), "a.md", "b.md"], cwd=root, capture_output=True, text=True
            )
        self.assertEqual((result.returncode, result.stdout, result.stderr), (0, "", ""))

    def test_reports_link_to_untracked_file_in_git_repository(self):
        with tempfile.TemporaryDirectory() as root:
            Path(root, "a.md").write_text("[b](b.md)\n[gone](gone.md)\n")
            Path(root, "b.md").write_text("# B\n")
            Path(root, "gone.md").write_text("# Gone\n")
            Path(root, "new.md").write_text("# New\n\n[new](#new)\n")
            subprocess.run(["git", "init", "--quiet"], cwd=root, check=True)
            subprocess.run(["git", "add", "a.md", "gone.md"], cwd=root, check=True)
            Path(root, "gone.md").unlink()
            result = subprocess.run([sys.executable, str(SCRIPT)], cwd=root, capture_output=True, text=True)
            untracked = subprocess.run(
                [sys.executable, str(SCRIPT), "new.md"], cwd=root, capture_output=True, text=True
            )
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
            subprocess.run(["git", "init", "--quiet"], cwd=root, check=True)
            subprocess.run(["git", "add", "."], cwd=root, check=True)
            result = subprocess.run(
                [sys.executable, str(SCRIPT), "b.md"], cwd=Path(root, "docs"), capture_output=True, text=True
            )
        self.assertEqual((result.returncode, result.stderr), (0, ""))


if __name__ == "__main__":
    unittest.main()
