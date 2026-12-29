import { readFileSync, realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";

const exceptionsFile = new URL("../audit-exceptions.json", import.meta.url);
const severities = new Set(["info", "low", "moderate", "high", "critical"]);
const failingSeverities = new Set(["high", "critical"]);
const staleExceptionsFail = process.env.GITHUB_EVENT_NAME !== "pull_request";

function readReport(path) {
  let report;
  try {
    report = JSON.parse(readFileSync(path, "utf8"));
  } catch (error) {
    throw new Error(`pnpm audit wrote no JSON report to ${path}: ${error.message}`, { cause: error });
  }
  if (report.error) {
    throw new Error(`pnpm audit failed: ${JSON.stringify(report.error)}`);
  }
  if (typeof report.advisories !== "object" || report.advisories === null) {
    throw new Error("pnpm audit reported no object advisories");
  }
  return report;
}

/** Returns each advisory once with the packages it affects. Fails on an entry that misses the fields the check relies on. */
function advisories(report) {
  const byId = new Map();
  for (const advisory of Object.values(report.advisories)) {
    const id = advisory.github_advisory_id;
    if (typeof id !== "string" || !id.startsWith("GHSA-")) {
      throw new Error(`pnpm audit reported an advisory without a GHSA ID: ${JSON.stringify(advisory)}`);
    }
    if (!severities.has(advisory.severity)) {
      throw new Error(`pnpm audit reported ${id} with the unknown severity ${JSON.stringify(advisory.severity)}`);
    }
    const known = byId.get(id) ?? { id, severity: advisory.severity, title: advisory.title, packages: new Set() };
    known.packages.add(advisory.module_name);
    byId.set(id, known);
  }
  return [...byId.values()];
}

function malformedExceptions(exceptions) {
  return exceptions
    .filter((exception) => typeof exception.reason !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(exception.expires ?? ""))
    .map((exception) => `exception for ${exception.id} needs a reason and an expiry date as YYYY-MM-DD`);
}

function problems(found, exceptions, today) {
  const excepted = new Map(exceptions.map((exception) => [exception.id, exception]));
  const unexcepted = found
    .filter((advisory) => failingSeverities.has(advisory.severity) && !excepted.has(advisory.id))
    .map((advisory) => `${advisory.id} (${advisory.severity}) in ${[...advisory.packages].join(", ")}: ${advisory.title}`);
  const expired = exceptions
    .filter((exception) => exception.expires < today)
    .map((exception) => `exception for ${exception.id} expired on ${exception.expires}`);
  return [...malformedExceptions(exceptions), ...unexcepted, ...expired];
}

function staleExceptions(found, exceptions) {
  const matching = new Set(matchingExceptions(found, exceptions));
  return exceptions
    .filter((exception) => !matching.has(exception))
    .map((exception) => `exception for ${exception.id} matches no advisory, remove it from audit-exceptions.json`);
}

function matchingExceptions(found, exceptions) {
  const ids = new Set(found.map((advisory) => advisory.id));
  return exceptions.filter((exception) => ids.has(exception.id));
}

export function judge(found, listed, today, mode) {
  const exceptions = mode === "--release" ? matchingExceptions(found, listed) : listed;
  return { failures: problems(found, exceptions, today), stale: staleExceptions(found, exceptions) };
}

function check(path, mode) {
  const found = advisories(readReport(path));
  const listed = JSON.parse(readFileSync(exceptionsFile, "utf8"));
  const { failures, stale } = judge(found, listed, new Date().toISOString().slice(0, 10), mode);

  for (const advisory of found.filter((candidate) => !failingSeverities.has(candidate.severity))) {
    console.log(`${advisory.id} (${advisory.severity}) in ${[...advisory.packages].join(", ")}: ${advisory.title}`);
  }
  if (staleExceptionsFail) {
    failures.push(...stale);
  } else {
    stale.forEach((message) => console.warn(`warning: ${message}`));
  }
  if (failures.length > 0) {
    console.error(failures.join("\n"));
    process.exitCode = 1;
    return;
  }
  console.log("advisories ok");
}

if (realpathSync(fileURLToPath(import.meta.url)) === realpathSync(process.argv[1])) {
  check(process.argv[2], process.argv[3]);
}
