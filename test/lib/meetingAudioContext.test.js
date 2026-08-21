const test = require("node:test");
const assert = require("node:assert/strict");
const { shouldResumeMeetingAudioContext } = require("../../src/lib/meetingAudioContext.ts");

test("a suspended capture context is resumed while recording", () => {
  assert.equal(shouldResumeMeetingAudioContext("suspended", true), true);
  assert.equal(shouldResumeMeetingAudioContext("interrupted", true), true);
});

test("running or closed contexts are left alone", () => {
  assert.equal(shouldResumeMeetingAudioContext("running", true), false);
  assert.equal(shouldResumeMeetingAudioContext("closed", true), false);
});

test("contexts are not resumed after recording stops", () => {
  assert.equal(shouldResumeMeetingAudioContext("suspended", false), false);
});
