import { execFileSync } from "node:child_process";
import { compare, highestStable, parse } from "./semver.mjs";

const RECORD = "nix/previous-release.json";
const REFERENCE = "docs/operating/configuration.md";
const COLUMNS = ["Table", "Key", "Variable", "Required", "Default"];

class Refusal extends Error {}

function git(...parameters) {
  return execFileSync("git", parameters, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
}

function commitOf(tag) {
  try {
    return git("rev-parse", "--verify", "--quiet", `refs/tags/${tag}^{commit}`);
  } catch {
    return undefined;
  }
}

function versionIn(manifest, table) {
  const header = new RegExp(`^${table.replaceAll(".", "\\.")}\\][ \\t]*(#[^\\n]*)?\\r?\\n`);
  const section = manifest.split(/^\[/m).find((part) => header.test(part)) ?? "";
  return /^version = "([^"]+)"[ \t]*(?:#.*)?\r?$/m.exec(section)?.[1];
}

function versionAt(commit) {
  const manifest = git("show", `${commit}:server/Cargo.toml`);
  const version = versionIn(manifest, "workspace.package") ?? versionIn(manifest, "package");
  if (version === undefined) throw new Error(`server/Cargo.toml of ${commit} names no version`);
  return version;
}

function problemOfMigrations(version, commit) {
  const { core } = parse(version);
  if (core[2] === 0n) return undefined;
  const first = `v${core[0]}.${core[1]}.0`;
  const firstCommit = commitOf(first);
  if (firstCommit === undefined) {
    return `${version} is a patch release, but the tag ${first} of the first release of its minor version does not exist.`;
  }
  const changed = git("diff", "--name-only", "--no-renames", firstCommit, commit, "--", ":(glob)server/migrations/*");
  if (changed === "") return undefined;
  return `${version} is a patch release, but its migrations differ from those of ${first}:\n${changed}\nThe next release has to raise the minor version.`;
}

function stableBefore(version, tags) {
  return git("tag", "--list", "--no-column", tags)
    .split("\n")
    .map((tag) => tag.slice(1))
    .filter((candidate) => highestStable([candidate]) !== undefined && compare(candidate, version) < 0);
}

function newestStableBefore(version, tags) {
  return highestStable(stableBefore(version, tags));
}

function problemOfReleasedMigrations(version, commit) {
  const changes = stableBefore(version, "v*")
    .map((earlier) => [earlier, git("diff", "--name-only", "--no-renames", "--diff-filter=a", `v${earlier}`, commit, "--", ":(glob)server/migrations/*")])
    .filter(([, changed]) => changed !== "")
    .map(([earlier, changed]) => `${version} changes or lacks migrations that v${earlier} holds:\n${changed}`);
  if (changes.length === 0) return undefined;
  return `${changes.join("\n")}\nA released migration stays as it is in every later release. If one of these tags was refused and has no public release, delete it.`;
}

function cellsOf(line) {
  return line
    .trim()
    .replace(/^\|/, "")
    .replace(/(?<!\\)\|$/, "")
    .split(/(?<!\\)\|/)
    .map((cell) => cell.trim());
}

