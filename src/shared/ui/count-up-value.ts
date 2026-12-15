export const COUNT_UP_DURATION_MS = 800;

// Value shown `elapsedMs` after the start of the animation: eases out (fast, then slow) and lands exactly on the
// target, so the figure the server computed is always the one that stays on screen.
export function countUpValue(target: number, elapsedMs: number, durationMs: number = COUNT_UP_DURATION_MS): number {
  if (!Number.isFinite(target) || target <= 0 || elapsedMs >= durationMs) return target;
  if (elapsedMs <= 0) return 0;
  const progress = elapsedMs / durationMs;
  const eased = 1 - (1 - progress) ** 3;
  return Math.min(target, Math.round(target * eased));
}
