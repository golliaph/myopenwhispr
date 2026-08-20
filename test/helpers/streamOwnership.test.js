const test = require("node:test");
const assert = require("node:assert/strict");
const { shouldAbortOwnedStream } = require("../../src/helpers/streamOwnership");

test("a forced cancel always aborts", () => {
  assert.equal(shouldAbortOwnedStream("chat-a", null), true);
  assert.equal(shouldAbortOwnedStream("chat-a", undefined), true);
  assert.equal(shouldAbortOwnedStream(null, null), true);
});

test("an instance only aborts the stream it owns", () => {
  assert.equal(shouldAbortOwnedStream("chat-a", "chat-a"), true);
  assert.equal(shouldAbortOwnedStream("chat-a", "notes-b"), false);
  assert.equal(shouldAbortOwnedStream(null, "notes-b"), false);
});
