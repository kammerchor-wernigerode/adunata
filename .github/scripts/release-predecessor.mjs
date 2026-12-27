import { execFileSync } from "node:child_process";
import { compare, highestStable, parse } from "./semver.mjs";

const RECORD = "nix/previous-release.json";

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

function versionAt(commit) {
  const manifest = git("show", `${commit}:server/Cargo.toml`);
  const section = manifest.split(/^\[/m).find((part) => /^package\][ \t]*(#[^\n]*)?\r?\n/.test(part)) ?? "";
  const [, version] = /^version = "([^"]+)"\r?$/m.exec(section) ?? [];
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

function newestStableBefore(version, tags) {
  const earlier = git("tag", "--list", tags)
    .split("\n")
    .map((tag) => tag.slice(1))
    .filter((candidate) => highestStable([candidate]) !== undefined && compare(candidate, version) < 0);
  return highestStable(earlier);
}

function problemOfReleasedMigrations(version, commit) {
  const newest = newestStableBefore(version, "v*");
  if (newest === undefined) return undefined;
  const changed = git("diff", "--name-only", "--no-renames", "--diff-filter=a", `v${newest}`, commit, "--", ":(glob)server/migrations/*");
  if (changed === "") return undefined;
  return `${version} changes or lacks migrations that v${newest} holds:\n${changed}\nA released migration stays as it is in every later release.`;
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

function problemOfRaise(base, commit) {
  const version = versionAt(commit);
  if (compare(version, versionAt(base)) <= 0) return undefined;
  return (
    problemOfMigrations(version, commit) ??
    problemOfReleasedMigrations(version, commit) ??
    problemOfTests(version, commit)
  );
}

const problems = { migrations: problemOfMigrations, released: problemOfReleasedMigrations, tests: problemOfTests, raise: problemOfRaise };
const [command, reference, commit, ...rest] = process.argv.slice(2);
if (!Object.hasOwn(problems, command ?? "") || commit === undefined || rest.length > 0) {
  console.error("Usage: release-predecessor.mjs migrations|released|tests <version that the commit becomes> <commit> | release-predecessor.mjs raise <base> <commit>");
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
  process.exitCode = 2;
}
