import { Vec2 } from '../util/Vec2';
import { SpatialHash } from '../util/SpatialHash';

export interface CollisionEntity {
  pos: Vec2;
  radius: number;
}

/**
 * Detects overlaps between two groups of circle-shaped entities using a spatial-hash
 * broad phase followed by circle-circle narrow phase.
 */
export class CollisionSystem {
  private hash = new SpatialHash(100);

  /** Returns all pairs (a, b) where a is in groupA, b is in groupB, and they overlap. */
  pairs<A extends CollisionEntity, B extends CollisionEntity>(
    groupA: Iterable<A>,
    groupB: Iterable<B>,
  ): Array<[A, B]> {
    this.hash.clear();

    const indexA: A[] = [];
    let id = 0;
    for (const a of groupA) {
      indexA.push(a);
      this.hash.insert({ id, x: a.pos.x, y: a.pos.y, r: a.radius });
      id++;
    }

    const out: Array<[A, B]> = [];
    for (const b of groupB) {
      const near = this.hash.query(b.pos.x, b.pos.y, b.radius);
      for (const entry of near) {
        const a = indexA[entry.id];
        if (!a) continue;
        const dx = a.pos.x - b.pos.x;
        const dy = a.pos.y - b.pos.y;
        const rsum = a.radius + b.radius;
        if (dx * dx + dy * dy < rsum * rsum) {
          out.push([a, b]);
        }
      }
    }

    return out;
  }
}
