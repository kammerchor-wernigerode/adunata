#!/usr/bin/env python3
import sys
from pathlib import Path

from cyclonedx.schema import SchemaVersion
from cyclonedx.validation.json import JsonStrictValidator


def main():
    validator = JsonStrictValidator(SchemaVersion.V1_6)
    errors = {path: validator.validate_str(Path(path).read_text(encoding="utf-8")) for path in sys.argv[1:]}
    violations = [f"{path} violates the schema of CycloneDX 1.6 at {error.data.json_path}: {error.data.message}" for path, error in errors.items() if error]
    if violations:
        sys.exit("\n".join(violations))


if __name__ == "__main__":
    main()
