import { describe, it, expect, beforeEach } from 'vitest';
import { Dodge } from '../../src/abilities/Dodge';
import { Vec2 } from '../../src/util/Vec2';

describe('Dodge', () => {
  let dodge: Dodge;
  beforeEach(() => { dodge = new Dodge(); });

  it('starts ready', () => {
    expect(dodge.canTrigger()).toBe(true);
    expect(dodge.isInvulnerable()).toBe(false);
  });

  it('grants invulnerability during dodge window', () => {
    dodge.trigger(new Vec2(1, 0));
    expect(dodge.isInvulnerable()).toBe(true);
    dodge.update(0.2); // mid-dodge
    expect(dodge.isInvulnerable()).toBe(true);
    dodge.update(0.2); // past 0.3s i-frame window
    expect(dodge.isInvulnerable()).toBe(false);
  });

  it('cannot retrigger during cooldown', () => {
    dodge.trigger(new Vec2(1, 0));
    expect(dodge.canTrigger()).toBe(false);
    dodge.update(1.5);
    expect(dodge.canTrigger()).toBe(false);
    dodge.update(0.6); // past 2s cooldown
    expect(dodge.canTrigger()).toBe(true);
  });

  it('returns dash velocity that decays over the burst', () => {
    dodge.trigger(new Vec2(1, 0));
    const v1 = dodge.currentVelocity();
    dodge.update(0.05);
    const v2 = dodge.currentVelocity();
    expect(v2.x).toBeLessThan(v1.x);
    dodge.update(0.5); // past burst
    const v3 = dodge.currentVelocity();
    expect(v3.x).toBe(0);
  });

  it('does nothing when triggered with zero direction', () => {
    dodge.trigger(new Vec2(0, 0));
    expect(dodge.canTrigger()).toBe(true);
  });
});
