import { describe, it, expect } from 'vitest';
import { phaseForHpFraction, radialBurstAngles, spiralNextAngle } from '../../src/util/bossPatterns';

describe('phaseForHpFraction', () => {
  it('returns awakening at 100% HP', () => {
    expect(phaseForHpFraction(1.0)).toBe('awakening');
  });
  it('returns awakening at 67% HP (just above threshold)', () => {
    expect(phaseForHpFraction(0.67)).toBe('awakening');
  });
  it('returns reaching at 66% HP (threshold)', () => {
    expect(phaseForHpFraction(0.66)).toBe('reaching');
  });
  it('returns reaching at 34% HP (just above lower threshold)', () => {
    expect(phaseForHpFraction(0.34)).toBe('reaching');
  });
  it('returns unraveling at 33% HP (threshold)', () => {
    expect(phaseForHpFraction(0.33)).toBe('unraveling');
  });
  it('returns unraveling at 0% HP', () => {
    expect(phaseForHpFraction(0)).toBe('unraveling');
  });
});

describe('radialBurstAngles', () => {
  it('returns 8 evenly-spaced angles for count=8', () => {
    const angles = radialBurstAngles(8, 0);
    expect(angles.length).toBe(8);
    for (let i = 0; i < 8; i++) {
      expect(angles[i]).toBeCloseTo((i * Math.PI * 2) / 8);
    }
  });

  it('applies a phase offset', () => {
    const a = radialBurstAngles(4, 0);
    const b = radialBurstAngles(4, Math.PI / 8);
    for (let i = 0; i < 4; i++) {
      expect(b[i]! - a[i]!).toBeCloseTo(Math.PI / 8);
    }
  });

  it('returns empty array for count <= 0', () => {
    expect(radialBurstAngles(0, 0)).toEqual([]);
  });
});

describe('spiralNextAngle', () => {
  it('adds the step to the previous angle', () => {
    expect(spiralNextAngle(0, 0.4)).toBeCloseTo(0.4);
    expect(spiralNextAngle(0.4, 0.4)).toBeCloseTo(0.8);
  });
  it('wraps past 2*pi back into [0, 2*pi)', () => {
    const result = spiralNextAngle(2 * Math.PI - 0.1, 0.4);
    expect(result).toBeGreaterThanOrEqual(0);
    expect(result).toBeLessThan(2 * Math.PI);
    expect(result).toBeCloseTo(0.3);
  });
});
