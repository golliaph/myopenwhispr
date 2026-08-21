const test = require("node:test");
const assert = require("node:assert/strict");
const {
  isCurrentMeetingLocalGeneration,
  hasPendingMeetingLocalPcm,
  drainMeetingLocalChunks,
} = require("../../src/helpers/meetingLocalChunkDrain");

test("a chunk from a previous meeting generation is stale", () => {
  assert.equal(isCurrentMeetingLocalGeneration(2, 2), true);
  assert.equal(isCurrentMeetingLocalGeneration(3, 2), false);
});

test("pending PCM is detected on either meeting channel", () => {
  assert.equal(hasPendingMeetingLocalPcm({ mic: [], system: [] }), false);
  assert.equal(hasPendingMeetingLocalPcm({ mic: [Buffer.alloc(2)], system: [] }), true);
  assert.equal(hasPendingMeetingLocalPcm({ mic: [], system: [Buffer.alloc(2)] }), true);
});

test("drain waits for in-flight work then transcribes leftover clips", async () => {
  const order = [];
  let pending = true;
  let inFlightDone;
  const inFlight = new Promise((resolve) => {
    inFlightDone = resolve;
  });

  const draining = drainMeetingLocalChunks({
    waitInFlight: async () => {
      order.push("wait");
      await inFlight;
      order.push("in-flight-done");
    },
    hasPendingPcm: () => pending,
    transcribeAll: async () => {
      order.push("transcribe");
      pending = false;
    },
  });

  await Promise.resolve();
  assert.deepEqual(order, ["wait"]);
  inFlightDone();
  await draining;
  assert.deepEqual(order, ["wait", "in-flight-done", "transcribe"]);
});

test("drain does not transcribe when the 5s buffer is already empty", async () => {
  let transcribeCount = 0;
  await drainMeetingLocalChunks({
    waitInFlight: async () => {},
    hasPendingPcm: () => false,
    transcribeAll: async () => {
      transcribeCount += 1;
    },
  });
  assert.equal(transcribeCount, 0);
});
