import assert from "node:assert/strict";
import { test } from "node:test";
import { raised } from "./release-raise.mjs";

test("minor, patch and an explicit version raise as the guide says", () => {
  for (const [version, argument, year, expected] of [
    ["2027.3.1", "minor", 2028, "2028.0.0"],
    ["2027.3.1", "minor", 2027, "2027.4.0"],
    ["2028.0.0", "minor", 2027, "2028.1.0"],
    ["2027.3.1", "patch", 2027, "2027.3.2"],
    ["2027.3.0", "patch", 2028, "2027.3.1"],
    ["0.0.0", "minor", 2027, "2027.0.0"],
    ["2027.3.0", "2027.4.0", 2027, "2027.4.0"],
    ["0.0.0", "2027.0.0-rc.1", 2027, "2027.0.0-rc.1"],
    ["2027.4.0-rc.1", "2027.4.0", 2028, "2027.4.0"],
    ["2027.3.0", "2028.0.0", 2027, "2028.0.0"],
    ["2027.3.0", "2029.0.0", 2029, "2029.0.0"],
  ]) {
    assert.equal(raised(version, argument, year), expected, `${argument} of ${version} in ${year}`);
  }
});

test("a raise that nobody could take back or that nobody decided is refused", () => {
  for (const [version, argument, refusal] of [
    ["2027.4.0-rc.1", "minor", /is a pre-release/],
    ["2027.4.0-rc.1", "patch", /is a pre-release/],
    ["2027.4.0", "2027.4.0", /not higher/],
    ["2027.4.0", "2027.4.0-rc.1", /not higher/],
    ["2027.4.0", "2072.0.0", /neither the year/],
    ["2025.4.0", "2026.0.0", /neither the year/],
    ["2027.4.0", "major", /no version/],
    ["2027.4.0", "v2027.5.0", /no version/],
  ]) {
    assert.throws(() => raised(version, argument, 2027), refusal, `${argument} of ${version}`);
  }
});
