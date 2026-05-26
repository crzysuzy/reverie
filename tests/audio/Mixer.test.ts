import { describe, it, expect } from 'vitest';
import { linearToGain, applyDuckingEnvelope, masterMix } from '../../src/audio/Mixer';

describe('linearToGain', () => {
  it('returns 0 at slider=0', () => {
    expect(linearToGain(0)).toBe(0);
  });
  it('returns 1 at slider=1', () => {
    expect(linearToGain(1)).toBeCloseTo(1);
  });
  it('is monotonic increasing in [0,1]', () => {
    const a = linearToGain(0.25);
    const b = linearToGain(0.5);
    const c = linearToGain(0.75);
    expect(b).toBeGreaterThan(a);
    expect(c).toBeGreaterThan(b);
  });
  it('clamps below 0 to 0 and above 1 to 1', () => {
    expect(linearToGain(-0.5)).toBe(0);
    expect(linearToGain(2)).toBeCloseTo(1);
  });
});

describe('applyDuckingEnvelope', () => {
  it('returns 1.0 (no duck) outside the duck window', () => {
    expect(applyDuckingEnvelope(-0.01, 0.2, 0.4)).toBeCloseTo(1);
    expect(applyDuckingEnvelope(0.2, 0.2, 0.4)).toBeCloseTo(1);
    expect(applyDuckingEnvelope(1.0, 0.2, 0.4)).toBeCloseTo(1);
  });
  it('starts at the duck floor at t=0', () => {
    expect(applyDuckingEnvelope(0, 0.2, 0.4)).toBeCloseTo(0.4, 1);
  });
  it('ramps linearly back to 1 across the window', () => {
    const start = applyDuckingEnvelope(0, 0.2, 0.4);
    const mid = applyDuckingEnvelope(0.1, 0.2, 0.4);
    const end = applyDuckingEnvelope(0.19, 0.2, 0.4);
    expect(start).toBeCloseTo(0.4, 1);
    expect(mid).toBeGreaterThan(start);
    expect(end).toBeGreaterThan(mid);
    expect(end).toBeLessThan(1);
  });
});

describe('masterMix', () => {
  it('multiplies master x channel x per-sound', () => {
    expect(masterMix(1.0, 1.0, 1.0)).toBeCloseTo(1);
    expect(masterMix(0.5, 0.5, 1.0)).toBeCloseTo(0.25);
    expect(masterMix(0.8, 0.5, 0.5)).toBeCloseTo(0.2);
  });
  it('clamps the result to [0,1]', () => {
    expect(masterMix(2, 2, 2)).toBe(1);
    expect(masterMix(-1, 1, 1)).toBe(0);
  });
});
