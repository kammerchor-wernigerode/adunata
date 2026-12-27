import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { compare, highestStable, parse } from "./semver.mjs";

const root = fileURLToPath(new URL("../../", import.meta.url));
const manifest = join(root, "server/Cargo.toml");
const versionOfWorkspace = /(^\[workspace\.package\][ \t]*(?:#[^\n]*)?\r?\n(?:(?!\[).*\n)*?version = ")([^"]+)/m;

export function raised(version, argument, year) {
  const next = nextVersion(version, argument, BigInt(year));
  if (compare(next, version) <= 0) throw new Error(`${next} is not higher than ${version}.`);
  return next;
}

function nextVersion(version, argument, year) {
  const {
    core: [major, minor, patch],
    preRelease,
  } = parse(version);
  if (argument === "minor" || argument === "patch") {
    if (preRelease.length > 0) throw new Error(`${version} is a pre-release, so name the next version yourself.`);
    if (argument === "patch") return `${major}.${minor}.${patch + 1n}`;
    return year > major ? `${year}.0.0` : `${major}.${minor + 1n}.0`;
  }
  const [first] = parse(argument).core;
  if (![year, year + 1n, ...(major > 0n ? [major] : [])].includes(first)) {
    const current = major > 0n ? `the year of ${version}, ` : "";
    throw new Error(`The first part of ${argument} is neither ${current}the year ${year} nor the year after it.`);
  }
  return argument;
}

function run(command, parameters, { folder = "", stdio = "inherit" } = {}) {
  const { status, signal, error, stdout } = spawnSync(command, parameters, { cwd: join(root, folder), stdio, maxBuffer: Infinity });
  if (error !== undefined || status !== 0) {
    const reason = error?.message ?? (signal === null ? `status ${status}` : `signal ${signal}`);
    throw new Error(`${command} ${parameters.join(" ")} failed with ${reason}.`);
  }
  return stdout;
}

function passes(command, ...parameters) {
  return spawnSync(command, parameters, { cwd: root, stdio: "inherit" }).status === 0;
}

function git(...parameters) {
  return execFileSync("git", parameters, { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
}

export function requireCleanTreeAndTools() {
  const changes = git("status", "--porcelain", "--untracked-files=normal");
  if (changes !== "") throw new Error(`Commit or remove these changes first:\n${changes}`);
  const quiet = ["ignore", "ignore", "inherit"];
  run("cargo", ["--version"], { folder: "server", stdio: quiet });
  run("pnpm", ["--version"], { folder: "client", stdio: quiet });
  run("python3", ["-c", "import sys, tomllib"], { stdio: quiet });
  for (const folder of ["client/node_modules", "client/dist"]) {
    if (!existsSync(join(root, folder))) throw new Error(`${folder} is missing. Run pnpm install and pnpm run build in client/.`);
  }
}

function versionInManifest() {
  const [, , version] = versionOfWorkspace.exec(readFileSync(manifest, "utf8")) ?? [];
  if (version === undefined) throw new Error("server/Cargo.toml names no version under [workspace.package].");
  return version;
}

export function fetchOrigin(next) {
  run("git", ["fetch", "--force", "--tags", "origin", "+refs/heads/main:refs/remotes/origin/main"]);
  if (!passes("git", "merge-base", "--is-ancestor", "refs/remotes/origin/main", "HEAD")) {
    throw new Error("HEAD lacks commits of origin/main. Merge or rebase it first.");
  }
  const published = new Set(git("ls-remote", "--tags", "origin").split(/\s+/));
  const stale = git("tag", "--list", "--no-column", "v*").split("\n").filter((tag) => highestStable([tag.slice(1)]) !== undefined && !published.has(`refs/tags/${tag}`));
  if (stale.length > 0) {
    throw new Error(`origin has no tag ${stale.join(", ")}, but the checks would count it. Delete it with:\ngit tag --delete ${stale.join(" ")}`);
  }
  if (git("tag", "--list", "--no-column", `v${next}`) !== "") {
    const where = published.has(`refs/tags/v${next}`) ? "on origin and here if it has no public release" : `with git tag --delete v${next}, because origin does not have it`;
    throw new Error(`The tag v${next} exists already. Name a higher version, or delete the tag ${where}.`);
  }
}

function checkRelease(version) {
  const { status, stdout, stderr } = spawnSync(process.execPath, [".github/scripts/release-predecessor.mjs", "all", version, "HEAD"], {
    cwd: root,
    stdio: ["inherit", "pipe", "pipe"],
    encoding: "utf8",
    maxBuffer: Infinity,
  });
  const warnings = stdout.replaceAll(/^::warning title=[^:]*::/gm, "Warning: ").replaceAll("%25", "%");
  process.stdout.write(warnings);
  process.stderr.write(stderr);
  return { passed: status === 0, warnings };
}

function writeVersion(version) {
  writeFileSync(manifest, readFileSync(manifest, "utf8").replace(versionOfWorkspace, `$1${version}`));
  run("cargo", ["update", "--workspace"], { folder: "server" });
  const document = run("cargo", ["run", "--", "openapi"], { folder: "server", stdio: ["inherit", "pipe", "inherit"] });
  writeFileSync(join(root, "client/openapi.json"), document);
  run("pnpm", ["run", "generate"], { folder: "client" });
}

function raise(argument) {
  requireCleanTreeAndTools();
  const version = versionInManifest();
  const next = raised(version, argument, new Date().getUTCFullYear());
  console.log(`Raising the version from ${version} to ${next}.`);
  fetchOrigin(next);
  const { passed, warnings } = checkRelease(next);
  if (!passed) return false;
  process.on("SIGINT", () => {});
  try {
    writeVersion(next);
  } catch (error) {
    throw new Error(`${error.message}\nTake the edits back with:\ngit restore -- :/server/Cargo.toml :/server/Cargo.lock :/client/openapi.json :/client/src/api/generated && git clean -d --force -- :/client/src/api/generated`);
  }
  process.stdout.write(warnings);
  return passes("python3", "dev/next_schema.py");
}

if (realpathSync(fileURLToPath(import.meta.url)) === realpathSync(process.argv[1])) {
  const [argument, ...rest] = process.argv.slice(2);
  if (argument === undefined || rest.length > 0) {
    console.error("Usage: release-raise.mjs minor|patch|<version>");
    process.exitCode = 2;
  } else {
    try {
      process.exitCode = raise(argument) ? 0 : 1;
    } catch (error) {
      console.error(error.message);
      process.exitCode = 1;
    }
  }
}
