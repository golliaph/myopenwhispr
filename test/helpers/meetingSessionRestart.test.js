const test = require("node:test");
const assert = require("node:assert/strict");
const { createRendererServer, installBrowserGlobals } = require("../lib/rendererTestHarness");

// Start waits for an in-flight stop so leftover 5s custom-STT clips drain onto
// the previous note instead of leaking into the next meeting.
function createMeetingApiHarness() {
  const segmentHandlers = [];
  const removedHandlers = new Set();
  const noteWrites = [];
  const pendingStops = [];

  const electronAPI = {
    checkSystemAudioAccess: async () => ({
      granted: true,
      status: "granted",
      // "native" keeps system audio in main, so no AudioContext is built here.
      mode: "native",
      strategy: "native",
      supportsPersistentGrant: false,
      supportsPersistentPortalGrant: false,
      supportsNativeCapture: true,
      supportsOnboardingGrant: false,
      requiresRuntimeSharePrompt: false,
      restoreTokenAvailable: false,
      portalVersion: null,
    }),
    meetingTranscriptionStart: async () => ({
      success: true,
      systemAudioMode: "native",
      systemAudioStrategy: "native",
    }),
    meetingTranscriptionStop: () =>
      new Promise((resolve) => {
        pendingStops.push(() => resolve({ success: true, transcript: "stopped transcript" }));
      }),
    meetingTranscriptionSend: () => {},
    onMeetingTranscriptionSegment: (handler) => {
      segmentHandlers.push(handler);
      return () => removedHandlers.add(handler);
    },
    updateNote: async (noteId, patch) => {
      noteWrites.push({ noteId, patch });
      return { success: true };
    },
  };

  // stopRecording reaches the stop IPC a few awaits in, so wait for the call
  // instead of assuming it already happened.
  async function releaseStop({ required = true } = {}) {
    for (let attempt = 0; attempt < 200 && pendingStops.length === 0; attempt += 1) {
      await new Promise((resolve) => setTimeout(resolve, 5));
    }
    const resolve = pendingStops.shift();
    if (required) assert.ok(resolve, "the stop IPC was never called");
    resolve?.();
  }

  return { electronAPI, segmentHandlers, removedHandlers, noteWrites, releaseStop };
}

function emitFinal(handler, text) {
  handler({ text, source: "mic", type: "final", timestamp: Date.now() });
}

test("a restart waits for stop so a previous meeting's tail cannot land in the next one", async (t) => {
  const harness = createMeetingApiHarness();
  installBrowserGlobals(t, {
    window: {
      electronAPI: harness.electronAPI,
      setTimeout: (fn, ms) => setTimeout(fn, ms),
    },
  });
  const originalNavigator = Object.getOwnPropertyDescriptor(globalThis, "navigator");
  Object.defineProperty(globalThis, "navigator", {
    configurable: true,
    value: {
      mediaDevices: {
        getUserMedia: async () => {
          throw new Error("no microphone in tests");
        },
      },
    },
  });
  t.after(() => {
    if (originalNavigator) Object.defineProperty(globalThis, "navigator", originalNavigator);
    else delete globalThis.navigator;
  });

  const vite = await createRendererServer(t, {
    cachePrefix: "openwhispr-meeting-restart-test-",
  });
  const { startRecording, stopRecording, useMeetingRecordingStore } = await vite.ssrLoadModule(
    "/stores/meetingRecordingStore.ts"
  );
  t.after(async () => {
    const trailingStop = stopRecording();
    await harness.releaseStop({ required: false });
    await trailingStop;
  });

  assert.equal(await startRecording({ noteId: 1, noteTitle: "First", folderId: null }), true);
  const firstHandler = harness.segmentHandlers.at(-1);
  emitFinal(firstHandler, "first meeting");

  const pendingStop = stopRecording();
  const pendingStart = startRecording({ noteId: 2, noteTitle: "Second", folderId: null });
  await new Promise((resolve) => setTimeout(resolve, 30));
  assert.equal(
    useMeetingRecordingStore.getState().recordingNoteId,
    1,
    "the next start must wait until leftover clips from the previous stop are drained"
  );

  await harness.releaseStop();
  await pendingStop;
  assert.equal(await pendingStart, true);
  const secondHandler = harness.segmentHandlers.at(-1);
  assert.notEqual(secondHandler, firstHandler);
  emitFinal(secondHandler, "second meeting");
  emitFinal(firstHandler, "late tail from the first meeting");

  const state = useMeetingRecordingStore.getState();
  assert.equal(state.recordingNoteId, 2);
  assert.equal(state.isRecording, true);
  assert.deepEqual(
    state.segments.map((segment) => segment.text),
    ["second meeting"],
    "the previous meeting's tail must not appear in the new session"
  );
  assert.equal(
    harness.removedHandlers.has(firstHandler),
    true,
    "the stop must release its own listener"
  );
  assert.equal(
    harness.removedHandlers.has(secondHandler),
    false,
    "the stop must not release the restarted session's listener"
  );
  assert.deepEqual(
    harness.noteWrites.map((write) => write.noteId),
    [1],
    "the previous stop persists its own note before the next meeting starts"
  );

  const finalStop = stopRecording();
  await harness.releaseStop();
  await finalStop;
  assert.deepEqual(
    harness.noteWrites.map((write) => write.noteId),
    [1, 2]
  );
});
