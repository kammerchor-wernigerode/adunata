#!/usr/bin/env python3
import re
import sys
import tomllib
from pathlib import Path

CONTEXTS = ("roster", "planning", "participation", "access", "delivery")
RINGS = ("domain", "application", "adapters")
CONTEXT_MAP = {
    "participation": {"planning", "roster", "delivery"},
    "access": {"roster", "delivery"},
}
NOTIFICATIONS = {
    "participation": {"planning", "roster"},
    "access": {"roster"},
    "delivery": {"roster"},
}
ALLOWED_LIBRARIES = {
    "kernel": set(),
    "use-case": set(),
    "domain": {"time"},
    "application": {"time"},
}
TEST_SUPPORT = "support-testing"
CALLERS_WITHOUT_SESSION = {"adunata", "access-adapters", "access-application"}
STRUCTURE = "docs/arc42/08-cross-cutting-concepts.md#structure-of-a-context"
CONNECTIONS = "docs/arc42/08-cross-cutting-concepts.md#how-contexts-connect"
TABLES = "docs/arc42/08-cross-cutting-concepts.md#ownership-of-tables"
PLACES = "docs/arc42/05-building-block-view.md#place-in-the-source-code"
SUPPORT = "docs/arc42/05-building-block-view.md#test-support"
AUTHORIZATION = "docs/arc42/08-cross-cutting-concepts.md#authentication-and-authorization"
PROOF = re.compile(r"\b(?:(\w+)_application::)?OrganizerProof::issued_by_access")
IMPORTED_PROOF = re.compile(r"\buse\s+(\w+)_application::(?:\{[^}]*\b)?OrganizerProof\b")
NAMES_OF_APPLICATION = re.compile(r"\b(\w+)_application::(?:\{([^}]*)\}|(\w+))")
NAME_FOR_EVENTS = re.compile(r"\w+Events?|Refused")
SCHEMA_NAME = re.compile(r"\b(" + "|".join(CONTEXTS) + r")\.[a-z_]+")
SCHEMA_NAME_OF_THE_BINARY = re.compile(r"\bconfiguration\.(?:settings|schema_compatibility)\b")
PLACE_ROW = re.compile(r"^\|Place in the source code\|(.*)\|$")
SERVER_PATH = re.compile(r"`(server(?:/[a-z0-9_-]+)*)/?`")


class Crate:
    def __init__(self, server, folder, shared):
        self.folder = folder
        manifest = tomllib.loads((server / folder / "Cargo.toml").read_text(encoding="utf-8"))
        self.name = manifest["package"]["name"]
        tables = [manifest, *manifest.get("target", {}).values()]
        self.shipped_dependencies = packages_in(tables, ("dependencies", "build-dependencies"), shared)
        self.dependencies = self.shipped_dependencies | packages_in(tables, ("dev-dependencies",), shared)
        self.source = server / folder / "src" if folder != "." else server / "src"
        parts = Path(folder).parts
        self.context = parts[0] if len(parts) == 2 and parts[0] in CONTEXTS else None
        self.ring = parts[1] if self.context and parts[1] in RINGS else None

    @property
    def kind(self):
        if self.name == "adunata":
            return "binary"
        if self.name in ("kernel", "use-case", "web", TEST_SUPPORT):
            return self.name
        return self.ring

    @property
    def path(self):
        return "server" if self.folder == "." else f"server/{self.folder}"


def packages_in(tables, sections, shared):
    return {
        package_of(name, spec, shared)
        for table in tables
        for section in sections
        for name, spec in table.get(section, {}).items()
    }


def package_of(name, spec, shared):
    if not isinstance(spec, dict):
        return name
    if spec.get("workspace"):
        return package_of(name, shared.get(name, name), {})
    return spec.get("package", name)


def crates(root):
    server = root / "server"
    workspace = tomllib.loads((server / "Cargo.toml").read_text(encoding="utf-8")).get("workspace", {})
    folders = ["."] + workspace.get("members", [])
    return [Crate(server, folder, workspace.get("dependencies", {})) for folder in folders]


def allowed_crates(crate, names):
    if crate.kind == "binary":
        return names
    if crate.kind in ("kernel", "use-case", "web", TEST_SUPPORT):
        return set()
    own = {f"{crate.context}-{ring}" for ring in RINGS}
    if crate.ring == "domain":
        return {"kernel"}
    if crate.ring == "application":
        return {"kernel", "use-case", f"{crate.context}-domain"}
    connected = CONTEXT_MAP.get(crate.context, set()) | NOTIFICATIONS.get(crate.context, set())
    connected_applications = {f"{context}-application" for context in connected}
    return {"kernel", "use-case", "web", TEST_SUPPORT} | (own - {crate.name}) | connected_applications