function settingsAt(reference, side) {
  const content = git("ls-tree", reference, "--", REFERENCE) === "" ? "" : git("show", `${reference}:${REFERENCE}`);
  const [, section = ""] = content.split(/^## Settings[ \t]*\r?$/m);
  const [header = "", , ...rows] = section.split(/^## /m)[0].split(/\r?\n/).filter((line) => line.startsWith("|"));
  const names = cellsOf(header);
  const missing = COLUMNS.filter((column) => !names.includes(column));
  if (rows.length === 0) throw new Refusal(`${REFERENCE} of ${side} holds no row of settings under "## Settings".`);
  if (missing.length > 0) throw new Refusal(`The table of settings in ${REFERENCE} of ${side} lacks the column ${missing.join(", ")}.`);
  return new Map(
    rows.map((row) => {
      const cells = cellsOf(row);
      if (cells.length < names.length) throw new Refusal(`A row of the table of settings in ${REFERENCE} of ${side} lacks a cell: ${row}`);
      const setting = Object.fromEntries(COLUMNS.map((column) => [column, cells[names.indexOf(column)].replaceAll("`", "")]));
      return [`${setting.Table}.${setting.Key}`, setting];
    }),
  );
}

function warn(message) {
  console.log(`::warning title=Setting of a patch release::${message.replaceAll("%", "%25")}`);
}

function refusalsOfSetting(name, before, after, earlier, warn) {
  if (after === undefined) return [`${name} of ${earlier} is missing.`];
  const refusals = ["Variable", "Default"]
    .filter((column) => before[column] !== after[column])
    .map((column) => `${name} has the ${column.toLowerCase()} "${after[column]}", but "${before[column]}" in ${earlier}.`);
  const noLongerOptional = before.Required === "no" && after.Required !== "no";
  const nowAlwaysRequired = before.Required !== "yes" && after.Required === "yes";
  if (noLongerOptional || nowAlwaysRequired) {
    refusals.push(`${name} is required "${after.Required}", but "${before.Required}" in ${earlier}.`);
  } else if (before.Required !== after.Required && !["yes", "no"].includes(after.Required)) {
    warn(`${name} has another condition than in ${earlier}, so check that no instance has to set it now.`);
  }
  return refusals;
}

function refusalsOfNewSetting(name, { Required }, warn) {
  if (Required === "yes") return [`${name} is new and required.`];
  if (Required !== "no") warn(`${name} is new and required ${Required}, so check that no instance has to set it now.`);
  return [];
}

function refusalsAgainst(earlier, after, warn) {
  const before = settingsAt(earlier, earlier);
  return [
    ...[...before].flatMap(([name, setting]) => refusalsOfSetting(name, setting, after.get(name), earlier, warn)),
    ...[...after].filter(([name]) => !before.has(name)).flatMap(([name, setting]) => refusalsOfNewSetting(name, setting, warn)),
  ];
}

function problemOfSettings(version, commit) {
  const after = settingsAt(commit, commit);
  const { core } = parse(version);
  if (core[2] === 0n) return undefined;
  const first = `v${core[0]}.${core[1]}.0`;
  if (commitOf(first) === undefined) {
    return `${version} is a patch release, but the tag ${first} of the first release of its minor version does not exist.`;
  }
  const earlier = stableBefore(version, `v${core[0]}.${core[1]}.*`);
  const newest = highestStable(earlier);
  const refusals = [...new Set(earlier.flatMap((release) => refusalsAgainst(`v${release}`, after, release === newest ? warn : () => {})))];
  if (refusals.length === 0) return undefined;
  return `${version} is a patch release, but its settings differ from those of an earlier release of its minor version:\n${refusals.join("\n")}\nThe next release has to be a minor release. If one of these tags was refused and has no public release, delete it.`;
}

function recordIn(commit) {
  if (git("ls-tree", commit, "--", RECORD) === "") return undefined;
  return JSON.parse(git("show", `${commit}:${RECORD}`));
}

function problemOfTests(version, commit) {
  const newest = newestStableBefore(version, "v*.*.0");
  if (newest === undefined) return undefined;
  const tag = `v${newest}`;
  const expected = commitOf(tag);
  const record = recordIn(commit);
  if (record?.tag === tag && record.commit === expected) return undefined;
  const found = record === undefined ? "is missing" : `names ${record.tag} with the commit ${record.commit}`;
  return `The checks of ${commit} have to run the tests of ${tag}, but ${RECORD} ${found}. Set it to ${JSON.stringify({ tag, commit: expected })} before a commit raises the version. If main already holds the raise to ${version}, set the file and raise the version to the next minor release in one pull request.`;
}

function problemOfVersion(version, commit) {
  return (
    problemOfMigrations(version, commit) ??
    problemOfReleasedMigrations(version, commit) ??
    problemOfSettings(version, commit) ??
    problemOfTests(version, commit)
  );
}

function problemOfRaise(base, commit) {
  const version = versionAt(commit);
  if (compare(version, versionAt(base)) <= 0) return undefined;
  return problemOfVersion(version, commit);
}

const problems = { migrations: problemOfMigrations, released: problemOfReleasedMigrations, settings: problemOfSettings, tests: problemOfTests, all: problemOfVersion, raise: problemOfRaise };
const [command, reference, commit, ...rest] = process.argv.slice(2);
if (!Object.hasOwn(problems, command ?? "") || commit === undefined || rest.length > 0) {
  console.error("Usage: release-predecessor.mjs migrations|released|settings|tests|all <version that the commit becomes> <commit> | release-predecessor.mjs raise <base> <commit>");
  process.exit(2);
}
try {
  const problem = problems[command](reference, commit);
  if (problem !== undefined) {
    console.error(problem);
    process.exitCode = 1;
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = error instanceof Refusal ? 1 : 2;
}
