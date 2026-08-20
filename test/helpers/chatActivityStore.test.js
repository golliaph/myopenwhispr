const test = require("node:test");
const assert = require("node:assert/strict");

const load = () => import("../../src/stores/chatActivityStore.ts");

test("chat agent busy covers in-flight reply states", async () => {
  const { isChatAgentBusy } = await load();
  assert.equal(isChatAgentBusy("idle"), false);
  assert.equal(isChatAgentBusy("thinking"), true);
  assert.equal(isChatAgentBusy("streaming"), true);
  assert.equal(isChatAgentBusy("tool-executing"), true);
});