def way_for(crate, dependency, names):
    if dependency == "use-case":
        return f"Move the code that needs a transaction or a technical error into {crate.context}-application." if crate.context else "Move the code that needs a transaction or a technical error into the application crate of a context."
    if dependency == TEST_SUPPORT:
        return "Move the test that needs PostgreSQL into the adapter crate of a context or into the binary."
    if dependency in names and dependency.endswith("-adapters"):
        return f"Let the binary wire {dependency} instead."
    if dependency in names and crate.ring in ("domain", "application"):
        return f"Define a port in {crate.context}-application and let {crate.context}-adapters call {dependency}."
    if crate.context is None:
        return f"Move the code that needs {dependency} into an adapter crate or into the binary."
    if dependency in names:
        return f"Define a port in {crate.context}-application in its own words and implement it in {crate.context}-adapters with a call of a use case of the supplier, in the direction of the context map."
    return f"Define a port in {crate.context}-application and implement it with {dependency} in {crate.context}-adapters."


def check_dependencies(all_crates):
    names = {crate.name for crate in all_crates}
    problems = []
    for crate in all_crates:
        allowed = allowed_crates(crate, names)
        if TEST_SUPPORT in crate.shipped_dependencies and TEST_SUPPORT in allowed:
            problems.append(
                f"{crate.name} depends on {TEST_SUPPORT} outside its tests, see {SUPPORT}. List {TEST_SUPPORT} under dev-dependencies."
            )
        for dependency in sorted(crate.dependencies):
            if dependency in names and dependency not in allowed:
                problems.append(
                    f"{crate.name} depends on {dependency}. A crate of the ring {crate.kind} may depend only on {', '.join(sorted(allowed)) or 'no crate of the workspace'}, see {STRUCTURE} and {CONNECTIONS}. {way_for(crate, dependency, names)}"
                )
            elif dependency not in names and crate.kind in ALLOWED_LIBRARIES and dependency not in ALLOWED_LIBRARIES[crate.kind]:
                listed = ", ".join(sorted(ALLOWED_LIBRARIES[crate.kind])) or "none"
                problems.append(
                    f"{crate.name} depends on the library {dependency}. A crate of the ring {crate.kind} may use only the libraries that ALLOWED_LIBRARIES in dev/structure.py lists for it ({listed}), see {STRUCTURE}. {way_for(crate, dependency, names)}"
                )
    return problems


def strip_tests(text):
    kept = []
    position = 0
    while True:
        start = text.find("#[cfg(test)]", position)
        if start < 0:
            kept.append(text[position:])
            return "".join(kept)
        kept.append(text[position:start])
        position = item_end(text, start + len("#[cfg(test)]"))


def literal_end(text, index):
    if text.startswith("//", index):
        newline = text.find("\n", index)
        return len(text) if newline < 0 else newline
    if text[index] == "'":
        character = re.match(r"'(\\.|[^\\'])'", text[index:index + 4])
        return index + len(character.group(0)) if character else None
    if text[index] != '"':
        return None
    raw = re.search(r"(?<!\w)r(#*)$", text[max(index - 10, 0):index])
    if raw:
        closing = '"' + raw.group(1)
        end = text.find(closing, index + 1)
        return len(text) if end < 0 else end + len(closing)
    position = index + 1
    while position < len(text):
        if text[position] == "\\":
            position += 2
        elif text[position] == '"':
            return position + 1
        else:
            position += 1
    return len(text)


def item_end(text, position):
    depth = 0
    index = position
    while index < len(text):
        end = literal_end(text, index)
        if end is not None:
            index = end
            continue
        character = text[index]
        if character == ";" and depth == 0:
            return index + 1
        if character == "{":
            depth += 1
        elif character == "}":
            depth -= 1
            if depth == 0:
                return index + 1
        index += 1
    return len(text)


def strings_of(text):
    found = []
    index = 0
    while index < len(text):
        end = literal_end(text, index)
        if end is None:
            index += 1
            continue
        if text[index] == '"':
            found.append(text[index:end])
        index = end
    return found


def test_modules(source):
    names = set()
    for file in source.rglob("*.rs"):
        for match in re.finditer(r"#\[cfg\(test\)\]\s*(?:pub\s+)?mod\s+(\w+)\s*;", file.read_text(encoding="utf-8")):
            names.add(file.parent / f"{match.group(1)}.rs")
    return names


def production_files(crate):
    skipped = test_modules(crate.source)
    for file in sorted(crate.source.rglob("*.rs")):
        if file not in skipped:
            yield file, strip_tests(file.read_text(encoding="utf-8"))


def relative(root, file):
    return file.relative_to(root).as_posix()


