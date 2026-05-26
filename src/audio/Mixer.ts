/**
 * Pure audio mixing math. No Howler/Audio dependency — purely numeric.
 * Tested in tests/audio/Mixer.test.ts.
 */

export function linearToGain(slider: number): number {
  if (slider <= 0) return 0;
  if (slider >= 1) return 1;
  return slider;
}

/**
 * Returns a 0..1 gain envelope for a "duck" — momentary volume drop after an impact.
 * Envelope shape: instant drop to `floor` at t=0, then linear ramp back to 1.0 at t=duration.
 * Outside the window returns 1.0.
 */
export function applyDuckingEnvelope(
  elapsed: number,
  duration: number,
  floor: number,
): number {
  if (elapsed < 0 || elapsed >= duration) return 1;
  const t = elapsed / duration;
  return floor + (1 - floor) * t;
}

export function masterMix(master: number, channel: number, perSound: number): number {
  const product = master * channel * perSound;
  if (product <= 0) return 0;
  if (product >= 1) return 1;
  return product;
}
