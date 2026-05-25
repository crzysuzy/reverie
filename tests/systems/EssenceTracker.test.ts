import { describe, it, expect, beforeEach } from 'vitest';
import { EssenceTracker } from '../../src/systems/EssenceTracker';

describe('EssenceTracker', () => {
  let tracker: EssenceTracker;
  beforeEach(() => {
    tracker = new EssenceTracker();
  });

  it('starts at 0 count', () => {
    expect(tracker.getCount()).toBe(0);
    expect(tracker.fraction()).toBeCloseTo(0);
  });

  it('threshold is 5 by default', () => {
    expect(tracker.threshold).toBe(5);
  });

  it('absorb returns false before threshold', () => {
    expect(tracker.absorb()).toBe(false);
    expect(tracker.absorb()).toBe(false);
    expect(tracker.absorb()).toBe(false);
    expect(tracker.absorb()).toBe(false);
    expect(tracker.getCount()).toBe(4);
  });

  it('absorb returns true on the 5th call and resets count', () => {
    tracker.absorb();
    tracker.absorb();
    tracker.absorb();
    tracker.absorb();
    expect(tracker.absorb()).toBe(true);
    expect(tracker.getCount()).toBe(0);
  });

  it('fraction reflects current progress', () => {
    tracker.absorb();
    tracker.absorb();
    expect(tracker.fraction()).toBeCloseTo(0.4);
  });

  it('threshold resets cleanly — next 5 also trigger', () => {
    for (let i = 0; i < 5; i++) tracker.absorb();
    expect(tracker.getCount()).toBe(0);
    for (let i = 0; i < 4; i++) tracker.absorb();
    expect(tracker.absorb()).toBe(true);
  });
});
