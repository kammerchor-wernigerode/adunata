#!/usr/bin/env python3
import ast
import io
import json
import os
import re
import subprocess
import sys
import tokenize
from pathlib import Path

USAGE = """usage: comments.py [--update | --list]

Without an option, fails when a file holds more comment lines than comments-baseline.json allows,
or fewer, so that the baseline only ever falls. --update writes the current counts to the baseline.
--list prints every comment line that counts as file:line: text."""

BASELINE = Path(__file__).with_name("comments-baseline.json")
SKIPPED_FOLDERS = {".git", ".worktrees", "node_modules", "target", "dist", "result"}
GENERATED = re.compile(r"(^|/)client/src/(api/generated/|routeTree\.gen\.ts$)")
DIRECTIVE = re.compile(
    r"^(#!|//\s*@vitest-environment|///\s*<reference |//\s*(oxlint|eslint)-(disable|enable)|//\s*@ts-expect-error"
    r"|#\s*(noqa|type:|shellcheck|yaml-language-server))"
)
SCHEMA_DERIVES = re.compile(r"\b(ToSchema|IntoParams|Parser|Subcommand|Args|ValueEnum)\b")
RUST_ITEM = re.compile(r"^\s*(pub(\([^)]*\))?\s+)?(struct|enum)\s")
EXTENSIONS = {".rs": "c", ".ts": "c", ".tsx": "c", ".js": "c", ".mjs": "c", ".py": "py", ".sh": "sh", ".nix": "nix"}


def git(*arguments, cwd=None):
    try:
        result = subprocess.run(["git", *arguments], cwd=cwd, capture_output=True, text=True)
    except OSError:
        return None
    return result.stdout if result.returncode == 0 else None


def root():
    top = git("rev-parse", "--show-toplevel")
    return Path(top.strip()) if top else Path.cwd()


def tracked(top):
    listed = git("ls-files", "--cached", "--others", "--exclude-standard", cwd=top)
    if listed is not None:
        return [path for path in listed.splitlines() if (top / path).is_file()]
    return [
        str(Path(folder, name).relative_to(top))
        for folder, folders, names in os.walk(top)
        if not folders.__setitem__(slice(None), [f for f in folders if f not in SKIPPED_FOLDERS])
        for name in names
    ]


def language(path, text):
    if GENERATED.search(path):
        return None
    kind = EXTENSIONS.get(Path(path).suffix)
    if kind is None and text.startswith("#!") and "python" in text.split("\n", 1)[0]:
        return "py"
    return kind


def c_like_comments(text, rust):
    lines = set()
    i, line, n = 0, 1, len(text)
    while i < n:
        char = text[i]
        if text.startswith("//", i):
            end = text.find("\n", i)
            end = n if end < 0 else end
            lines.add(line)
            i = end
        elif text.startswith("/*", i):
            end = text.find("*/", i + 2)
            end = n if end < 0 else end + 2
            lines.update(range(line, line + text.count("\n", i, end) + 1))
            line += text.count("\n", i, end)
            i = end
        elif rust and re.match(r'[bc]?r#*"', text[i:]) and (i == 0 or not (text[i - 1].isalnum() or text[i - 1] == "_")):
            prefix, hashes = re.match(r"([bc]?r)(#*)\"", text[i:]).groups()
            end = text.find('"' + hashes, i + len(prefix) + 1 + len(hashes))
            end = n if end < 0 else end + 1 + len(hashes)
            line += text.count("\n", i, end)
            i = end
        elif rust and char == "'":
            literal = re.match(r"'(\\.[^']*|[^\\'])'", text[i:])
            i += len(literal.group(0)) if literal else 1
        elif char in "\"'`":
            j = i + 1
            while j < n and text[j] != char and not (char != "`" and not rust and text[j] == "\n"):
                j += 2 if text[j] == "\\" else 1
            line += text.count("\n", i, j + 1)
            i = j + 1
        else:
            line += char == "\n"
            i += 1
    return lines


