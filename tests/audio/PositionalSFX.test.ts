import { describe, it, expect } from 'vitest';
import { panFromOffset } from '../../src/audio/PositionalSFX';

describe('panFromOffset', () => {
  it('returns 0 when worldX equals playerX', () => {
    expect(panFromOffset(100, 100, 400)).toBe(0);
  });
  it('returns -1 when offset is a full half-width to the left', () => {
    expect(panFromOffset(0, 400, 400)).toBeCloseTo(-1);
  });
  it('returns +1 when offset is a full half-width to the right', () => {
    expect(panFromOffset(800, 400, 400)).toBeCloseTo(1);
  });
  it('clamps beyond the half-width range', () => {
    expect(panFromOffset(-1000, 400, 400)).toBe(-1);
    expect(panFromOffset(2000, 400, 400)).toBe(1);
  });
  it('is linear at the half-way point', () => {
    expect(panFromOffset(200, 400, 400)).toBeCloseTo(-0.5);
    expect(panFromOffset(600, 400, 400)).toBeCloseTo(0.5);
  });
});
