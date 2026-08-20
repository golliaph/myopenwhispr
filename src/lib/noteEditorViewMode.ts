export type MeetingViewMode = "raw" | "transcript" | "enhanced";

export interface NoteViewModeAvailability {
  hasTranscript: boolean;
  hasEnhancement: boolean;
  isRecording?: boolean;
}

const rememberedViewModes = new Map<number, MeetingViewMode>();

export function rememberNoteViewMode(noteId: number, mode: MeetingViewMode): void {
  rememberedViewModes.set(noteId, mode);
}

export function clearRememberedNoteViewModes(): void {
  rememberedViewModes.clear();
}

export function resolveNoteViewMode(
  preferred: MeetingViewMode | undefined,
  availability: NoteViewModeAvailability
): MeetingViewMode {
  const transcriptAvailable = availability.hasTranscript || !!availability.isRecording;
  if (preferred === "transcript" && transcriptAvailable) return "transcript";
  if (preferred === "enhanced" && availability.hasEnhancement) return "enhanced";
  return "raw";
}

export function restoreNoteViewMode(
  noteId: number,
  availability: NoteViewModeAvailability
): MeetingViewMode {
  return resolveNoteViewMode(rememberedViewModes.get(noteId), availability);
}
