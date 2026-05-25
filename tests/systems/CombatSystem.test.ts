import { describe, it, expect, vi } from 'vitest';
import { CombatSystem } from '../../src/systems/CombatSystem';
import { Health } from '../../src/components/Health';

describe('CombatSystem', () => {
  it('applies damage without callbacks', () => {
    const cs = new CombatSystem();
    const target = { health: new Health(50) };
    cs.hit(target, 10);
    expect(target.health.current).toBe(40);
  });

  it('fires onHit callback when damage is applied', () => {
    const cs = new CombatSystem();
    const target = { health: new Health(50) };
    const onHit = vi.fn();
    cs.hit(target, 10, { onHit });
    expect(onHit).toHaveBeenCalledTimes(1);
  });

  it('fires onKill only when the hit reduces HP to zero', () => {
    const cs = new CombatSystem();
    const target = { health: new Health(50) };
    const onKill = vi.fn();
    cs.hit(target, 10, { onKill });
    expect(onKill).toHaveBeenCalledTimes(0);
    cs.hit(target, 100, { onKill });
    expect(onKill).toHaveBeenCalledTimes(1);
  });

  it('does not call any callback on a hit against an already-dead target', () => {
    const cs = new CombatSystem();
    const target = { health: new Health(10) };
    cs.hit(target, 50); // kills
    const onHit = vi.fn();
    const onKill = vi.fn();
    cs.hit(target, 5, { onHit, onKill });
    expect(onHit).toHaveBeenCalledTimes(0);
    expect(onKill).toHaveBeenCalledTimes(0);
  });

  it('fires onHit before onKill on a killing blow', () => {
    const cs = new CombatSystem();
    const target = { health: new Health(10) };
    const calls: string[] = [];
    cs.hit(target, 50, {
      onHit: () => calls.push('hit'),
      onKill: () => calls.push('kill'),
    });
    expect(calls).toEqual(['hit', 'kill']);
  });
});
