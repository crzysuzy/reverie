export type BossPhase = 'awakening' | 'reaching' | 'unraveling';

/**
 * Maps a boss HP fraction (0..1) to its current phase.
 * - awakening: hp >= 0.67
 * - reaching:  0.34 <= hp < 0.67
 * - unraveling: hp < 0.34
 */
export function phaseForHpFraction(fraction: number): BossPhase {
  if (fraction >= 0.67) return 'awakening';
  if (fraction >= 0.34) return 'reaching';
  return 'unraveling';
}

/** Returns N evenly-spaced angles around a circle plus an offset (radians). */
export function radialBurstAngles(count: number, offset: number): number[] {
  if (count <= 0) return [];
  const angles: number[] = [];
  for (let i = 0; i < count; i++) {
    angles.push(offset + (i * Math.PI * 2) / count);
  }
  return angles;
}

const TWO_PI = Math.PI * 2;

/** Advance a spiral firing angle, wrapping to [0, 2*pi). */
export function spiralNextAngle(prev: number, step: number): number {
  let next = prev + step;
  if (next >= TWO_PI) next -= TWO_PI;
  if (next < 0) next += TWO_PI;
  return next;
}
