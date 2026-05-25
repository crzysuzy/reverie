import { describe, it, expect } from 'vitest';
import { CombatSystem } from '../../src/systems/CombatSystem';
import { Health } from '../../src/components/Health';

describe('CombatSystem', () => {
  it('drain returns empty array initially', () => {
    const cs = new CombatSystem();
    expect(cs.drain()).toEqual([]);
  });

  it('hit applies damage and emits an event', () => {
    const cs = new CombatSystem();
    const target = { health: new Health(50) };
    cs.hit(target, 10);
    expect(target.health.current).toBe(40);
    const events = cs.drain();
    expect(events.length).toBe(1);
    expect(events[0]?.damage).toBe(10);
    expect(events[0]?.killed).toBe(false);
  });

  it('hit that reduces HP to zero reports killed=true', () => {
    const cs = new CombatSystem();
    const target = { health: new Health(10) };
    cs.hit(target, 50);
    const events = cs.drain();
    expect(events[0]?.killed).toBe(true);
  });

  it('hit on an already-dead target is ignored', () => {
    const cs = new CombatSystem();
    const target = { health: new Health(10) };
    cs.hit(target, 50); // kills
    cs.drain();
    cs.hit(target, 50); // no-op
    expect(cs.drain()).toEqual([]);
  });

  it('drain clears events between calls', () => {
    const cs = new CombatSystem();
    const t = { health: new Health(100) };
    cs.hit(t, 10);
    expect(cs.drain().length).toBe(1);
    expect(cs.drain().length).toBe(0);
  });
});
