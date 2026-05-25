export interface HashEntry {
  id: number;
  x: number;
  y: number;
  r: number;
}

/**
 * Grid-based broad-phase spatial index for circle queries.
 * Entries are inserted into every cell their bounding box touches.
 * Queries return the union of all entries in cells the query's bounding box touches,
 * deduplicated. Caller must do narrow-phase circle-circle test on the results.
 */
export class SpatialHash {
  private cells = new Map<string, HashEntry[]>();

  constructor(private readonly cellSize: number = 100) {}

  clear(): void {
    this.cells.clear();
  }

  insert(entry: HashEntry): void {
    for (const key of this.cellKeys(entry.x, entry.y, entry.r)) {
      let bucket = this.cells.get(key);
      if (!bucket) {
        bucket = [];
        this.cells.set(key, bucket);
      }
      bucket.push(entry);
    }
  }

  /** Returns deduplicated entries in cells touched by the query circle. */
  query(x: number, y: number, r: number): HashEntry[] {
    const found = new Set<HashEntry>();
    for (const key of this.cellKeys(x, y, r)) {
      const bucket = this.cells.get(key);
      if (bucket) {
        for (const entry of bucket) {
          found.add(entry);
        }
      }
    }
    return [...found];
  }

  private *cellKeys(x: number, y: number, r: number): IterableIterator<string> {
    const minX = Math.floor((x - r) / this.cellSize);
    const maxX = Math.floor((x + r) / this.cellSize);
    const minY = Math.floor((y - r) / this.cellSize);
    const maxY = Math.floor((y + r) / this.cellSize);
    for (let i = minX; i <= maxX; i++) {
      for (let j = minY; j <= maxY; j++) {
        yield `${i},${j}`;
      }
    }
  }
}
