export const SCAN_PROGRESS_RAMP_MS = 3000;
export const SCAN_PROGRESS_HOLD = 0.9;
export const SCAN_COMPLETE_MS = 250;

export function easeOutCubic(t: number): number {
  const x = Math.min(1, Math.max(0, t));
  return 1 - (1 - x) ** 3;
}

export function scanProgressDuringIdentify(
  elapsedMs: number,
  rampMs: number = SCAN_PROGRESS_RAMP_MS,
  hold: number = SCAN_PROGRESS_HOLD,
): number {
  if (elapsedMs <= 0) return 0;
  if (elapsedMs >= rampMs) return hold;
  return hold * easeOutCubic(elapsedMs / rampMs);
}

export function scanProgressDuringComplete(
  startProgress: number,
  elapsedMs: number,
  completeMs: number = SCAN_COMPLETE_MS,
): number {
  const start = Math.min(1, Math.max(0, startProgress));
  if (elapsedMs <= 0) return start;
  if (elapsedMs >= completeMs) return 1;
  const t = easeOutCubic(elapsedMs / completeMs);
  return start + (1 - start) * t;
}
