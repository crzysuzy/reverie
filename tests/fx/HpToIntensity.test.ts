import { describe, it, expect } from 'vitest';
import { hpToIntensity } from '../../src/fx/HpToIntensity';

describe('hpToIntensity', () => {
  it('returns 0 at full HP', () => {
    expect(hpToIntensity(1.0)).toBeCloseTo(0);
  });
  it('returns 0 at exactly 50% HP', () => {
    expect(hpToIntensity(0.5)).toBeCloseTo(0);
  });
  it('returns 0 above 50% HP', () => {
    expect(hpToIntensity(0.75)).toBeCloseTo(0);
  });
  it('returns 1 at 0% HP', () => {
    expect(hpToIntensity(0)).toBeCloseTo(1);
  });
  it('ramps linearly 0→1 from 50% down to 0%', () => {
    expect(hpToIntensity(0.25)).toBeCloseTo(0.5);
    expect(hpToIntensity(0.1)).toBeCloseTo(0.8);
    expect(hpToIntensity(0.4)).toBeCloseTo(0.2);
  });
  it('clamps below 0 to 1, above 1 to 0', () => {
    expect(hpToIntensity(-0.5)).toBeCloseTo(1);
    expect(hpToIntensity(2)).toBeCloseTo(0);
  });
});
