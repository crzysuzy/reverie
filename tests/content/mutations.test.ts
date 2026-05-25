import { describe, it, expect } from 'vitest';
import { ALL_MUTATIONS, getMutation } from '../../src/content/mutations';
import { baseShotPlan } from '../../src/abilities/ShotPlan';
import { composePlan } from '../../src/abilities/Mutation';

describe('mutations data', () => {
  it('exports exactly 8 mutations', () => {
    expect(ALL_MUTATIONS.length).toBe(8);
  });

  it('all 8 ids are unique', () => {
    const ids = ALL_MUTATIONS.map((m) => m.id);
    expect(new Set(ids).size).toBe(8);
  });

  it('every mutation has name, description, color', () => {
    for (const m of ALL_MUTATIONS) {
      expect(m.name.length).toBeGreaterThan(0);
      expect(m.description.length).toBeGreaterThan(0);
      expect(typeof m.color).toBe('number');
    }
  });

  it('getMutation returns the matching mutation', () => {
    const multi = getMutation('multishot');
    expect(multi.id).toBe('multishot');
    expect(multi.name).toBe('Multishot');
  });
});

describe('multishot transform', () => {
  it('increases count by 2 (1 → 3)', () => {
    const out = getMutation('multishot').applyToPlan!(baseShotPlan());
    expect(out.count).toBe(3);
  });
  it('sets spread to at least 0.4 rad', () => {
    const out = getMutation('multishot').applyToPlan!(baseShotPlan());
    expect(out.spreadAngle).toBeGreaterThanOrEqual(0.4);
  });
  it('scales damage to 70%', () => {
    const out = getMutation('multishot').applyToPlan!(baseShotPlan());
    expect(out.damage).toBeCloseTo(7);
  });
});

describe('pierce transform', () => {
  it('sets pierce true', () => {
    const out = getMutation('pierce').applyToPlan!(baseShotPlan());
    expect(out.pierce).toBe(true);
  });
});

describe('bigger transform', () => {
  it('doubles projectile radius', () => {
    const out = getMutation('bigger').applyToPlan!(baseShotPlan());
    expect(out.projectileRadius).toBe(12);
  });
  it('multiplies damage by 1.5', () => {
    const out = getMutation('bigger').applyToPlan!(baseShotPlan());
    expect(out.damage).toBeCloseTo(15);
  });
});

describe('rapid transform', () => {
  it('halves cooldown', () => {
    const out = getMutation('rapid').applyToPlan!(baseShotPlan());
    expect(out.cooldown).toBeCloseTo(0.125);
  });
  it('scales damage to 70%', () => {
    const out = getMutation('rapid').applyToPlan!(baseShotPlan());
    expect(out.damage).toBeCloseTo(7);
  });
});

describe('homing transform', () => {
  it('sets homing true', () => {
    const out = getMutation('homing').applyToPlan!(baseShotPlan());
    expect(out.homing).toBe(true);
  });
});

describe('split transform', () => {
  it('sets splitOnHit true', () => {
    const out = getMutation('split').applyToPlan!(baseShotPlan());
    expect(out.splitOnHit).toBe(true);
  });
});

describe('lifesteal mutation', () => {
  it('has no applyToPlan (pure hook)', () => {
    expect(getMutation('lifesteal').applyToPlan).toBeUndefined();
  });
  it('has onProjectileHit hook', () => {
    expect(getMutation('lifesteal').onProjectileHit).toBeDefined();
  });
});

describe('detonate mutation', () => {
  it('has no applyToPlan (pure hook)', () => {
    expect(getMutation('detonate').applyToPlan).toBeUndefined();
  });
  it('has onProjectileKill hook', () => {
    expect(getMutation('detonate').onProjectileKill).toBeDefined();
  });
});

describe('composePlan stacking', () => {
  it('multishot + bigger: 3 shots, double radius, multiplied damage', () => {
    const out = composePlan(baseShotPlan(), [getMutation('multishot'), getMutation('bigger')]);
    expect(out.count).toBe(3);
    expect(out.projectileRadius).toBe(12);
    // damage: base 10 → *0.7 = 7 → *1.5 = 10.5
    expect(out.damage).toBeCloseTo(10.5);
  });

  it('rapid + multishot: 3 shots at 2x rate, damage = 0.7 * 0.7 = 0.49', () => {
    const out = composePlan(baseShotPlan(), [getMutation('rapid'), getMutation('multishot')]);
    expect(out.count).toBe(3);
    expect(out.cooldown).toBeCloseTo(0.125);
    expect(out.damage).toBeCloseTo(4.9);
  });
});
