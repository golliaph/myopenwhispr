const test = require("node:test");
const assert = require("node:assert/strict");
const { shouldKeepChatViewMounted } = require("../../src/lib/chatViewKeepAlive.ts");

test("chat view is not mounted until the user first opens it", () => {
  assert.equal(
    shouldKeepChatViewMounted({
      hasMounted: false,
      activeViewIsChat: false,
      agentAllowed: true,
    }),
    false
  );
});

test("opening chat mounts the view", () => {
  assert.equal(
    shouldKeepChatViewMounted({
      hasMounted: false,
      activeViewIsChat: true,
      agentAllowed: true,
    }),
    true
  );
});

test("leaving chat keeps the view mounted so in-flight replies survive", () => {
  assert.equal(
    shouldKeepChatViewMounted({
      hasMounted: true,
      activeViewIsChat: false,
      agentAllowed: true,
    }),
    true
  );
});

test("revoking agent access unmounts chat even after a prior visit", () => {
  assert.equal(
    shouldKeepChatViewMounted({
      hasMounted: true,
      activeViewIsChat: true,
      agentAllowed: false,
    }),
    false
  );
  assert.equal(
    shouldKeepChatViewMounted({
      hasMounted: true,
      activeViewIsChat: false,
      agentAllowed: false,
    }),
    false
  );
});
