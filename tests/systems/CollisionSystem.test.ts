import { describe, it, expect } from 'vitest';
import { CollisionSystem } from '../../src/systems/CollisionSystem';
import { Vec2 } from '../../src/util/Vec2';

interface TestEntity { pos: Vec2; radius: number; id: string; }

describe('CollisionSystem', () => {
  const cs = new CollisionSystem();

  it('returns no pairs when both groups are empty', () => {
    expect(cs.pairs<TestEntity, TestEntity>([], [])).toEqual([]);
  });

  it('returns no pairs when entities do not overlap', () => {
    const a: TestEntity = { pos: new Vec2(0, 0), radius: 5, id: 'a' };
    const b: TestEntity = { pos: new Vec2(100, 100), radius: 5, id: 'b' };
    expect(cs.pairs([a], [b])).toEqual([]);
  });

  it('returns the pair when entities overlap', () => {
    const a: TestEntity = { pos: new Vec2(0, 0), radius: 10, id: 'a' };
    const b: TestEntity = { pos: new Vec2(15, 0), radius: 10, id: 'b' };
    const pairs = cs.pairs([a], [b]);
    expect(pairs.length).toBe(1);
    expect(pairs[0]?.[0].id).toBe('a');
    expect(pairs[0]?.[1].id).toBe('b');
  });

  it('returns multiple pairs from multiple overlaps', () => {
    const a1: TestEntity = { pos: new Vec2(0, 0), radius: 10, id: 'a1' };
    const a2: TestEntity = { pos: new Vec2(50, 0), radius: 10, id: 'a2' };
    const b1: TestEntity = { pos: new Vec2(5, 0), radius: 10, id: 'b1' };
    const b2: TestEntity = { pos: new Vec2(55, 0), radius: 10, id: 'b2' };
    const pairs = cs.pairs([a1, a2], [b1, b2]);
    expect(pairs.length).toBe(2);
  });

  it('rejects entities that share a hash cell but do not actually touch', () => {
    // Both in cell (0,0) at default cell size 100, but ~80 px apart with radius 5 each
    const a: TestEntity = { pos: new Vec2(10, 10), radius: 5, id: 'a' };
    const b: TestEntity = { pos: new Vec2(90, 90), radius: 5, id: 'b' };
    expect(cs.pairs([a], [b])).toEqual([]);
  });
});
