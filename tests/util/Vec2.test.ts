import { describe, it, expect } from 'vitest';
import { Vec2 } from '../../src/util/Vec2';

describe('Vec2', () => {
  it('adds two vectors component-wise', () => {
    const a = new Vec2(1, 2);
    const b = new Vec2(3, 4);
    const c = a.add(b);
    expect(c.x).toBe(4);
    expect(c.y).toBe(6);
  });

  it('subtracts component-wise', () => {
    const r = new Vec2(5, 7).sub(new Vec2(2, 3));
    expect(r.x).toBe(3);
    expect(r.y).toBe(4);
  });

  it('scales by scalar', () => {
    const r = new Vec2(2, 3).scale(2);
    expect(r.x).toBe(4);
    expect(r.y).toBe(6);
  });

  it('reports length', () => {
    expect(new Vec2(3, 4).len()).toBe(5);
  });

  it('normalizes (zero vector stays zero)', () => {
    expect(new Vec2(0, 0).normalize().x).toBe(0);
    const n = new Vec2(3, 4).normalize();
    expect(n.x).toBeCloseTo(0.6);
    expect(n.y).toBeCloseTo(0.8);
  });
});
