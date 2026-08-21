const test = require("node:test");
const assert = require("node:assert/strict");
const { elapsedRecordingSeconds } = require("../../src/lib/recordingElapsed.ts");

test("elapsed seconds are zero without a start timestamp", () => {
  assert.equal(elapsedRecordingSeconds(null, 1_000), 0);
  assert.equal(elapsedRecordingSeconds(undefined, 1_000), 0);
});

test("elapsed seconds survive a remount by using the original start time", () => {
  assert.equal(elapsedRecordingSeconds(1_000, 6_500), 5);
});

test("elapsed seconds never go negative", () => {
  assert.equal(elapsedRecordingSeconds(5_000, 1_000), 0);
});
