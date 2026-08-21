const test = require("node:test");
const assert = require("node:assert/strict");
const {
  shouldKeepPersonalNotesViewMounted,
} = require("../../src/lib/personalNotesViewKeepAlive.ts");

test("notes view is not kept mounted until it is opened or a recording starts", () => {
  assert.equal(
    shouldKeepPersonalNotesViewMounted({
      activeViewIsNotes: false,
      isRecording: false,
    }),
    false
  );
});

test("opening notes mounts the view", () => {
  assert.equal(
    shouldKeepPersonalNotesViewMounted({
      activeViewIsNotes: true,
      isRecording: false,
    }),
    true
  );
});

test("leaving notes during a recording keeps the view mounted", () => {
  assert.equal(
    shouldKeepPersonalNotesViewMounted({
      activeViewIsNotes: false,
      isRecording: true,
    }),
    true
  );
});

test("stopping a recording while on another view allows notes to unmount", () => {
  assert.equal(
    shouldKeepPersonalNotesViewMounted({
      activeViewIsNotes: false,
      isRecording: false,
    }),
    false
  );
});
