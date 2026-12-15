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

FENCE = re.compile(r"^[\s>]*(`{3,}|~{3,})(.*)$")
QUOTE_PREFIX = re.compile(r"^[\s>]*")
COMMENT = re.compile(r"<!--.*?-->", re.DOTALL)
CODE_SPAN = re.compile(r"(`+)(?!`)(.*?)(?<!`)\1(?!`)")
INLINE_LINK = re.compile(
    r"(?<!\\)\]\(\s*(<[^>]*>|(?:[^\s()]|\([^\s()]*\))+)(?:\s+(?:\"[^\"]*\"|'[^']*'|\([^)]*\)))?\s*\)"
)
REFERENCE = re.compile(
    r"^ {0,3}\[(?!\^)[^\]]+\]:\s*(<[^>]*>|\S+)(?:\s+(?:\"[^\"]*\"|'[^']*'|\([^)]*\)))?\s*$"
)
HEADING = re.compile(r"^ {0,3}(#{1,6})\s+(.*?)(?:\s+#+)?\s*$")
SETEXT_UNDERLINE = re.compile(r"^ {0,3}(=+|-+)\s*$")
NO_SETEXT_TEXT = re.compile(r"^\s*$|^ {0,3}([-*+]\s|\d+[.)]\s|[>#<|])")
EXPLICIT_ANCHOR = re.compile(r"<a\s[^>]*\b(?:id|name)=[\"']([^\"']+)[\"']")
QUOTE_MARKERS = re.compile(r"^(?:\s*>)*")
BLOCK_COMMENT = re.compile(r"^ {0,3}<!--")
INTERRUPTS_PARAGRAPH = re.compile(
    r"^ {0,3}(?:#{1,6}(?:\s|$)|([-*_])(?: *\1){2,} *$|=+ *$|[-*+](?:\s|$)|\d{1,9}[.)](?:\s|$)|<!--)"
)
SCHEME = re.compile(r"^[A-Za-z][A-Za-z0-9+.-]*:|^//")
LINK_TEXT = re.compile(r"!?\[([^\]]*)\]\([^)]*\)")
TAG = re.compile(r"</?[A-Za-z][^>]*>")
NOT_SLUG = re.compile(r"[^\w\- ]")
UNDERSCORE_EMPHASIS = re.compile(r"(?<!\w)_+(\S(?:.*?\S)?)_+(?!\w)")


def quote_depth(line):
    return QUOTE_PREFIX.match(line).group(0).count(">")


def opens(line):
    """The fence marker that `line` opens and the depth of its block quote, or None."""
    opening = FENCE.match(line)
    if not opening or (opening.group(1)[0] == "`" and "`" in opening.group(2)):
        return None
    return opening.group(1), quote_depth(line)


def closes(line, fence):
    marker, depth = fence
    if quote_depth(line) != depth:
        return False
    rest = QUOTE_PREFIX.sub("", line).strip()
    return rest.startswith(marker) and rest == rest[0] * len(rest)


def is_blank(line):
    return not QUOTE_PREFIX.sub("", line).strip()


def unquoted(line):
    return QUOTE_MARKERS.sub("", line)


def anchors_only(html):
    """The explicit anchors of a line of an HTML block, which holds no Markdown links."""
    return " ".join(match.group(0) for match in EXPLICIT_ANCHOR.finditer(COMMENT.sub("", html)))


def paragraph_close(source, index, depth):
    """The index of the line after `index` whose `-->` closes an inline comment, or None.

    An inline comment cannot cross the end of its paragraph. A blank line ends it, and so does each
    line that interrupts a paragraph in CommonMark: a fence, a heading, a thematic break, an item
    of a list, a deeper block quote or the start of an HTML comment block.
    """
    if HEADING.match(unquoted(source[index])):
        return None
    for later in range(index + 1, len(source)):
        line = source[later]
        if (
            is_blank(line)
            or opens(line)
            or quote_depth(line) > depth
            or INTERRUPTS_PARAGRAPH.match(unquoted(line))
        ):
            return None
        if "-->" in line:
            return later
    return None