def hash_comments(text, nix):
    lines = set()
    in_block = in_indented = False
    quote = None
    for number, content in enumerate(text.splitlines(), 1):
        i = 0
        while i < len(content):
            if in_block:
                end = content.find("*/", i)
                lines.add(number)
                if end < 0:
                    break
                in_block, i = False, end + 2
                continue
            if in_indented:
                end = content.find("''", i)
                if end < 0:
                    break
                if content[end + 2 : end + 3] in ("'", "$", "\\"):
                    i = end + 3
                    continue
                in_indented, i = False, end + 2
                continue
            char = content[i]
            if quote:
                if char == "\\":
                    i += 1
                elif char == quote:
                    quote = None
            elif nix and content.startswith("''", i):
                in_indented, i = True, i + 2
                continue
            elif nix and content.startswith("/*", i):
                in_block = True
                continue
            elif char in "\"'" and not (char == "'" and nix):
                quote = char
            elif char == "#" and (i == 0 or content[i - 1].isspace()):
                lines.add(number)
                break
            i += 1
    return lines


def python_comments(text):
    lines = {token.start[0] for token in tokenize.generate_tokens(io.StringIO(text).readline) if token.type == tokenize.COMMENT}
    for node in ast.walk(ast.parse(text)):
        if isinstance(node, (ast.Module, ast.ClassDef, ast.FunctionDef, ast.AsyncFunctionDef)) and ast.get_docstring(node) is not None:
            lines.update(range(node.body[0].lineno, node.body[0].end_lineno + 1))
    return lines


def documents_schema(rows, number):
    index = number
    while index < len(rows) and re.match(r"^\s*(///|#\[)", rows[index]):
        index += 1
    attributes = "\n".join(rows[number - 1 : index])
    if "utoipa::path" in attributes or SCHEMA_DERIVES.search(attributes) and RUST_ITEM.match(rows[index] if index < len(rows) else ""):
        return True
    item = rows[index] if index < len(rows) else ""
    indent = len(item) - len(item.lstrip())
    for above in range(number - 2, -1, -1):
        row = rows[above]
        if row.strip() and len(row) - len(row.lstrip()) < indent:
            indent = len(row) - len(row.lstrip())
            if not RUST_ITEM.match(row):
                if indent == 0:
                    return False
                continue
            start = above
            while start > 0 and re.match(r"^\s*(///|#\[|\))", rows[start - 1]):
                start -= 1
            return bool(SCHEMA_DERIVES.search("\n".join(rows[start:above])))
    return False


def comments(path, text):
    kind = language(path, text)
    if kind is None:
        return []
    if kind == "c":
        numbers = c_like_comments(text, path.endswith(".rs"))
    elif kind == "py":
        numbers = python_comments(text)
    else:
        numbers = hash_comments(text, kind == "nix")
    rows = text.splitlines()
    found = []
    for number in sorted(numbers):
        row = rows[number - 1].strip()
        if DIRECTIVE.match(row):
            continue
        if path.endswith(".rs") and row.startswith("///") and documents_schema(rows, number):
            continue
        found.append((number, row))
    return found


def scan(top):
    result = {}
    for path in tracked(top):
        try:
            text = (top / path).read_text(encoding="utf-8")
        except (UnicodeDecodeError, OSError):
            continue
        try:
            found = comments(path, text)
        except (SyntaxError, tokenize.TokenError) as error:
            raise SystemExit(f"{path}: cannot read its comments, {error}")
        if found:
            result[path] = found
    return result


def main(arguments):
    if arguments not in ([], ["--update"], ["--list"]):
        print(USAGE, file=sys.stderr)
        return 2
    found = scan(root())
    counts = {path: len(lines) for path, lines in sorted(found.items())}
    if arguments == ["--list"]:
        for path, lines in sorted(found.items()):
            for number, row in lines:
                print(f"{path}:{number}: {row}")
        return 0
    if arguments == ["--update"]:
        BASELINE.write_text(json.dumps(counts, indent=2) + "\n", encoding="utf-8")
        return 0
    baseline = json.loads(BASELINE.read_text(encoding="utf-8"))
    problems = []
    for path in sorted(set(counts) | set(baseline)):
        have, allowed = counts.get(path, 0), baseline.get(path, 0)
        if have > allowed:
            problems.append(f"{path}: {have} comment lines, the baseline allows {allowed}. Remove the comment and let names, types or tests say it. After a rename, run python3 dev/comments.py --update.")
        elif have < allowed:
            problems.append(f"{path}: {have} comment lines, the baseline still allows {allowed}. Run python3 dev/comments.py --update.")
    for problem in problems:
        print(problem, file=sys.stderr)
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
