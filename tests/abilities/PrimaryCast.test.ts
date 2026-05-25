import { describe, it, expect, beforeEach } from 'vitest';
import { PrimaryCast } from '../../src/abilities/PrimaryCast';
import { Vec2 } from '../../src/util/Vec2';

describe('PrimaryCast', () => {
  let cast: PrimaryCast;
  beforeEach(() => { cast = new PrimaryCast(); });

  it('starts ready', () => {
    expect(cast.canCast()).toBe(true);
  });

  it('tryCast returns shot data when ready', () => {
    const shot = cast.tryCast(new Vec2(0, 0), new Vec2(100, 0));
    expect(shot).not.toBeNull();
    expect(shot!.direction.x).toBeCloseTo(1);
    expect(shot!.direction.y).toBeCloseTo(0);
    expect(shot!.damage).toBeGreaterThan(0);
    expect(shot!.speed).toBeGreaterThan(0);
  });

  it('goes on cooldown after a cast', () => {
    cast.tryCast(new Vec2(0, 0), new Vec2(100, 0));
    expect(cast.canCast()).toBe(false);
    expect(cast.tryCast(new Vec2(0, 0), new Vec2(100, 0))).toBeNull();
  });

  it('recovers after cooldown elapses', () => {
    cast.tryCast(new Vec2(0, 0), new Vec2(100, 0));
    cast.update(0.1);
    expect(cast.canCast()).toBe(false);
    cast.update(0.3);
    expect(cast.canCast()).toBe(true);
  });

  it('tryCast returns null when source and target coincide', () => {
    expect(cast.tryCast(new Vec2(5, 5), new Vec2(5, 5))).toBeNull();
  });

  it('cooldownFraction returns 0..1', () => {
    expect(cast.cooldownFraction()).toBe(1); // ready = fully recovered
    cast.tryCast(new Vec2(0, 0), new Vec2(100, 0));
    expect(cast.cooldownFraction()).toBeLessThan(0.1); // just fired
    cast.update(0.125); // halfway through 0.25s cooldown
    expect(cast.cooldownFraction()).toBeCloseTo(0.5, 1);
  });
});
