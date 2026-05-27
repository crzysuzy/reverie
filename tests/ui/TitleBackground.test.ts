import { describe, it, expect } from 'vitest';
import { TitleBackground } from '../../src/ui/TitleBackground';

describe('TitleBackground drift math', () => {
  it('essence drifts downward over time', () => {
    const bg = new TitleBackground(800, 600);
    const before = bg.essencePositions().map((p) => ({ x: p.x, y: p.y }));
    bg.update(1.0); // one full second
    const after = bg.essencePositions();
    // At least one essence moved downward (within wrap bounds)
    let movedDown = 0;
    for (let i = 0; i < before.length; i++) {
      // Account for wrap: if "after" suddenly above viewport, it wrapped — treat as moved.
      const b = before[i]!;
      const a = after[i]!;
      if (a.y > b.y || a.y < 0) movedDown++;
    }
    expect(movedDown).toBeGreaterThan(0);
  });

  it('essence wraps to top when leaving bottom of viewport', () => {
    const bg = new TitleBackground(800, 600);
    // Force one essence to bottom edge, then update past it.
    bg.forcePosition(0, 400, 595);
    bg.update(2.0); // 2s at 10-20px/s drift = ~20-40px → past 600
    const p = bg.essencePositions()[0]!;
    expect(p.y).toBeLessThan(0);
  });

  it('essence count matches initial spawn count', () => {
    const bg = new TitleBackground(800, 600);
    expect(bg.essencePositions().length).toBe(30);
  });
});
