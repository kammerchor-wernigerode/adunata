#!/usr/bin/env python3
import argparse
import json
import sys
import uuid
from pathlib import Path
from urllib.parse import quote, unquote


def package_url(kind, name, version):
    return f"pkg:{kind}/{quote(name, safe='/')}@{quote(version, safe='')}"


def library(kind, name, version, **details):
    url = package_url(kind, name, version)
    return {"type": "library", "bom-ref": url, "name": name, "version": version, "purl": url, **details}


def crate_components(crates):
    return [
        library("cargo", crate["package"]["name"], crate["package"]["version"], licenses=[{"expression": crate["license"]}])
        for crate in crates["crates"]
    ]


def client_components(client, bundled):
    bundled_urls = {unquote(package_url("npm", package["name"], package["version"])) for package in bundled}
    missing = bundled_urls - {unquote(component["purl"]) for component in client["components"]}
    if missing:
        sys.exit(f"The bundle of the client contains packages that pnpm sbom does not list: {', '.join(sorted(missing))}")
    return [
        {key: value for key, value in component.items() if key != "properties"}
        | {"scope": "required" if unquote(component["purl"]) in bundled_urls else "excluded"}
        for component in client["components"]
    ]


def license_choice(license_ids):
    if len(license_ids) == 1 and " " in license_ids[0]:
        return [{"expression": license_ids[0]}]
    return [{"license": {"id": license_id}} for license_id in license_ids]


def image_components(packages):
    return [
        library(
            "nix",
            package["name"],
            package["version"],
            licenses=license_choice(package["licenses"]),
            **({"cpe": package["cpe"]} if package["cpe"] else {}),
        )
        for package in packages
    ]


def document(version, license_id, components):
    content = {
        "$schema": "http://cyclonedx.org/schema/bom-1.6.schema.json",
        "bomFormat": "CycloneDX",
        "specVersion": "1.6",
        "version": 1,
        "metadata": {
            "component": {
                "type": "application",
                "bom-ref": "adunata",
                "name": "adunata",
                "version": version,
                "licenses": [{"license": {"id": license_id}}],
            }
        },
        "components": sorted(components, key=lambda component: component["purl"]),
    }
    serial_number = uuid.uuid5(uuid.NAMESPACE_URL, json.dumps(content, sort_keys=True))
    return content | {"serialNumber": f"urn:uuid:{serial_number}"}


def read_json(path):
    return json.loads(Path(path).read_text(encoding="utf-8"))


def main():
    parser = argparse.ArgumentParser(description="Merges the packages of an artifact into one SBOM in CycloneDX and prints it.")
    parser.add_argument("--version", required=True, help="version of Adunata")
    parser.add_argument("--license", required=True, help="SPDX identifier of the license of Adunata")
    parser.add_argument("--crates", required=True, help="output of cargo about generate --format json")
    parser.add_argument("--client", required=True, help="output of pnpm sbom --sbom-format cyclonedx")
    parser.add_argument("--bundled", required=True, help="names and versions of the packages in the bundle of the client")
    parser.add_argument("--image-packages", help="packages from nixpkgs in the image")
    arguments = parser.parse_args()
    components = crate_components(read_json(arguments.crates))
    components += client_components(read_json(arguments.client), read_json(arguments.bundled))
    if arguments.image_packages:
        components += image_components(read_json(arguments.image_packages))
    print(json.dumps(document(arguments.version, arguments.license, components), indent=2, sort_keys=True, ensure_ascii=False))


if __name__ == "__main__":
    main()
