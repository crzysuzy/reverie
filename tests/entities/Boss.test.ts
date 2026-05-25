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

describe('Boss phase 2 — reaching', () => {
  let boss: Boss;
  beforeEach(() => {
    boss = new Boss();
    boss.spawn(new Vec2(0, 0));
    // Drop to ~50% HP — middle of phase 2.
    boss.health.damage(boss.health.max * 0.5);
    boss.update(0.01, new Vec2(0, 0));
  });

  it('is in reaching phase', () => {
    expect(boss.phase).toBe('reaching');
  });

  it('fires a burst of 12 projectiles every 1.5s', () => {
    boss.update(1.6, new Vec2(100, 0));
    expect(boss.fireRequests.length).toBe(12);
  });

  it('does not fire before the 1.5s interval elapses (phase 2)', () => {
    boss.update(1.0, new Vec2(100, 0));
    expect(boss.fireRequests.length).toBe(0);
  });

  it('requests 2 Husk summons every 4.0s', () => {
    boss.update(4.1, new Vec2(100, 0));
    expect(boss.summonRequests).toBe(2);
  });

  it('summonRequests resets each tick', () => {
    boss.update(4.1, new Vec2(100, 0));
    expect(boss.summonRequests).toBe(2);
    boss.update(0.1, new Vec2(100, 0));
    expect(boss.summonRequests).toBe(0);
  });
});

describe('Boss phase 3 — unraveling', () => {
  let boss: Boss;
  beforeEach(() => {
    boss = new Boss();
    boss.spawn(new Vec2(0, 0));
    // Drop to ~15% HP — solidly in phase 3.
    boss.health.damage(boss.health.max * 0.85);
    boss.update(0.01, new Vec2(0, 0));
  });

  it('is in unraveling phase', () => {
    expect(boss.phase).toBe('unraveling');
  });

  it('fires a single projectile every 0.15s', () => {
    boss.update(0.16, new Vec2(100, 0));
    expect(boss.fireRequests.length).toBe(1);
  });

  it('fires multiple projectiles when dt covers multiple intervals', () => {
    // dt=0.5 should trigger 3 fires (at 0.15, 0.30, 0.45).
    boss.update(0.5, new Vec2(100, 0));
    expect(boss.fireRequests.length).toBeGreaterThanOrEqual(3);
  });

  it('does not summon husks in phase 3', () => {
    boss.update(5.0, new Vec2(100, 0));
    expect(boss.summonRequests).toBe(0);
  });

  it('spiral projectile directions rotate (not all the same angle)', () => {
    boss.update(0.5, new Vec2(100, 0));
    const firstAngle = Math.atan2(boss.fireRequests[0]!.direction.y, boss.fireRequests[0]!.direction.x);
    const lastAngle = Math.atan2(
      boss.fireRequests[boss.fireRequests.length - 1]!.direction.y,
      boss.fireRequests[boss.fireRequests.length - 1]!.direction.x,
    );
    expect(firstAngle).not.toBeCloseTo(lastAngle);
  });
});
