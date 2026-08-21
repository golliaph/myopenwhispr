/**
 * Meeting capture lives in meetingRecordingStore, but the notes view still
 * owns the live editor, persist interval, and recording timer. Unmounting it
 * (Control Panel nav) resets the timer and can drop in-flight transcript.
 * Keep it mounted while Notes is showing or a recording is in progress.
 */
export function shouldKeepPersonalNotesViewMounted({
  activeViewIsNotes,
  isRecording,
}: {
  activeViewIsNotes: boolean;
  isRecording: boolean;
}): boolean {
  return activeViewIsNotes || isRecording;
}
