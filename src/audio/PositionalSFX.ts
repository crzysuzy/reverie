import { Audio, PlayOptions } from './AudioManager';

/**
 * Stereo pan in [-1, +1] from a horizontal world offset.
 * worldX exactly `halfWidth` right of playerX returns +1; left returns -1; equal returns 0.
 * Beyond ±halfWidth, clamps.
 */
export function panFromOffset(worldX: number, playerX: number, halfWidth: number): number {
  if (halfWidth <= 0) return 0;
  const delta = worldX - playerX;
  const raw = delta / halfWidth;
  if (raw <= -1) return -1;
  if (raw >= 1) return 1;
  return raw;
}

/** Play a sound panned by its world-x relative to the player. */
export function playPositional(
  id: string,
  worldX: number,
  playerX: number,
  halfWidth: number,
  opts: PlayOptions = {},
): void {
  Audio.play(id, { ...opts, pan: panFromOffset(worldX, playerX, halfWidth) });
}
