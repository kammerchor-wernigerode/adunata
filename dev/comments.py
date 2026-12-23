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

Without an option, fails when a file holds more comment lines than comments-baseline.json allows
or when the baseline names a file that is gone. It names each file that holds fewer. --update writes the current counts to the baseline.
--list prints every comment line that counts as file:line: text."""

BASELINE = Path(__file__).with_name("comments-baseline.json")
SKIPPED_FOLDERS = {".git", ".worktrees", "node_modules", "target", "dist", "result"}
GENERATED = re.compile(r"(^|/)client/src/(api/generated/|routeTree\.gen\.ts$)")
DIRECTIVE = re.compile(
    r"^(#!|//\s*@vitest-environment|///\s*<reference |(//|/\*)\s*(oxlint|eslint)-(disable|enable)|//\s*@ts-(expect-error|ignore)"
    r"|#\s*(noqa|type:|shellcheck|yaml-language-server))"
)
SCHEMA_DERIVES = re.compile(r"\b(ToSchema|IntoParams|Parser|Subcommand|Args|ValueEnum)\b")
RUST_ITEM = re.compile(r"^\s*(pub(\([^)]*\))?\s+)?(struct|enum)\s")
REGEX_FOLLOWS = set("(,=:[!&|?{;+-*%>~^")
REGEX_KEYWORDS = {"return", "typeof", "case", "do", "else", "in", "of", "new", "delete", "void", "throw", "yield", "await"}
HEREDOC = re.compile(r"(?<!<)<<(?!<)(-?)\s*\\?(?:(['\"])([^'\"\n]+)\2|([A-Za-z_][^\s;&|<>()'\"]*))")
RUST_STRING = re.compile(r'"(\\.|[^"\\])*"')
CSS_COMMENT_OR_STRING = r"(/\*.*?(?:\*/|\Z))|\"[^\"\n]*\"|'[^'\n]*'"
ASTRO_PART = re.compile(
    r"\A---\n(?P<setup>.*?)^---$"
    r"|(?P<comment><!--.*?(?:-->|\Z))"
    r"|\{\s*(?P<expression>//[^\n]*|/\*.*?\*/)"
    r"|\{\s*(?P<quote>[\"'`]).*?(?P=quote)"
    r"|<style\b[^>]*(?<!/)>(?P<style>.*?)</style>"
    r"|<script\b[^>]*(?<!/)>(?P<script>.*?)</script>",
    re.S | re.M,
)
EXTENSIONS = {".rs": "c", ".ts": "c", ".tsx": "c", ".js": "c", ".mjs": "c", ".astro": "astro", ".py": "py", ".sh": "sh", ".nix": "nix"}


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
    listed = git("ls-files", cwd=top)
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


def block_end(text, start, nested):
    depth, i = 1, start + 2
    while i < len(text):
        if text.startswith("*/", i):
            depth -= 1
            i += 2
            if depth == 0:
                return i
        elif nested and text.startswith("/*", i):
            depth += 1
            i += 2
        else:
            i += 1
    return len(text)


def starts_regex(text, slash):
    if text[slash + 1 : slash + 2] == ">":
        return False
    j = slash - 1
    while j >= 0 and text[j] in " \t\r\n":
        j -= 1
    if j < 0:
        return True
    if text[j] in REGEX_FOLLOWS:
        return text[j - 1 : j + 1] not in ("++", "--")
    start = j
    while start >= 0 and (text[start].isalnum() or text[start] in "_$"):
        start -= 1
    return text[start + 1 : j + 1] in REGEX_KEYWORDS and text[start : start + 1] != "."


def regex_end(text, slash):
    i, in_class = slash + 1, False
    while i < len(text) and text[i] != "\n":
        if text[i] == "\\" and text[i + 1 : i + 2] != "\n":
            i += 1
        elif text[i] == "[":
            in_class = True
        elif text[i] == "]":
            in_class = False
        elif text[i] == "/" and not in_class:
            return i + 1
        i += 1
    return slash + 1


def c_like_comments(text, rust):
    found = []
    i, line, n = 0, 1, len(text)
    while i < n:
        char = text[i]
        if text.startswith("//", i):
            end = text.find("\n", i)
            end = n if end < 0 else end
            found.append((line, line, text[i:end]))
            i = end
        elif text.startswith("/*", i):
            end = block_end(text, i, rust)
            found.append((line, line + text.count("\n", i, end), text[i:end]))
            line += text.count("\n", i, end)
            i = end
        elif not rust and char == "/" and starts_regex(text, i):
            i = regex_end(text, i)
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
    return found


def astro_comments(text):
    found = []
    for part in ASTRO_PART.finditer(text):
        name = part.lastgroup
        line = text.count("\n", 0, part.start(name))
        if name in ("setup", "script"):
            found += [(line + first, line + last, comment) for first, last, comment in c_like_comments(part[name], False)]
        elif name != "quote":
            pattern = CSS_COMMENT_OR_STRING if name == "style" else r"(.+)"
            for match in re.finditer(pattern, part[name], re.S):
                if match[1]:
                    first = line + part[name].count("\n", 0, match.start()) + 1
                    found.append((first, first + match[1].count("\n"), match[1]))
    return found


def hash_comments(text, nix):
    found = []
    in_block = in_indented = False
    quote = heredoc = None
    for number, content in enumerate(text.splitlines(), 1):
        if heredoc:
            if (content.lstrip("\t") if heredoc[0] else content) == heredoc[1]:
                heredoc = None
            continue
        i = 0
        while i < len(content):
            if in_block:
                end = content.find("*/", i)
                found.append((number, number, content[i:] if end < 0 else content[i : end + 2]))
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
                if nix and quote == '"' and content.startswith("${", i):
                    i = interpolation_end(content, i)
                    continue
                if char == "\\" and quote in ('"', "$'"):
                    i += 1
                elif char == quote[-1]:
                    quote = None
            elif nix and content.startswith("''", i):
                in_indented, i = True, i + 2
                continue
            elif nix and content.startswith("/*", i):
                in_block = True
                continue
            elif not nix and char == "\\":
                i += 1
            elif char in "\"'" and not (char == "'" and nix):
                quote = "$'" if char == "'" and not nix and content[i - 1 : i] == "$" and content[i - 2 : i - 1] != "\\" else char
            elif char == "#" and (nix or i == 0 or content[i - 1].isspace()):
                found.append((number, number, content[i:]))
                break
            elif not nix and not in_arithmetic(content, i) and HEREDOC.match(content, i):
                operator = HEREDOC.match(content, i)
                heredoc = (operator.group(1) == "-", operator.group(3) or operator.group(4))
            i += 1
    return found


def in_arithmetic(content, position):
    before = content[:position]
    return bool(re.search(r"(^|[;&|]\s*)let\s", before.lstrip())) or before.count("((") > before.count("))")


def interpolation_end(content, start):
    depth, i = 0, start + 1
    while i < len(content):
        depth += {"{": 1, "}": -1}.get(content[i], 0)
        i += 1
        if depth == 0:
            return i
    return i


def python_comments(text):
    found = [(token.start[0], token.start[0], token.string) for token in tokenize.generate_tokens(io.StringIO(text).readline) if token.type == tokenize.COMMENT]
    for node in ast.walk(ast.parse(text)):
        if isinstance(node, (ast.Module, ast.ClassDef, ast.FunctionDef, ast.AsyncFunctionDef)) and ast.get_docstring(node) is not None:
            first = node.body[0]
            found.append((first.lineno, first.end_lineno, ast.get_docstring(node, clean=False)))
    return found


def attributes_above(rows, index):
    attributes = []
    while index > 0:
        row = rows[index - 1].strip()
        if row.startswith("//"):
            index -= 1
        elif row.startswith("#[") or row.endswith("]"):
            top = attribute_start(rows, index - 1)
            if top is None:
                break
            attributes.append("\n".join(rows[top:index]))
            index = top
        else:
            break
    return "\n".join(attributes)


def bracket_depth(rows):
    code = RUST_STRING.sub("", "\n".join(rows))
    return code.count("[") - code.count("]")


def attribute_start(rows, last):
    for top in range(last, -1, -1):
        row = rows[top].strip()
        if not row or top < last and row.endswith((";", "{", "}")):
            return None
        if row.startswith("#["):
            return top if bracket_depth(rows[top : last + 1]) == 0 else None
    return None


def attributes_below(rows, index):
    attributes = []
    while index < len(rows):
        row = rows[index].strip()
        if row.startswith("//"):
            index += 1
        elif row.startswith("#["):
            start, depth = index, 0
            while index < len(rows):
                depth += bracket_depth([rows[index]])
                index += 1
                if depth <= 0:
                    break
            attributes.append("\n".join(rows[start:index]))
        else:
            break
    return "\n".join(attributes), index


def documents_schema(rows, number):
    below, item_index = attributes_below(rows, number - 1)
    attributes = attributes_above(rows, number - 1) + "\n" + below
    item = rows[item_index] if item_index < len(rows) else ""
    if "utoipa::path" in attributes or SCHEMA_DERIVES.search(attributes) and RUST_ITEM.match(item):
        return True
    indent = len(item) - len(item.lstrip())
    for above in range(number - 2, -1, -1):
        row = rows[above]
        if row.strip() and len(row) - len(row.lstrip()) < indent:
            indent = len(row) - len(row.lstrip())
            if RUST_ITEM.match(row):
                return bool(SCHEMA_DERIVES.search(attributes_above(rows, above)))
            if indent == 0:
                return False
    return False


def comments(path, text):
    kind = language(path, text)
    if kind is None:
        return []
    if kind == "c":
        pieces = c_like_comments(text, path.endswith(".rs"))
    elif kind == "astro":
        pieces = astro_comments(text)
    elif kind == "py":
        pieces = python_comments(text)
    else:
        pieces = hash_comments(text, kind == "nix")
    rows = text.splitlines()
    numbers = set()
    for first, last, comment in pieces:
        if DIRECTIVE.match(comment.strip()):
            first += 1
        if path.endswith(".rs") and comment.startswith("///") and documents_schema(rows, first):
            continue
        numbers.update(range(first, min(last, len(rows)) + 1))
    return [(number, rows[number - 1].strip()) for number in sorted(numbers)]


def scan(top, paths):
    result = {}
    for path in paths:
        try:
            text = (top / path).read_text(encoding="utf-8")
        except (UnicodeDecodeError, OSError):
            continue
        try:
            found = comments(path, text)
        except (SyntaxError, ValueError, tokenize.TokenError) as error:
            raise SystemExit(f"{path}: cannot read its comments, {error}")
        if found:
            result[path] = found
    return result


def main(arguments):
    if arguments not in ([], ["--update"], ["--list"]):
        print(USAGE, file=sys.stderr)
        return 2
    top = root()
    paths = tracked(top)
    found = scan(top, paths)
    tracked_paths = set(paths)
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
        if allowed and path not in tracked_paths:
            problems.append(f"{path}: the file is gone, but the baseline still names it. Run python3 dev/comments.py --update.")
        elif have > allowed:
            problems.append(f"{path}: {have} comment lines, the baseline allows {allowed}. Remove the comment and let names, types or tests say it. After a rename, run python3 dev/comments.py --update.")
        elif have < allowed:
            print(f"{path}: {have} comment lines, the baseline still allows {allowed}. Run python3 dev/comments.py --update.")
    for problem in problems:
        print(problem, file=sys.stderr)
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
