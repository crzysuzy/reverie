export interface Poolable {
  active: boolean;
}

/**
 * Object pool. Items are pre-allocated up front; acquire() finds an inactive one
 * and marks it active. release() returns an item to the pool.
 *
 * The caller is responsible for resetting item state (position, velocity, etc.)
 * after acquire() and before use. The pool only manages the active flag.
 */
export class Pool<T extends Poolable> {
  private items: T[] = [];

  constructor(size: number, factory: () => T) {
    for (let i = 0; i < size; i++) {
      this.items.push(factory());
    }
  }

  /** Returns an inactive item marked active, or null if pool is exhausted. */
  acquire(): T | null {
    for (const item of this.items) {
      if (!item.active) {
        item.active = true;
        return item;
      }
    }
    return null;
  }

  release(item: T): void {
    item.active = false;
  }

  forEachActive(fn: (item: T) => void): void {
    for (const item of this.items) {
      if (item.active) fn(item);
    }
  }

  activeCount(): number {
    let n = 0;
    for (const item of this.items) {
      if (item.active) n++;
    }
    return n;
  }

  size(): number {
    return this.items.length;
  }
}
