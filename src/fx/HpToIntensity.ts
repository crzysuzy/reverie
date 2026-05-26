/**
 * Maps player HP fraction (0..1) to filter intensity (0..1).
 * Zero above 50% HP; linear ramp 0→1 from 50% down to 0%.
 */
export function hpToIntensity(hpFraction: number): number {
  const clamped = Math.max(0, Math.min(1, hpFraction));
  if (clamped >= 0.5) return 0;
  return (0.5 - clamped) / 0.5;
}
