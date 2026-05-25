import { describe, it, expect, beforeEach } from 'vitest';
import { ScreenShake } from '../../src/fx/ScreenShake';

describe('ScreenShake', () => {
  let shake: ScreenShake;
  beforeEach(() => { shake = new ScreenShake(); });

  it('starts with zero offset', () => {
    const o = shake.currentOffset();
    expect(o.x).toBe(0);
    expect(o.y).toBe(0);
  });

  it('produces nonzero offset after pulse', () => {
    shake.pulse(20);
    const o = shake.currentOffset();
    expect(Math.abs(o.x) + Math.abs(o.y)).toBeGreaterThan(0);
  });

  it('decays to zero', () => {
    shake.pulse(20);
    for (let i = 0; i < 60; i++) shake.update(1 / 60);
    const o = shake.currentOffset();
    expect(Math.abs(o.x)).toBeLessThan(0.1);
    expect(Math.abs(o.y)).toBeLessThan(0.1);
  });

  it('stacks pulses additively', () => {
    shake.pulse(10);
    const a = shake.intensity();
    shake.pulse(10);
    expect(shake.intensity()).toBeGreaterThan(a);
  });
});
