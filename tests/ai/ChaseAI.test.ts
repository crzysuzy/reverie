import { describe, it, expect } from 'vitest';
import { ChaseAI } from '../../src/ai/ChaseAI';
import { Vec2 } from '../../src/util/Vec2';

describe('ChaseAI', () => {
  it('returns velocity vector pointing from self toward target at configured speed', () => {
    const ai = new ChaseAI(100);
    const vel = ai.velocityToward(new Vec2(0, 0), new Vec2(100, 0));
    expect(vel.x).toBeCloseTo(100);
    expect(vel.y).toBeCloseTo(0);
  });

  it('normalizes diagonal direction', () => {
    const ai = new ChaseAI(100);
    const vel = ai.velocityToward(new Vec2(0, 0), new Vec2(100, 100));
    expect(vel.x).toBeCloseTo(100 * Math.SQRT1_2);
    expect(vel.y).toBeCloseTo(100 * Math.SQRT1_2);
  });

  it('returns zero vector when self and target coincide', () => {
    const ai = new ChaseAI(100);
    const vel = ai.velocityToward(new Vec2(5, 5), new Vec2(5, 5));
    expect(vel.x).toBe(0);
    expect(vel.y).toBe(0);
  });
});
