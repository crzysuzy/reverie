import { describe, it, expect } from 'vitest';
import { applyDeadzone, blendAxis } from '../../src/input/Gamepad';

describe('applyDeadzone', () => {
  it('returns 0 when |value| < deadzone', () => {
    expect(applyDeadzone(0.1, 0.15)).toBe(0);
    expect(applyDeadzone(-0.1, 0.15)).toBe(0);
    expect(applyDeadzone(0, 0.15)).toBe(0);
  });

  it('returns 0 at exact deadzone boundary', () => {
    expect(applyDeadzone(0.15, 0.15)).toBe(0);
    expect(applyDeadzone(0.16, 0.15)).toBeGreaterThan(0);
    expect(applyDeadzone(0.16, 0.15)).toBeLessThan(0.16);
  });

  it('rescales remaining range to [0,1]', () => {
    expect(applyDeadzone(1, 0.15)).toBeCloseTo(1);
    expect(applyDeadzone(-1, 0.15)).toBeCloseTo(-1);
    const mid = (0.15 + 1) / 2;
    expect(applyDeadzone(mid, 0.15)).toBeCloseTo(0.5);
  });
});

describe('blendAxis', () => {
  it('returns the keyboard value when stick is zero', () => {
    expect(blendAxis(0.5, 0)).toBe(0.5);
    expect(blendAxis(-1, 0)).toBe(-1);
  });

  it('returns the stick value when keyboard is zero', () => {
    expect(blendAxis(0, 0.7)).toBe(0.7);
    expect(blendAxis(0, -0.5)).toBe(-0.5);
  });

  it('stick wins when both nonzero', () => {
    expect(blendAxis(0.5, 0.8)).toBe(0.8);
    expect(blendAxis(-0.5, 0.8)).toBe(0.8);
  });
});
