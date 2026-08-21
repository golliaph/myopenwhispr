/** Elapsed recording time from a store timestamp so remounts don't reset the timer. */
export function elapsedRecordingSeconds(startedAt: number | null | undefined, now: number): number {
  if (startedAt == null || !Number.isFinite(startedAt) || now < startedAt) return 0;
  return Math.floor((now - startedAt) / 1000);
}
