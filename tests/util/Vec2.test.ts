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
});
