import { describe, it, expect } from 'vitest';
import { Pool, Poolable } from '../../src/util/Pool';

class TestItem implements Poolable {
  active = false;
  value = 0;
}

describe('Pool', () => {
  it('pre-allocates the requested number of items', () => {
    const pool = new Pool<TestItem>(10, () => new TestItem());
    expect(pool.size()).toBe(10);
    expect(pool.activeCount()).toBe(0);
  });

  it('acquire returns inactive item and marks it active', () => {
    const pool = new Pool<TestItem>(3, () => new TestItem());
    const item = pool.acquire();
    expect(item).not.toBeNull();
    expect(item!.active).toBe(true);
    expect(pool.activeCount()).toBe(1);
  });

  it('acquire returns null when pool is exhausted', () => {
    const pool = new Pool<TestItem>(2, () => new TestItem());
    expect(pool.acquire()).not.toBeNull();
    expect(pool.acquire()).not.toBeNull();
    expect(pool.acquire()).toBeNull();
  });

  it('release marks item inactive and returns it to pool', () => {
    const pool = new Pool<TestItem>(2, () => new TestItem());
    const item = pool.acquire()!;
    pool.release(item);
    expect(item.active).toBe(false);
    expect(pool.activeCount()).toBe(0);
    expect(pool.acquire()).not.toBeNull();
  });

  it('forEachActive iterates only active items', () => {
    const pool = new Pool<TestItem>(5, () => new TestItem());
    const a = pool.acquire()!;
    const b = pool.acquire()!;
    a.value = 10;
    b.value = 20;
    const seen: number[] = [];
    pool.forEachActive((item) => seen.push(item.value));
    expect(seen.sort()).toEqual([10, 20]);
  });
});
