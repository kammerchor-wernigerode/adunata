import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

SCRIPT = Path(__file__).with_name("sbom.py")


def crate(name, version):
    return {"package": {"name": name, "version": version}, "license": "MIT OR Apache-2.0"}


def client_package(url, development=False):
    marks = {"scope": "excluded", "properties": [{"name": "cdx:npm:package:development", "value": "true"}]} if development else {}
    name, version = url.removeprefix("pkg:npm/").rsplit("@", 1)
    return {"type": "library", "name": name, "version": version, "purl": url, "bom-ref": url, **marks}


CRATES = [crate("axum", "0.8.9"), crate("toml", "1.2.3+spec-1.1.0")]
CLIENT = [
    client_package("pkg:npm/%40radix-ui/react-dialog@1.1.0"),
    client_package("pkg:npm/%40radix-ui/react-menu@2.1.0"),
    client_package("pkg:npm/tailwindcss@4.3.5", development=True),
    client_package("pkg:npm/unbundled@1.0.0"),
]
BUNDLED = [{"name": "@radix-ui/react-dialog", "version": "1.1.0"}, {"name": "tailwindcss", "version": "4.3.5"}]
GLIBC = {"name": "glibc", "version": "2.44", "licenses": ["LGPL-2.0-or-later"], "cpe": "cpe:2.3:a:gnu:glibc:2.44:*:*:*:*:*:*:*"}
WITHOUT_CPE = {"name": "libunistring", "version": "1.4.2", "licenses": ["LGPL-3.0-or-later"], "cpe": None}


def sbom(crates=CRATES, client=CLIENT, bundled=BUNDLED, image_packages=None):
    inputs = {"crates": {"crates": crates}, "client": {"components": client}, "bundled": bundled}
    if image_packages is not None:
        inputs["image-packages"] = image_packages
    with tempfile.TemporaryDirectory() as folder:
        arguments = ["--version", "1.0.0", "--license", "AGPL-3.0-only"]
        for name, content in inputs.items():
            path = Path(folder, f"{name}.json")
            path.write_text(json.dumps(content), encoding="utf-8")
            arguments += [f"--{name}", str(path)]
        return subprocess.run([sys.executable, str(SCRIPT), *arguments], capture_output=True, text=True)


class Sbom(unittest.TestCase):
    def components(self, **inputs):
        result = sbom(**inputs)
        self.assertEqual(result.returncode, 0, result.stderr)
        return {component["purl"]: component for component in json.loads(result.stdout)["components"]}

    def test_scope_follows_the_bundle_and_not_the_kind_of_dependency(self):
        scopes = {url: component.get("scope") for url, component in self.components(crates=[]).items()}
        self.assertEqual(
            scopes,
            {
                "pkg:npm/%40radix-ui/react-dialog@1.1.0": "required",
                "pkg:npm/%40radix-ui/react-menu@2.1.0": "excluded",
                "pkg:npm/tailwindcss@4.3.5": "required",
                "pkg:npm/unbundled@1.0.0": "excluded",
            },
        )

    def test_bundled_package_carries_no_mark_of_a_development_dependency(self):
        self.assertNotIn("properties", self.components()["pkg:npm/tailwindcss@4.3.5"])

    def test_bundled_package_in_a_version_that_pnpm_does_not_list_fails(self):
        result = sbom(bundled=[{"name": "tailwindcss", "version": "4.0.0"}])
        self.assertEqual(result.returncode, 1)
        self.assertIn("pkg:npm/tailwindcss@4.0.0", result.stderr)

    def test_bundled_package_matches_a_url_of_pnpm_that_leaves_the_plus_unencoded(self):
        url = "pkg:npm/%40scope/build@2.0.0+build.5"
        listed = self.components(client=[client_package(url)], bundled=[{"name": "@scope/build", "version": "2.0.0+build.5"}])
        self.assertEqual(listed[url]["scope"], "required")

    def test_plus_in_a_version_is_encoded_in_the_package_url(self):
        self.assertEqual(self.components()["pkg:cargo/toml@1.2.3%2Bspec-1.1.0"]["version"], "1.2.3+spec-1.1.0")

    def test_only_the_image_lists_system_packages(self):
        self.assertFalse([url for url in self.components() if url.startswith("pkg:nix/")])
        listed = self.components(image_packages=[GLIBC, WITHOUT_CPE])
        self.assertEqual(listed["pkg:nix/glibc@2.44"]["cpe"], GLIBC["cpe"])
        self.assertNotIn("cpe", listed["pkg:nix/libunistring@1.4.2"])

    def test_license_with_an_exception_is_an_expression(self):
        license_expression = "GPL-3.0-or-later WITH GCC-exception-3.1"
        gcc = {"name": "gcc", "version": "15.2.0", "licenses": [license_expression], "cpe": None}
        listed = self.components(image_packages=[gcc])
        self.assertEqual(listed["pkg:nix/gcc@15.2.0"]["licenses"], [{"expression": license_expression}])

    def test_plain_licenses_are_identifiers_that_the_schema_checks(self):
        several = {"name": "libidn2", "version": "2.3.8", "licenses": ["LGPL-3.0-or-later", "GPL-2.0-or-later"], "cpe": None}
        listed = self.components(image_packages=[GLIBC, several])
        self.assertEqual(listed["pkg:nix/glibc@2.44"]["licenses"], [{"license": {"id": "LGPL-2.0-or-later"}}])
        self.assertEqual(
            listed["pkg:nix/libidn2@2.3.8"]["licenses"],
            [{"license": {"id": "LGPL-3.0-or-later"}}, {"license": {"id": "GPL-2.0-or-later"}}],
        )

    def test_order_of_the_input_does_not_change_the_document(self):
        ordered = sbom()
        reordered = sbom(crates=CRATES[::-1], client=CLIENT[::-1], bundled=BUNDLED[::-1])
        self.assertEqual((ordered.returncode, reordered.returncode), (0, 0), ordered.stderr + reordered.stderr)
        self.assertEqual(ordered.stdout, reordered.stdout)

    def test_other_content_gets_another_serial_number(self):
        numbers = {json.loads(result.stdout)["serialNumber"] for result in (sbom(), sbom(crates=[]))}
        self.assertEqual(len(numbers), 2)


if __name__ == "__main__":
    unittest.main()
