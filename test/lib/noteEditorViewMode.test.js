const test = require("node:test");
const assert = require("node:assert/strict");

const load = () => import("../../src/lib/noteEditorViewMode.ts");

const allAvailable = {
  hasTranscript: true,
  hasEnhancement: true,
  isRecording: false,
};

test("defaults to notes when nothing is remembered", async () => {
  const { clearRememberedNoteViewModes, restoreNoteViewMode } = await load();
  clearRememberedNoteViewModes();

  assert.equal(restoreNoteViewMode(1, allAvailable), "raw");
});

test("restores the tab that was selected before leaving the note", async () => {
  const { clearRememberedNoteViewModes, rememberNoteViewMode, restoreNoteViewMode } = await load();
  clearRememberedNoteViewModes();

  rememberNoteViewMode(12, "enhanced");
  assert.equal(restoreNoteViewMode(12, allAvailable), "enhanced");
  assert.equal(restoreNoteViewMode(13, allAvailable), "raw");
});

test("falls back to notes when the remembered tab is no longer available", async () => {
  const { clearRememberedNoteViewModes, rememberNoteViewMode, restoreNoteViewMode } = await load();
  clearRememberedNoteViewModes();

  rememberNoteViewMode(4, "transcript");
  assert.equal(
    restoreNoteViewMode(4, { hasTranscript: false, hasEnhancement: true }),
    "raw"
  );

  rememberNoteViewMode(4, "enhanced");
  assert.equal(
    restoreNoteViewMode(4, { hasTranscript: true, hasEnhancement: false }),
    "raw"
  );
});

test("keeps transcript selected while a meeting is still recording", async () => {
  const {
    clearRememberedNoteViewModes,
    rememberNoteViewMode,
    resolveNoteViewMode,
    restoreNoteViewMode,
  } = await load();
  clearRememberedNoteViewModes();

  rememberNoteViewMode(8, "transcript");
  assert.equal(
    restoreNoteViewMode(8, { hasTranscript: false, hasEnhancement: false, isRecording: true }),
    "transcript"
  );
  assert.equal(
    resolveNoteViewMode("transcript", {
      hasTranscript: false,
      hasEnhancement: false,
      isRecording: false,
    }),
    "raw"
  );
});
