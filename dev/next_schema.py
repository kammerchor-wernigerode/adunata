#!/usr/bin/env python3
import argparse
import hashlib
import re
import sys
import tomllib
from pathlib import Path

GUIDE = "CONTRIBUTING.md#migrations"
NUMBERED_NAME = re.compile(r"(\d+)_(\w+)\.sql")
WAITING_NAME = re.compile(r"(\d+)_(\d+)_(\w+)\.sql")
VERSION = re.compile(r"v?(\d+)\.(\d+)\.")
SQL_COMMENT = re.compile(r"--[^\n]*|/\*.*?\*/", re.DOTALL)
END_OF_SUPPORT = re.compile(r"oldest_version\s*=\s*GREATEST\(\s*oldest_version\s*,\s*(\d+)\s*\)", re.IGNORECASE)
HISTORY = """CREATE TABLE _sqlx_migrations (
    version BIGINT PRIMARY KEY,
    description TEXT NOT NULL,
    installed_on TIMESTAMPTZ NOT NULL DEFAULT now(),
    success BOOLEAN NOT NULL,
    checksum BYTEA NOT NULL,
    execution_time BIGINT NOT NULL
);
"""


def minor_release_of(version):
    match = VERSION.match(version)
    if match is None:
        raise ValueError(f"{version} is no version such as 2027.1.0")
    return int(match[1]), int(match[2])


def current_release(root):
    manifest = tomllib.loads((root / "server/Cargo.toml").read_text(encoding="utf-8"))
    return minor_release_of(manifest["workspace"]["package"]["version"])


def numbered_migrations(root):
    files = (root / "server/migrations").glob("*.sql")
    matches = [(NUMBERED_NAME.fullmatch(file.name), file) for file in files]
    return sorted((int(match[1]), match[2], file) for match, file in matches if match)


def waiting_files(root):
    folder = root / "server/migrations/waiting"
    return sorted(folder.iterdir()) if folder.is_dir() else []


def waiting_migrations(root):
    matches = [(WAITING_NAME.fullmatch(file.name), file) for file in waiting_files(root)]
    return sorted(((int(match[1]), int(match[2])), match[3], file) for match, file in matches if match)


def is_near(release, current):
    major, minor = current
    return release <= (major, minor + 2) or (major + 1, 0) <= release <= (major + 1, 1)


def problem_of_support(root, file, numbers):
    name = file.relative_to(root)
    statements = SQL_COMMENT.sub("", file.read_text(encoding="utf-8"))
    raised = [int(match[1]) for match in END_OF_SUPPORT.finditer(statements)]
    if not raised:
        return f"{name} does not end the support of the releases that still need what it removes. End it with the statement on configuration.schema_compatibility, see {GUIDE}."
    unknown = [number for number in raised if number not in numbers]
    if unknown:
        return f"{name} raises the oldest version to {unknown[0]}, but server/migrations holds no migration with this number. Name the number of its expand migration, see {GUIDE}."
    return None


def problems_of(root):
    major, minor = current_release(root)
    numbered = numbered_migrations(root)
    numbers = {number for number, _, _ in numbered}
    known = {file for _, _, file in numbered}
    problems = [
        f"{file.relative_to(root)} would be missing in the schema that the checks test. Name it with its number and with letters, digits and underscores only, such as 0028_add_new_name.sql."
        for file in sorted((root / "server/migrations").glob("*.sql"))
        if file not in known
    ]
    problems += [
        f"{file.relative_to(root)} names no release. Start its name with the minor release from which it runs, such as 2027_3_drop_old_name.sql, see {GUIDE}."
        for file in waiting_files(root)
        if WAITING_NAME.fullmatch(file.name) is None
    ]
    problems += [
        f"{file.relative_to(root)} has the number {number} of {earlier.relative_to(root)}. Give it the next free number."
        for (earlier_number, _, earlier), (number, _, file) in zip(numbered, numbered[1:])
        if earlier_number == number
    ]
    next_number = max(numbers, default=0) + 1
    for release, name, file in waiting_migrations(root):
        if release <= (major, minor):
            problems.append(
                f"{file.relative_to(root)} still waits, but server/Cargo.toml has reached the release {release[0]}.{release[1]} that it names. Move it to server/migrations/{next_number:04}_{name}.sql. If no release holds its expand migration yet, rename it to {major}_{minor + 1}_{name}.sql instead, see {GUIDE}."
            )
            next_number += 1
        elif not is_near(release, (major, minor)):
            problems.append(
                f"{file.relative_to(root)} waits for the release {release[0]}.{release[1]}, which is more than two minor releases after {major}.{minor}. Name the minor release after the one that brings its expand migration, see {GUIDE}."
            )
        problem = problem_of_support(root, file, numbers)
        if problem:
            problems.append(problem)
    return problems


def applied(number, name, sql):
    checksum = hashlib.sha384(sql.encode()).hexdigest()
    description = name.replace("_", " ")
    return f"{sql}\n;\nINSERT INTO _sqlx_migrations (version, description, success, checksum, execution_time) VALUES ({number}, '{description}', true, '\\x{checksum}', 0);\n"


def next_schema(root, previous=None, end_support=False):
    numbered = numbered_migrations(root)
    newest = numbered[-1][0]
    waiting = waiting_migrations(root)
    if previous is not None:
        major, minor = minor_release_of(previous)
        waiting = [entry for entry in waiting if entry[0] <= (major, minor + 1)]
    migrations = [(name, file.read_bytes().decode()) for _, name, file in waiting]
    if end_support:
        migrations.append(
            ("end_support", f"UPDATE configuration.schema_compatibility SET oldest_version = GREATEST(oldest_version, {newest});\n")
        )
    return HISTORY + "".join(
        [applied(number, name, file.read_bytes().decode()) for number, name, file in numbered]
        + [applied(number, name, sql) for number, (name, sql) in enumerate(migrations, newest + 1)]
    )


def main(arguments):
    parser = argparse.ArgumentParser(
        description="Check the migrations that wait for a minor release and write the schema that they lead to."
    )
    parser.add_argument("--root", type=Path, default=Path(__file__).resolve().parent.parent)
    parser.add_argument("--write", type=Path, metavar="FILE", help="write the schema as SQL into this file")
    parser.add_argument(
        "--previous",
        metavar="VERSION",
        help="apply only waiting migrations up to the minor release after this version",
    )
    parser.add_argument(
        "--end-support",
        action="store_true",
        help="add a migration that ends the support of every release before the newest numbered migration",
    )
    options = parser.parse_args(arguments)
    problems = problems_of(options.root)
    for problem in problems:
        print(problem, file=sys.stderr)
    if problems:
        return 1
    if options.write:
        options.write.write_text(
            next_schema(options.root, options.previous, options.end_support), encoding="utf-8", newline=""
        )
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
