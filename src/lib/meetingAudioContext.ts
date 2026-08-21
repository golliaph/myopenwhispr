/**
 * Chromium suspends AudioContext when the Control Panel loses focus or is
 * occluded. Meeting PCM worklets then stop, which drops discussion until resume.
 */
export function shouldResumeMeetingAudioContext(
  state: string | undefined,
  isRecording: boolean
): boolean {
  return isRecording && !!state && state !== "running" && state !== "closed";
}
