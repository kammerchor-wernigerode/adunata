import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { compare, parse } from "./semver.mjs";

const root = fileURLToPath(new URL("../../", import.meta.url));
const manifest = join(root, "server/Cargo.toml");
const versionOfWorkspace = /(^\[workspace\.package\]\r?\n(?:(?!\[).*\n)*?version = ")([^"]+)/m;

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
  if (![major, year, year + 1n].includes(first)) {
    throw new Error(`The first part of ${argument} is neither the year of ${version}, the year ${year} nor the year after it.`);
  }
  return argument;
}

function run(command, parameters, { folder = "", stdio = "inherit" } = {}) {
  const { status, error, stdout } = spawnSync(command, parameters, { cwd: join(root, folder), stdio, maxBuffer: Infinity });
  if (error !== undefined || status !== 0) throw new Error(`${command} ${parameters.join(" ")} failed.`);
  return stdout;
}

function passes(command, ...parameters) {
  return spawnSync(command, parameters, { cwd: root, stdio: "inherit" }).status === 0;
}

function requireCleanTreeAndTools() {
  const changes = execFileSync("git", ["status", "--porcelain"], { cwd: root, encoding: "utf8" });
  if (changes !== "") throw new Error(`Commit or remove these changes first:\n${changes}`);
  run("cargo", ["--version"], { stdio: "ignore" });
  run("pnpm", ["--version"], { folder: "client", stdio: "ignore" });
  run("python3", ["-c", "import sys, tomllib"], { stdio: "ignore" });
  for (const folder of ["client/node_modules", "client/dist"]) {
    if (!existsSync(join(root, folder))) throw new Error(`${folder} is missing. Run pnpm install and pnpm run build in client/.`);
  }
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
  const [, , version] = versionOfWorkspace.exec(readFileSync(manifest, "utf8")) ?? [];
  const next = raised(version, argument, new Date().getUTCFullYear());
  console.log(`Raising the version from ${version} to ${next}.`);
  run("git", ["fetch", "--tags", "origin"]);
  if (!passes(process.execPath, ".github/scripts/release-predecessor.mjs", "all", next, "HEAD")) return false;
  try {
    writeVersion(next);
  } catch (error) {
    throw new Error(`${error.message}\nTake the edits back with:\ngit restore :/ && git clean -d --force -- :/client/src/api/generated`);
  }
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
