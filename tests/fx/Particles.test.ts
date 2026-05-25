import { describe, it, expect } from 'vitest';
import { ParticleSystem } from '../../src/fx/Particles';
import { Vec2 } from '../../src/util/Vec2';

describe('ParticleSystem', () => {
  it('spawns particles', () => {
    const ps = new ParticleSystem(100);
    ps.burst(new Vec2(0, 0), 10);
    expect(ps.activeCount()).toBe(10);
  });

  it('respects pool cap', () => {
    const ps = new ParticleSystem(5);
    ps.burst(new Vec2(0, 0), 20);
    expect(ps.activeCount()).toBeLessThanOrEqual(5);
  });

  it('expires particles after their life', () => {
    const ps = new ParticleSystem(100);
    ps.burst(new Vec2(0, 0), 5);
    for (let i = 0; i < 60; i++) ps.update(1 / 60);
    expect(ps.activeCount()).toBe(0);
  });
});