def visible(line, prose, source, index, depth, at_line_start):
    """The visible part of `prose`, which is `line` with code spans replaced, and the comment it leaves open.

    A comment that starts its line, indented by at most three spaces, is an HTML block, as
    CommonMark reads it. The block ends on the first line that holds `-->`, which may be its own
    first line, with its block quote or at the end of the file. A line of the block keeps only its
    explicit anchors. A comment inside a line of text is inline. It hides text only when its
    paragraph holds a later `-->`.
    """
    if at_line_start and BLOCK_COMMENT.match(unquoted(line)):
        return (anchors_only(line), None) if "-->" in line else ("", ("block", depth))
    prose = COMMENT.sub("", prose)
    start = prose.find("<!--")
    if start < 0:
        return prose, None
    close = paragraph_close(source, index, depth)
    return (prose[:start], ("inline", close)) if close is not None else (prose, None)


def prose_lines(text, code_span=""):
    """Lines of the file with fenced code and comments blanked out and code spans replaced."""
    source = text.split("\n")
    lines = []
    fence = None
    comment = None
    for index, line in enumerate(source):
        depth = quote_depth(line)
        if fence and depth < fence[1]:
            fence = None
        if comment and comment[0] == "block" and depth < comment[1]:
            comment = None
        if fence:
            if closes(line, fence):
                fence = None
            lines.append("")
        elif comment and comment[0] == "block":
            end = line.find("-->")
            if end >= 0:
                comment = None
            lines.append(anchors_only(line[end + 3 :]) if end >= 0 else "")
        elif comment:
            if index < comment[1]:
                lines.append("")
                continue
            rest = line[line.find("-->") + 3 :]
            prose, comment = visible(rest, CODE_SPAN.sub(code_span, rest), source, index, depth, at_line_start=False)
            lines.append(prose)
        elif opens(line):
            fence = opens(line)
            lines.append("")
        else:
            prose, comment = visible(line, CODE_SPAN.sub(code_span, line), source, index, depth, at_line_start=True)
            lines.append(prose)
    return lines


def code_text(span):
    return NOT_SLUG.sub("", span.group(2))


def slug(heading):
    text = LINK_TEXT.sub(r"\1", heading)
    text = html.unescape(TAG.sub("", text))
    text = UNDERSCORE_EMPHASIS.sub(r"\1", text)
    return NOT_SLUG.sub("", text.lower()).replace(" ", "-")


def without_front_matter(lines):
    if lines and lines[0] == "---" and "---" in lines[1:]:
        end = lines.index("---", 1)
        return [""] * (end + 1) + lines[end + 1 :]
    return lines


def heading_texts(lines):
    """The texts of the ATX and setext headings among `lines`, in order."""
    previous = ""
    for line in lines:
        heading = HEADING.match(line)
        if heading:
            yield heading.group(2)
        elif SETEXT_UNDERLINE.match(line) and not NO_SETEXT_TEXT.match(previous):
            yield previous.strip()
        previous = line


@cache
def anchors(path):
    lines = without_front_matter(prose_lines(path.read_text(encoding="utf-8-sig"), code_span=code_text))
    found = {match.lower() for line in lines for match in EXPLICIT_ANCHOR.findall(line)}
    occurrences = {}
    for text in heading_texts(lines):
        base = slug(text)
        anchor = base
        while anchor in occurrences:
            occurrences[base] += 1
            anchor = f"{base}-{occurrences[base]}"
        occurrences[anchor] = 0
        found.add(anchor)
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
    if fragment and resolved.suffix == ".md":
        try:
            if unquote(fragment).lower() not in anchors(resolved):
                return "heading not found"
        except (OSError, UnicodeDecodeError):
            return "cannot read"
    return None


def check(file):
    source = Path(file).resolve()
    if not source.is_file():
        return [f"{file}: file not found"]
    try:
        text = source.read_text(encoding="utf-8-sig")
    except (OSError, UnicodeDecodeError):
        return [f"{file}: cannot read"]
    broken = []
    for number, line in enumerate(prose_lines(text), start=1):
        for target in targets(line):
            if not target or SCHEME.match(target.strip("<>")):
                continue
            reason = problem(source, target)
            if reason:
                broken.append(f"{file}:{number}: {target}: {reason}")
    return broken


def tracked_markdown():
    """The tracked Markdown files below the current folder. None outside a Git repository."""
    try:
        result = subprocess.run(["git", "ls-files", "-z", "--", "*.md"], capture_output=True, text=True)
    except OSError:
        return None
    if result.returncode != 0:
        return None
    return [name for name in result.stdout.split("\0") if name]


def main(files):
    files = files or tracked_markdown()
    if files is None:
        print("not a Git repository, name the files to check", file=sys.stderr)
        return 1
    broken = [line for file in files for line in check(file)]
    for line in broken:
        print(line, file=sys.stderr)
    return 1 if broken else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
