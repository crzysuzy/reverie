import { describe, it, expect } from 'vitest';
import { PrimaryCast } from '../../src/abilities/PrimaryCast';
import { baseShotPlan } from '../../src/abilities/ShotPlan';
import { Vec2 } from '../../src/util/Vec2';

describe('PrimaryCast', () => {
  it('is ready at construction', () => {
    const cast = new PrimaryCast();
    expect(cast.canCast(baseShotPlan().cooldown)).toBe(true);
  });

  it('returns a CastResult on a valid first cast', () => {
    const cast = new PrimaryCast();
    const plan = baseShotPlan();
    const result = cast.tryCast(new Vec2(0, 0), new Vec2(10, 0), plan);
    expect(result).not.toBeNull();
    expect(result!.aim.x).toBeCloseTo(1);
    expect(result!.aim.y).toBeCloseTo(0);
    expect(result!.plan.damage).toBe(10);
  });

  it('returns null while on cooldown', () => {
    const cast = new PrimaryCast();
    const plan = baseShotPlan();
    cast.tryCast(new Vec2(0, 0), new Vec2(10, 0), plan);
    expect(cast.tryCast(new Vec2(0, 0), new Vec2(10, 0), plan)).toBeNull();
  });

  it('returns null when aim direction is zero (target == from)', () => {
    const cast = new PrimaryCast();
    const plan = baseShotPlan();
    expect(cast.tryCast(new Vec2(0, 0), new Vec2(0, 0), plan)).toBeNull();
  });

  it('resets cooldown to ready after enough update time', () => {
    const cast = new PrimaryCast();
    const plan = baseShotPlan();
    cast.tryCast(new Vec2(0, 0), new Vec2(10, 0), plan);
    cast.update(plan.cooldown + 0.01);
    expect(cast.canCast(plan.cooldown)).toBe(true);
  });

  it('uses the plan-supplied cooldown (so Rapid mutation works)', () => {
    const cast = new PrimaryCast();
    const rapid = { ...baseShotPlan(), cooldown: 0.125 };
    cast.tryCast(new Vec2(0, 0), new Vec2(10, 0), rapid);
    cast.update(0.13);
    expect(cast.canCast(rapid.cooldown)).toBe(true);
    expect(cast.canCast(baseShotPlan().cooldown)).toBe(false);
  });
});
