import { describe, it, expect, beforeEach } from 'vitest';
import { TimeScale } from '../../src/util/TimeScale';

describe('TimeScale', () => {
  beforeEach(() => TimeScale.reset());

  it('returns factor 1.0 with no active pulse', () => {
    expect(TimeScale.factor()).toBeCloseTo(1);
  });

  it('returns pulse scale while active', () => {
    TimeScale.pulse(0.3, 0.25);
    expect(TimeScale.factor()).toBeCloseTo(0.3);
  });

  it('returns 1.0 after the pulse window expires', () => {
    TimeScale.pulse(0.3, 0.25);
    TimeScale.tick(0.3);
    expect(TimeScale.factor()).toBeCloseTo(1);
  });

  it('returns 1.0 if asked for factor mid-window after tick advances past', () => {
    TimeScale.pulse(0.3, 0.25);
    TimeScale.tick(0.1);
    expect(TimeScale.factor()).toBeCloseTo(0.3);
    TimeScale.tick(0.2);
    expect(TimeScale.factor()).toBeCloseTo(1);
  });

  it('replaces in-flight pulse on a new pulse call', () => {
    TimeScale.pulse(0.5, 0.4);
    TimeScale.tick(0.2);
    TimeScale.pulse(0.1, 1.0);
    expect(TimeScale.factor()).toBeCloseTo(0.1);
    TimeScale.tick(0.5);
    expect(TimeScale.factor()).toBeCloseTo(0.1);
  });

  it('reset() clears any pulse', () => {
    TimeScale.pulse(0.3, 0.25);
    TimeScale.reset();
    expect(TimeScale.factor()).toBeCloseTo(1);
  });
});
