const test = require("node:test");
const assert = require("node:assert/strict");
const { createRendererServer, installBrowserGlobals } = require("../lib/rendererTestHarness");

// A stop keeps its segment listeners attached past the stop IPC so the final
// flush still lands in the store. That flush can outlive the session: the user
// can start the next meeting while the previous stop is still awaiting main.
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

test("a restart during a pending stop keeps the new session's listeners and state", async (t) => {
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
  // A failed assertion must not leave the transcript persist interval running,
  // or the test runner never exits.
  t.after(async () => {
    const trailingStop = stopRecording();
    await harness.releaseStop({ required: false });
    await trailingStop;
  });

  assert.equal(await startRecording({ noteId: 1, noteTitle: "First", folderId: null }), true);
  const firstHandler = harness.segmentHandlers.at(-1);
  emitFinal(firstHandler, "first meeting");

  const pendingStop = stopRecording();
  assert.equal(await startRecording({ noteId: 2, noteTitle: "Second", folderId: null }), true);
  const secondHandler = harness.segmentHandlers.at(-1);
  assert.notEqual(secondHandler, firstHandler);
  emitFinal(secondHandler, "second meeting");

  emitFinal(firstHandler, "late tail from the first meeting");

  await harness.releaseStop();
  await pendingStop;

  const state = useMeetingRecordingStore.getState();
  assert.equal(state.recordingNoteId, 2);
  assert.equal(state.isRecording, true, "the restarted session must survive the previous stop");
  assert.deepEqual(
    state.segments.map((segment) => segment.text),
    ["second meeting"],
    "neither the previous session's tail nor its stop transcript may leak into the new session"
  );
  assert.equal(state.transcript.includes("stopped transcript"), false);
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
    harness.noteWrites,
    [],
    "a superseded stop must not persist over the new session's note"
  );

  const finalStop = stopRecording();
  await harness.releaseStop();
  await finalStop;
  assert.deepEqual(
    harness.noteWrites.map((write) => write.noteId),
    [2],
    "the owning stop still persists its transcript"
  );
});
