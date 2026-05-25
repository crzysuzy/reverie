import { describe, it, expect } from 'vitest';
import { Health } from '../../src/components/Health';

describe('Health', () => {
  it('starts at max', () => {
    const h = new Health(100);
    expect(h.current).toBe(100);
    expect(h.max).toBe(100);
  });

  it('damage reduces current, clamped to zero', () => {
    const h = new Health(100);
    h.damage(30);
    expect(h.current).toBe(70);
    h.damage(200);
    expect(h.current).toBe(0);
  });

  it('heal increases current, clamped to max', () => {
    const h = new Health(100);
    h.damage(50);
    h.heal(20);
    expect(h.current).toBe(70);
    h.heal(200);
    expect(h.current).toBe(100);
  });

  it('isDead is true only when current is zero', () => {
    const h = new Health(100);
    expect(h.isDead()).toBe(false);
    h.damage(99);
    expect(h.isDead()).toBe(false);
    h.damage(1);
    expect(h.isDead()).toBe(true);
  });

  it('fraction returns 0..1', () => {
    const h = new Health(50);
    expect(h.fraction()).toBe(1);
    h.damage(25);
    expect(h.fraction()).toBe(0.5);
    h.damage(25);
    expect(h.fraction()).toBe(0);
  });
});
