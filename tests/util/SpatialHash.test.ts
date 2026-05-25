import { describe, it, expect } from 'vitest';
import { SpatialHash } from '../../src/util/SpatialHash';

describe('SpatialHash', () => {
  it('returns empty array when querying empty hash', () => {
    const h = new SpatialHash(100);
    expect(h.query(0, 0, 50)).toEqual([]);
  });

  it('finds an entry in the same cell', () => {
    const h = new SpatialHash(100);
    h.insert({ id: 1, x: 50, y: 50, r: 10 });
    const results = h.query(60, 60, 10);
    expect(results.length).toBe(1);
    expect(results[0]?.id).toBe(1);
  });

  it('does not return distant entries', () => {
    const h = new SpatialHash(100);
    h.insert({ id: 1, x: 50, y: 50, r: 10 });
    h.insert({ id: 2, x: 1000, y: 1000, r: 10 });
    const results = h.query(60, 60, 10);
    expect(results.length).toBe(1);
    expect(results[0]?.id).toBe(1);
  });

  it('finds entries that span multiple cells via their radius', () => {
    const h = new SpatialHash(100);
    // Entry at (95, 95) with radius 20 spans cells (0,0) and (1,1)
    h.insert({ id: 1, x: 95, y: 95, r: 20 });
    // Query at (150, 150) — into cell (1,1)
    const results = h.query(150, 150, 5);
    expect(results.some((r) => r.id === 1)).toBe(true);
  });

  it('clear empties the hash', () => {
    const h = new SpatialHash(100);
    h.insert({ id: 1, x: 50, y: 50, r: 10 });
    h.clear();
    expect(h.query(50, 50, 50)).toEqual([]);
  });

  it('does not duplicate an entry that spans multiple queried cells', () => {
    const h = new SpatialHash(100);
    // Entry at (100, 100) radius 50 spans 4 cells
    h.insert({ id: 1, x: 100, y: 100, r: 50 });
    // Query at (100, 100) radius 50 also spans 4 cells
    const results = h.query(100, 100, 50);
    expect(results.filter((r) => r.id === 1).length).toBe(1);
  });
});