def check_schemas(root, all_crates):
    problems = []
    for crate in all_crates:
        if crate.kind not in ("adapters", "binary"):
            continue
        rule = "An adapter crate names only the schema of its own context" if crate.context else "The binary names no schema of a context"
        way = f" through a port of {crate.context}-application" if crate.context else ""
        for file, text in production_files(crate):
            for literal in strings_of(text):
                for match in SCHEMA_NAME.finditer(literal):
                    if match.group(1) != crate.context:
                        problems.append(
                            f"{relative(root, file)} of {crate.name} names {match.group(0)} of the context {match.group(1).capitalize()}. {rule}, see {TABLES}. Call a use case of {match.group(1).capitalize()}{way} instead."
                        )
                for match in SCHEMA_NAME_OF_THE_BINARY.finditer(literal) if crate.context else ():
                    problems.append(
                        f"{relative(root, file)} of {crate.name} names {match.group(0)} of the binary. {rule}, see {TABLES}. Let the binary pass the value to {crate.name} instead."
                    )
    return problems


def names_taken_from(context, text):
    for match in NAMES_OF_APPLICATION.finditer(text):
        if match.group(1) == context:
            yield from re.findall(r"\w+", re.sub(r"\bas\s+\w+", "", match.group(2) or match.group(3)))
    if re.search(rf"\b{context}_application(?:::\*|\s+as\b|::\{{[^}}]*(?:\*|\bself\b))", text):
        yield "every name"


def check_notifications(root, all_crates):
    problems = []
    for crate in all_crates:
        if crate.ring != "adapters":
            continue
        only_notified_by = NOTIFICATIONS.get(crate.context, set()) - CONTEXT_MAP.get(crate.context, set())
        for file, text in production_files(crate):
            for raising in sorted(only_notified_by):
                for name in sorted(set(names_taken_from(raising, text))):
                    if not NAME_FOR_EVENTS.fullmatch(name):
                        problems.append(
                            f"{relative(root, file)} of {crate.name} takes {name} from {raising}-application. {crate.context.capitalize()} is only notified by {raising.capitalize()} and uses none of its use cases, see {CONNECTIONS}. Let the event of {raising.capitalize()} carry what the receiver needs."
                        )
    return problems


def owners_of_issued_proofs(crate, text):
    imported = {match.group(1) for match in IMPORTED_PROOF.finditer(text)} or {crate.context or crate.name}
    owners = set()
    for match in PROOF.finditer(text):
        owners |= {match.group(1)} if match.group(1) else imported
    return owners


def check_proof_and_admission(root, all_crates):
    problems = []
    for crate in all_crates:
        if crate.name in CALLERS_WITHOUT_SESSION:
            continue
        for file, text in production_files(crate):
            for owner in sorted(owners_of_issued_proofs(crate, text)):
                problems.append(
                    f"{relative(root, file)} of {crate.name} constructs the proof of an organizer of {owner.capitalize()}. Only the binary and Access issue it, see {AUTHORIZATION}. Take the proof as an argument, which the extractor of {owner}-adapters asks the binary for."
                )
            if crate.name != "roster-application" and re.search(r"\badmit_member(_in)?\s*\(", text):
                problems.append(
                    f"{relative(root, file)} of {crate.name} calls the command of Roster that admits a member without an organizer. Only the binary and Access call it, see {AUTHORIZATION}. Call add_member with the proof of an organizer instead."
                )
    return problems


def black_boxes(root):
    places = {}
    name = None
    for line in (root / "docs/arc42/05-building-block-view.md").read_text(encoding="utf-8").splitlines():
        if line.startswith("#### "):
            name = line[5:].strip()
        match = PLACE_ROW.match(line)
        if name and match:
            paths = SERVER_PATH.findall(match.group(1))
            if paths:
                places[name] = paths[0]
    return places


def check_places(root, all_crates):
    places = black_boxes(root)
    named = set(places.values())
    problems = []
    for crate in all_crates:
        folder = crate.path
        context_folder = f"server/{crate.context}" if crate.context else None
        if folder not in named and context_folder not in named:
            problems.append(
                f"The crate {crate.name} in {folder} lies in no folder that the building block view names, see {PLACES}. Add the building block with its place to docs/arc42/05-building-block-view.md or move the crate into the folder of its building block."
            )
        elif crate.context and crate.ring is None:
            problems.append(
                f"The crate {crate.name} in {folder} is no ring of {crate.context.capitalize()}. A context has the crates {', '.join(f'{crate.context}-{ring}' for ring in RINGS)}, see {PLACES}. Move the code into one of them."
            )
    for name, place in sorted(places.items()):
        if not (root / place).is_dir():
            problems.append(
                f"The building block view places {name} in {place}, yet the folder is missing, see {PLACES}. Create the crate there or correct the place in docs/arc42/05-building-block-view.md."
            )
    return problems


def problems_of(root):
    all_crates = crates(root)
    return (
        check_dependencies(all_crates)
        + check_schemas(root, all_crates)
        + check_notifications(root, all_crates)
        + check_proof_and_admission(root, all_crates)
        + check_places(root, all_crates)
    )


def main(arguments):
    root = Path(arguments[0]) if arguments else Path(__file__).resolve().parent.parent
    problems = problems_of(root)
    for problem in problems:
        print(problem, file=sys.stderr)
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
