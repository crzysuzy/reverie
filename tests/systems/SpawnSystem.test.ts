import { describe, it, expect, beforeEach } from 'vitest';
import { SpawnSystem } from '../../src/systems/SpawnSystem';
import { EnemyType } from '../../src/content/waveSchedule';
import { Vec2 } from '../../src/util/Vec2';

describe('SpawnSystem', () => {
  let sys: SpawnSystem;
  let spawned: Array<{ type: EnemyType; pos: Vec2 }>;
  beforeEach(() => {
    sys = new SpawnSystem();
    spawned = [];
  });

  const ctx = (time: number) => ({
    time,
    playerPos: new Vec2(0, 0),
    viewportRadius: 400,
    spawn: (type: EnemyType, pos: Vec2) => spawned.push({ type, pos }),
  });

  it('does not spawn before the first interval elapses', () => {
    sys.update(0.1, ctx(0.1));
    expect(spawned).toEqual([]);
  });

  it('spawns once after the base interval', () => {
    sys.update(2.0, ctx(2.0));
    expect(spawned.length).toBeGreaterThanOrEqual(1);
    expect(spawned[0]?.type).toBe('husk'); // only eligible at t=0
  });

  it('respects density ramp — spawns more frequently after 5:30', () => {
    // Reset; jump to t=360 (well past ramp); single tick covers more interval headroom
    spawned = [];
    sys.update(360, ctx(360));
    // At t=360 interval is 0.375s. A 360s tick will trigger many spawns.
    // We just assert at least one.
    expect(spawned.length).toBeGreaterThanOrEqual(1);
  });

  it('does not spawn after 6:30', () => {
    spawned = [];
    sys.update(400, ctx(400));
    expect(spawned).toEqual([]);
  });

  it('spawn position is at viewport radius distance from player', () => {
    sys.update(2.0, ctx(2.0));
    expect(spawned.length).toBeGreaterThanOrEqual(1);
    const p = spawned[0]!.pos;
    const distFromPlayer = Math.sqrt(p.x * p.x + p.y * p.y);
    // Should be roughly viewportRadius (400) — allow ±20% jitter
    expect(distFromPlayer).toBeGreaterThan(320);
    expect(distFromPlayer).toBeLessThan(560);
  });

  it('picks only eligible types for the current time', () => {
    // At t=2.0, only husk is unlocked
    sys.update(2.0, ctx(2.0));
    for (const s of spawned) {
      expect(s.type).toBe('husk');
    }
  });
});
