const test = require("node:test");
const assert = require("node:assert/strict");

const load = () => import("../../src/utils/version.ts");

test("recognizes only canonical three-part app versions", async () => {
  const { isCanonicalAppVersion } = await load();

  for (const version of ["0.0.0", "1.8.1", "24.10.300"]) {
    assert.equal(isCanonicalAppVersion(version), true, version);
  }
  for (const version of ["1.8", "1.8.1.0", "01.8.1", "1.8.1-beta.1", "required", "1.x.1"]) {
    assert.equal(isCanonicalAppVersion(version), false, version);
  }
});

test("an invalid installed version never satisfies a valid minimum", async () => {
  const { compareAppVersions } = await load();

  assert.equal(compareAppVersions("required", "1.8.1"), -1);
  assert.equal(compareAppVersions("1.8", "1.8.1"), -1);
  assert.equal(compareAppVersions("1.9.0", "1.8.1"), 1);
});

test("fork and prerelease builds compare as their upstream x.y.z core", async () => {
  const { compareAppVersions, toCanonicalAppVersion } = await load();

  assert.equal(toCanonicalAppVersion("1.8.3-dk.3"), "1.8.3");
  assert.equal(toCanonicalAppVersion("1.8.1-beta.1"), "1.8.1");
  assert.equal(toCanonicalAppVersion("1.8.3+local"), "1.8.3");
  assert.equal(toCanonicalAppVersion("1.8"), null);
  assert.equal(compareAppVersions("1.8.3-dk.3", "1.8.3"), 0);
  assert.equal(compareAppVersions("1.8.3-dk.3", "1.8.2"), 1);
  assert.equal(compareAppVersions("1.8.3-dk.3", "1.9.0"), -1);
});

test("keeps renderer and main-process validation behavior aligned", async () => {
  const { isCanonicalAppVersion, toCanonicalAppVersion } = await load();
  const mainVersion = require("../../src/helpers/appVersion.js");
  const versions = [
    undefined,
    null,
    1,
    "",
    "0.0.0",
    "1.8.1",
    "24.10.300",
    "1.8",
    "1.8.1.0",
    "01.8.1",
    "1.8.1-beta.1",
    "1.8.3-dk.3",
    "required",
    "1.x.1",
  ];

  for (const version of versions) {
    assert.equal(
      isCanonicalAppVersion(version),
      mainVersion.isCanonicalAppVersion(version),
      String(version)
    );
    assert.equal(
      toCanonicalAppVersion(version),
      mainVersion.toCanonicalAppVersion(version),
      `canonical:${String(version)}`
    );
  }
});
