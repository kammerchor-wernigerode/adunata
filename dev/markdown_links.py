#!/usr/bin/env python3
"""Check that links between Markdown files of the repository resolve.

Usage:
    markdown_links.py [file.md ...]

Run it anywhere in the checkout. File arguments are relative to the current
folder. Without arguments it checks every Markdown file that Git tracks below
the current folder. It checks relative and root-relative links, reference
definitions and fragments that point to a heading of a Markdown file. Inside a
Git repository a target must also be a file or folder that Git tracks. It
skips links with a scheme such as https: or mailto: and links inside code.
Each broken link goes to stderr as `file:line: target: reason`. A file to check
that is missing goes to stderr as `file: file not found`. The script prints
nothing and exits 0 when every link resolves. Otherwise it exits 1.
"""

import html
import re
import subprocess
import sys
from functools import cache
from pathlib import Path
from urllib.parse import unquote


def repository_root():
    """The top folder of the Git repository. The current folder outside Git."""
    try:
        result = subprocess.run(["git", "rev-parse", "--show-toplevel"], capture_output=True, text=True)
    except OSError:
        return Path.cwd().resolve()
    return Path(result.stdout.strip()).resolve() if result.returncode == 0 else Path.cwd().resolve()


ROOT = repository_root()

FENCE = re.compile(r"^\s*(`{3,}|~{3,})")
COMMENT = re.compile(r"<!--.*?-->", re.DOTALL)
CODE_SPAN = re.compile(r"(`+)(?!`)(.*?)(?<!`)\1(?!`)")
INLINE_LINK = re.compile(
    r"\]\(\s*(<[^>]*>|(?:[^\s()]|\([^\s()]*\))+)(?:\s+(?:\"[^\"]*\"|'[^']*'|\([^)]*\)))?\s*\)"
)
REFERENCE = re.compile(r"^ {0,3}\[(?!\^)[^\]]+\]:\s*(<[^>]*>|\S+)")
HEADING = re.compile(r"^ {0,3}(#{1,6})\s+(.*?)(?:\s+#+)?\s*$")
SCHEME = re.compile(r"^[A-Za-z][A-Za-z0-9+.-]*:|^//")
LINK_TEXT = re.compile(r"!?\[([^\]]*)\]\([^)]*\)")
TAG = re.compile(r"<[^>]+>")
NOT_SLUG = re.compile(r"[^\w\- ]")
UNDERSCORE_EMPHASIS = re.compile(r"(?<!\w)_+(\S(?:.*?\S)?)_+(?!\w)")


def blank_keeping_lines(match):
    return "\n" * match.group(0).count("\n")


def closes(line, fence):
    marker = line.strip()
    return marker.startswith(fence) and marker == marker[0] * len(marker)


def prose_lines(text, code_span=""):
    """Lines of the file with fenced code and comments blanked out and code spans replaced."""
    lines = []
    fence = None
    for line in text.split("\n"):
        opening = FENCE.match(line)
        if fence:
            if closes(line, fence):
                fence = None
            lines.append("")
        elif opening:
            fence = opening.group(1)
            lines.append("")
        else:
            lines.append(CODE_SPAN.sub(code_span, line))
    return COMMENT.sub(blank_keeping_lines, "\n".join(lines)).split("\n")


def code_text(span):
    return NOT_SLUG.sub("", span.group(2))


def slug(heading):
    text = LINK_TEXT.sub(r"\1", heading)
    text = html.unescape(TAG.sub("", text))
    text = UNDERSCORE_EMPHASIS.sub(r"\1", text)
    return NOT_SLUG.sub("", text.strip().lower()).replace(" ", "-")


@cache
def anchors(path):
    found = set()
    counts = {}
    for line in prose_lines(path.read_text(encoding="utf-8"), code_span=code_text):
        heading = HEADING.match(line)
        if not heading:
            continue
        base = slug(heading.group(2))
        count = counts.get(base, 0)
        counts[base] = count + 1
        found.add(f"{base}-{count}" if count else base)
    return found


@cache
def tracked():
    """Tracked files and their folders. None outside a Git repository."""
    try:
        result = subprocess.run(["git", "ls-files", "-z"], cwd=ROOT, capture_output=True, text=True)
    except OSError:
        return None
    if result.returncode != 0:
        return None
    paths = set()
    for name in filter(None, result.stdout.split("\0")):
        path = ROOT / name
        paths.add(path)
        paths.update(path.parents)
    return paths


def exists(path):
    paths = tracked()
    return path.exists() and (paths is None or path in paths)


def targets(line):
    for match in INLINE_LINK.finditer(line):
        yield match.group(1)
    reference = REFERENCE.match(line)
    if reference:
        yield reference.group(1)


def problem(source, target):
    """Why `target` linked from `source` does not resolve. None if it resolves."""
    target = target.strip("<>")
    path_part, _, fragment = target.partition("#")
    path_part = unquote(path_part.partition("?")[0])
    if not path_part:
        resolved = source
    elif path_part.startswith("/"):
        resolved = (ROOT / path_part.lstrip("/")).resolve()
    else:
        resolved = (source.parent / path_part).resolve()
    if not resolved.is_relative_to(ROOT):
        return "points outside the repository"
    if resolved != source and not exists(resolved):
        return "file not found"
    if fragment and resolved.suffix == ".md" and unquote(fragment).lower() not in anchors(resolved):
        return "heading not found"
    return None


def check(file):
    source = Path(file).resolve()
    if not source.is_file():
        return [f"{file}: file not found"]
    broken = []
    for number, line in enumerate(prose_lines(source.read_text(encoding="utf-8")), start=1):
        for target in targets(line):
            if not target or SCHEME.match(target.strip("<>")):
                continue
            reason = problem(source, target)
            if reason:
                broken.append(f"{file}:{number}: {target}: {reason}")
    return broken


def tracked_markdown():
    result = subprocess.run(["git", "ls-files", "-z", "--", "*.md"], capture_output=True, text=True, check=True)
    return [name for name in result.stdout.split("\0") if name]


def main(files):
    broken = [line for file in files or tracked_markdown() for line in check(file)]
    for line in broken:
        print(line, file=sys.stderr)
    return 1 if broken else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
