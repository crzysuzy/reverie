import { MutationId } from './Mutation';

/**
 * Holds the set of mutations still available to offer. `draw(n)` samples without
 * replacement (no duplicates within a draw, but stays in the deck for next draw).
 * `take(id)` removes a mutation permanently — call after the player picks it.
 */
export class MutationDeck {
  private available: MutationId[];

  constructor(all: MutationId[]) {
    this.available = [...all];
  }

  /** Draw up to N unique random ids. Returns fewer if the deck is smaller. */
  draw(n: number): MutationId[] {
    const pool = [...this.available];
    const out: MutationId[] = [];
    const limit = Math.min(n, pool.length);
    for (let i = 0; i < limit; i++) {
      const idx = Math.floor(Math.random() * pool.length);
      out.push(pool[idx]!);
      pool.splice(idx, 1);
    }
    return out;
  }

  /** Remove a mutation from the pool. Safe to call with an id not in the pool. */
  take(id: MutationId): void {
    const idx = this.available.indexOf(id);
    if (idx >= 0) this.available.splice(idx, 1);
  }

  remaining(): number {
    return this.available.length;
  }

  isEmpty(): boolean {
    return this.available.length === 0;
  }
}
