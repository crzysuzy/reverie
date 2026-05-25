import { describe, it, expect, beforeEach } from 'vitest';
import { Boss } from '../../src/entities/Boss';
import { Vec2 } from '../../src/util/Vec2';

describe('Boss state machine', () => {
  let boss: Boss;
  beforeEach(() => {
    boss = new Boss();
    boss.spawn(new Vec2(0, 0));
  });

  it('starts in awakening phase', () => {
    expect(boss.phase).toBe('awakening');
  });

  it('does not fire before the phase 1 interval elapses', () => {
    boss.update(1.0, new Vec2(100, 0));
    expect(boss.fireRequests.length).toBe(0);
  });

  it('fires a burst of 8 projectiles every 2.0s in phase 1', () => {
    boss.update(2.1, new Vec2(100, 0));
    expect(boss.fireRequests.length).toBe(8);
  });

  it('fireRequests are reset each update tick', () => {
    boss.update(2.1, new Vec2(100, 0));
    expect(boss.fireRequests.length).toBe(8);
    boss.update(0.1, new Vec2(100, 0));
    expect(boss.fireRequests.length).toBe(0);
  });

  it('burst projectiles emit from boss position', () => {
    boss.update(2.1, new Vec2(100, 0));
    for (const req of boss.fireRequests) {
      expect(req.from.x).toBeCloseTo(boss.pos.x);
      expect(req.from.y).toBeCloseTo(boss.pos.y);
    }
  });

  it('burst projectile directions are unit-length', () => {
    boss.update(2.1, new Vec2(100, 0));
    for (const req of boss.fireRequests) {
      const len = Math.sqrt(req.direction.x ** 2 + req.direction.y ** 2);
      expect(len).toBeCloseTo(1);
    }
  });

  it('phase transitions to reaching at 66% HP', () => {
    expect(boss.phase).toBe('awakening');
    boss.health.damage(boss.health.max * 0.35); // ~65% HP
    boss.update(0.01, new Vec2(0, 0));
    expect(boss.phase).toBe('reaching');
  });

  it('phase transitions to unraveling at 33% HP', () => {
    boss.health.damage(boss.health.max * 0.68); // ~32% HP
    boss.update(0.01, new Vec2(0, 0));
    expect(boss.phase).toBe('unraveling');
  });
});
