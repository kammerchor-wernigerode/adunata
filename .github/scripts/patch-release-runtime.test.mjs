import assert from "node:assert/strict";
import { test } from "node:test";
import { outdatedPackages } from "./patch-release-runtime.mjs";

function sbom(...urls) {
  return {
    components: urls.map((purl) => {
      const [name, version] = purl.slice(purl.indexOf("/") + 1).split("@");
      return { name, version, purl };
    }),
  };
}

test("accepts a release whose runtime has the versions of nightly", () => {
  const release = sbom("pkg:nix/glibc@2.44-79", "pkg:nix/gcc@15.2.0");
  assert.deepEqual(outdatedPackages("amd64", release, release), []);
});

test("reports a package that differs only in the patch suffix of nixpkgs", () => {
  assert.deepEqual(outdatedPackages("arm64", sbom("pkg:nix/glibc@2.44-79"), sbom("pkg:nix/glibc@2.44-80")), [
    "arm64: the release holds glibc 2.44-79, nightly holds 2.44-80",
  ]);
});

test("reports a package that nightly lacks and every other finding", () => {
  const release = sbom("pkg:nix/glibc@2.44-79", "pkg:nix/libidn2@2.3.8");
  assert.deepEqual(outdatedPackages("amd64", release, sbom("pkg:nix/glibc@2.44-80")), [
    "amd64: the release holds glibc 2.44-79, nightly holds 2.44-80",
    "amd64: the release holds libidn2 2.3.8, nightly lacks the package",
  ]);
});

test("ignores a package that only nightly holds", () => {
  assert.deepEqual(outdatedPackages("amd64", sbom("pkg:nix/glibc@2.44-79"), sbom("pkg:nix/glibc@2.44-79", "pkg:nix/zlib@1.3.1")), []);
});

test("ignores crates and client packages with another version", () => {
  const release = sbom("pkg:nix/glibc@2.44-79", "pkg:cargo/axum@0.8.0", "pkg:npm/react@19.0.0");
  const nightly = sbom("pkg:nix/glibc@2.44-79", "pkg:cargo/axum@0.8.1", "pkg:npm/react@19.0.1");
  assert.deepEqual(outdatedPackages("amd64", release, nightly), []);
});

test("refuses an SBOM without a package of the runtime", () => {
  const runtime = sbom("pkg:nix/glibc@2.44-79");
  const crates = sbom("pkg:cargo/axum@0.8.0");
  assert.throws(() => outdatedPackages("amd64", crates, runtime), /the release for amd64 holds no package/);
  assert.throws(() => outdatedPackages("amd64", runtime, crates), /nightly for amd64 holds no package/);
  assert.throws(() => outdatedPackages("amd64", runtime, null), /nightly for amd64 holds no package/);
});
