import { readFileSync, realpathSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const ARCHITECTURES = ["amd64", "arm64"];

function runtimePackages(sbom, name) {
  const packages = (sbom?.components ?? []).filter((component) => component.purl?.startsWith("pkg:nix/"));
  if (packages.length === 0) throw new Error(`The SBOM of ${name} holds no package of the runtime.`);
  return packages;
}

export function outdatedPackages(architecture, release, nightly) {
  const newest = runtimePackages(nightly, `nightly for ${architecture}`);
  return runtimePackages(release, `the release for ${architecture}`).flatMap(({ name, version }) => {
    const versions = newest.filter((candidate) => candidate.name === name).map((candidate) => candidate.version);
    if (versions.includes(version)) return [];
    const state = versions.length === 0 ? "nightly lacks the package" : `nightly holds ${versions.join(", ")}`;
    return [`${architecture}: the release holds ${name} ${version}, ${state}`];
  });
}

function main(folder) {
  const read = (file) => JSON.parse(readFileSync(join(folder, file), "utf8"));
  const outdated = ARCHITECTURES.flatMap((architecture) =>
    outdatedPackages(architecture, read(`release-${architecture}.json`), read(`nightly-${architecture}.json`)),
  );
  if (outdated.length > 0) {
    console.error(outdated.join("\n"));
    process.exitCode = 1;
    return;
  }
  console.log("nightly holds every package of the runtime in the version of the release.");
}

if (realpathSync(fileURLToPath(import.meta.url)) === realpathSync(process.argv[1])) {
  main(process.argv[2]);
}
