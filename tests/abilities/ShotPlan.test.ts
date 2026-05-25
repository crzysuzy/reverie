import { describe, it, expect } from 'vitest';
import { baseShotPlan, ShotPlan } from '../../src/abilities/ShotPlan';

describe('baseShotPlan', () => {
  it('has count=1 by default', () => {
    expect(baseShotPlan().count).toBe(1);
  });

  it('has spreadAngle=0 by default (single line)', () => {
    expect(baseShotPlan().spreadAngle).toBe(0);
  });

  it('has 10 damage by default', () => {
    expect(baseShotPlan().damage).toBe(10);
  });

  it('has 600 px/s speed by default', () => {
    expect(baseShotPlan().speed).toBe(600);
  });

  it('has 6px projectile radius by default', () => {
    expect(baseShotPlan().projectileRadius).toBe(6);
  });

  it('has 0.25s cooldown by default (4 shots/sec)', () => {
    expect(baseShotPlan().cooldown).toBe(0.25);
  });

  it('has pierce=false, homing=false, splitOnHit=false by default', () => {
    const p = baseShotPlan();
    expect(p.pierce).toBe(false);
    expect(p.homing).toBe(false);
    expect(p.splitOnHit).toBe(false);
  });

  it('has sodium yellow color by default', () => {
    expect(baseShotPlan().color).toBe(0xffe066);
  });

  it('baseShotPlan returns a fresh object each call (no aliasing)', () => {
    const a: ShotPlan = baseShotPlan();
    a.count = 99;
    const b = baseShotPlan();
    expect(b.count).toBe(1);
  });
});
