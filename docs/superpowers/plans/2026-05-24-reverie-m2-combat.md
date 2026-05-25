# REVERIE M2 — Combat Core Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Stand up real combat — player fires projectiles at a chasing Husk enemy, both can damage and kill each other, with full game-feel polish (hit-flash, damage numbers, particle bursts, HUD).

**Architecture:** Composition-based entities (no ECS) using a generic `Pool<T>` utility for hot-spawning things (projectiles, enemies, damage numbers). Collision via spatial-hash broad phase + circle-circle narrow phase. Damage flow through a small `CombatSystem` that emits hit events; `GameScene` drains those events each frame to trigger FX. UI lives in a separate non-shaking container layer.

**Tech Stack:** PixiJS 8 + TypeScript strict + Vite + Vitest. Inherits everything M0+M1 set up.

---

## Plan Structure

9 tasks, ordered so **every commit is independently playable** in the browser:

| # | Task | What you can demo |
|---|---|---|
| M2.1 | Health component + Pool utility | (no UI yet — TDD only) |
| M2.2 | SpatialHash + circle-circle math | (no UI — TDD only) |
| M2.3 | Mouse input + debug crosshair | Cursor draws a crosshair in world coords |
| M2.4 | Projectile + PrimaryCast (LMB fires) | Hold LMB → projectiles fly toward cursor (no collision yet) |
| M2.5 | Husk enemy + ChaseAI + spawn key | Press G → Husk spawns at cursor, chases player (no combat yet) |
| M2.6 | CollisionSystem + CombatSystem + bidirectional damage | Projectiles damage Husks; Husks damage player. Hit-flash + particle burst on kill. Player has HP, can die. Dodge i-frames work. |
| M2.7 | DamageNumber FX | Floating numbers on hit, color-coded by source |
| M2.8 | HUD (HP bar + cast cooldown + run timer) | UI elements visible top-left, top-right, bottom-left |
| M2.9 | Player death freeze + scene dim | Player dies → world dims, freezes gameplay (no game-over screen yet) |

**Each task ends with a commit.** After M2.9 commits, the user playtests the full M2 acceptance criteria.

---

## TDD Coverage Decisions

| Module | Coverage |
|---|---|
| Health | Full TDD |
| Pool<T> | Full TDD |
| SpatialHash | Full TDD |
| Circle-circle math (inline in CollisionSystem) | Tested via CollisionSystem |
| Mouse input extension | TDD via underscore handlers (mirrors M1.2 keyboard pattern) |
| PrimaryCast | Full TDD (cooldown + direction math) |
| ChaseAI | Full TDD (velocity output) |
| CollisionSystem | Full TDD (broad phase finds, narrow phase rejects, pairs correct) |
| CombatSystem | Full TDD (damage applies, death detected, events drain correctly) |
| Projectile | Playtest (composition of pure parts) |
| Husk | Playtest (composition of ChaseAI + Health) |
| DamageNumber | Playtest (visual) |
| HUD | Playtest (visual) |
| Death freeze | Playtest (state) |

---

## File Structure Map

**New files (19):**

```
src/
  components/
    Health.ts                 # HP, damage, heal, isDead, fraction
  util/
    Pool.ts                   # Generic Pool<T extends Poolable>
    SpatialHash.ts            # Grid-based broad phase
  entities/
    Projectile.ts             # Pooled, fired by PrimaryCast
    enemies/
      Husk.ts                 # Pooled chaser with Health + ChaseAI
  abilities/
    PrimaryCast.ts            # Cooldown-driven LMB-hold to fire
  ai/
    ChaseAI.ts                # Velocity-toward-target
  systems/
    CollisionSystem.ts        # Build hash, query pairs
    CombatSystem.ts           # Apply damage, emit hit events
  fx/
    DamageNumber.ts           # Pooled floating numbers
  ui/
    HUD.ts                    # HP bar + run timer + cooldown indicator
tests/
  components/Health.test.ts
  util/Pool.test.ts
  util/SpatialHash.test.ts
  abilities/PrimaryCast.test.ts
  ai/ChaseAI.test.ts
  systems/CollisionSystem.test.ts
  systems/CombatSystem.test.ts
  input/Input.test.ts          # MODIFIED — add mouse tests
```

**Modified files (3):**
- `src/input/Input.ts` — add mouse position tracking + `Mouse0`/`Mouse2` button codes
- `src/entities/Player.ts` — add `health: Health`, `damage(amount)` method that respects dodge i-frames
- `src/scenes/GameScene.ts` — major refactor: world/ui container split, spawn system, wire all M2 components, remove debug enemy + L key (replaced by real Husks)

**Deleted (1):**
- The static pink "debug enemy" Graphics in GameScene goes away — replaced by real Husk spawning via G key

---

## Repo Conventions (carried from M0/M1)

- Conventional commits: `feat:`, `fix:`, `test:`, `chore:`, `refactor:`, `docs:`
- TypeScript strict
- File size budget: ~200 lines max per file
- One commit per task. No bundled features.

---

## Task M2.1 — Health component + Pool utility

**Files:**
- Create: `src/components/Health.ts`
- Create: `tests/components/Health.test.ts`
- Create: `src/util/Pool.ts`
- Create: `tests/util/Pool.test.ts`
- Delete: `src/components/.gitkeep`

- [ ] **Step 1: Create `tests/components/` directory and add failing Health tests**

Create `tests/components/Health.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { Health } from '../../src/components/Health';

describe('Health', () => {
  it('starts at max', () => {
    const h = new Health(100);
    expect(h.current).toBe(100);
    expect(h.max).toBe(100);
  });

  it('damage reduces current, clamped to zero', () => {
    const h = new Health(100);
    h.damage(30);
    expect(h.current).toBe(70);
    h.damage(200);
    expect(h.current).toBe(0);
  });

  it('heal increases current, clamped to max', () => {
    const h = new Health(100);
    h.damage(50);
    h.heal(20);
    expect(h.current).toBe(70);
    h.heal(200);
    expect(h.current).toBe(100);
  });

  it('isDead is true only when current is zero', () => {
    const h = new Health(100);
    expect(h.isDead()).toBe(false);
    h.damage(99);
    expect(h.isDead()).toBe(false);
    h.damage(1);
    expect(h.isDead()).toBe(true);
  });

  it('fraction returns 0..1', () => {
    const h = new Health(50);
    expect(h.fraction()).toBe(1);
    h.damage(25);
    expect(h.fraction()).toBe(0.5);
    h.damage(25);
    expect(h.fraction()).toBe(0);
  });
});
```

- [ ] **Step 2: Run `npm test`, verify 5 new failures**

- [ ] **Step 3: Implement Health**

Create `src/components/Health.ts`:
```ts
export class Health {
  current: number;

  constructor(public readonly max: number) {
    this.current = max;
  }

  damage(amount: number): void {
    this.current = Math.max(0, this.current - amount);
  }

  heal(amount: number): void {
    this.current = Math.min(this.max, this.current + amount);
  }

  isDead(): boolean {
    return this.current <= 0;
  }

  /** Returns 0..1 — useful for HP bars. */
  fraction(): number {
    return this.current / this.max;
  }
}
```

- [ ] **Step 4: Run `npm test`, verify Health tests pass (29 total now)**

- [ ] **Step 5: Add failing Pool tests**

Create `tests/util/Pool.test.ts`:
```ts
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
```

- [ ] **Step 6: Run `npm test`, verify 5 new Pool failures**

- [ ] **Step 7: Implement Pool**

Create `src/util/Pool.ts`:
```ts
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
```

- [ ] **Step 8: Run `npm test`, verify 34 passing total (24 prior + 5 Health + 5 Pool)**

- [ ] **Step 9: Run `npx tsc --noEmit` and `npm run lint` — both clean**

- [ ] **Step 10: Commit**

```bash
git add src/components/ src/util/Pool.ts tests/components/ tests/util/Pool.test.ts
git commit -m "feat(core): add Health component and generic Pool<T> utility"
```

If `src/components/.gitkeep` still exists, include its deletion in the commit.

---

## Task M2.2 — SpatialHash

**Files:**
- Create: `src/util/SpatialHash.ts`
- Create: `tests/util/SpatialHash.test.ts`

- [ ] **Step 1: Add failing tests**

Create `tests/util/SpatialHash.test.ts`:
```ts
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
```

- [ ] **Step 2: Run `npm test`, verify 6 new failures**

- [ ] **Step 3: Implement SpatialHash**

Create `src/util/SpatialHash.ts`:
```ts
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
```

- [ ] **Step 4: Run `npm test`, verify 40 passing**

- [ ] **Step 5: TypeScript and lint clean**

- [ ] **Step 6: Commit**

```bash
git add src/util/SpatialHash.ts tests/util/SpatialHash.test.ts
git commit -m "feat(util): add grid-based SpatialHash for broad-phase collision"
```

---

## Task M2.3 — Mouse input + debug crosshair

**Files:**
- Modify: `src/input/Input.ts`
- Modify: `tests/input/Input.test.ts`
- Modify: `src/scenes/GameScene.ts`

- [ ] **Step 1: Add failing mouse tests**

Append to `tests/input/Input.test.ts` (inside the `describe('Input', ...)` block, before its closing `});`):
```ts
  it('tracks mouse position via internal handler', () => {
    Input._handleMouseMove(123, 456);
    const p = Input.mousePos();
    expect(p.x).toBe(123);
    expect(p.y).toBe(456);
  });

  it('reports Mouse0 (LMB) as a held key', () => {
    Input._handleMouseDown(0);
    expect(Input.isDown('Mouse0')).toBe(true);
    Input._handleMouseUp(0);
    expect(Input.isDown('Mouse0')).toBe(false);
  });

  it('reports Mouse0 just-pressed (edge consumed on first query)', () => {
    Input._handleMouseDown(0);
    expect(Input.wasPressed('Mouse0')).toBe(true);
    expect(Input.wasPressed('Mouse0')).toBe(false);
  });
```

- [ ] **Step 2: Run `npm test`, verify 3 new failures**

- [ ] **Step 3: Extend Input with mouse support**

Read `src/input/Input.ts` first to understand current shape. Then replace its contents entirely with:
```ts
import { Vec2 } from '../util/Vec2';

class InputManager {
  private held = new Set<string>();
  private justPressed = new Set<string>();
  private attached = false;
  private mouseX = 0;
  private mouseY = 0;

  attach(target: Window | HTMLElement = window): void {
    if (this.attached) return;
    this.attached = true;
    target.addEventListener('keydown', (e) => this._handleKeyDown((e as KeyboardEvent).code));
    target.addEventListener('keyup', (e) => this._handleKeyUp((e as KeyboardEvent).code));
    target.addEventListener('mousemove', (e) => {
      const me = e as MouseEvent;
      this._handleMouseMove(me.clientX, me.clientY);
    });
    target.addEventListener('mousedown', (e) => this._handleMouseDown((e as MouseEvent).button));
    target.addEventListener('mouseup', (e) => this._handleMouseUp((e as MouseEvent).button));
    // Block the browser context menu on right-click so RMB can be used in-game.
    target.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  _handleKeyDown(code: string): void {
    if (!this.held.has(code)) this.justPressed.add(code);
    this.held.add(code);
  }

  _handleKeyUp(code: string): void {
    this.held.delete(code);
  }

  _handleMouseMove(x: number, y: number): void {
    this.mouseX = x;
    this.mouseY = y;
  }

  _handleMouseDown(button: number): void {
    const code = `Mouse${button}`;
    if (!this.held.has(code)) this.justPressed.add(code);
    this.held.add(code);
  }

  _handleMouseUp(button: number): void {
    this.held.delete(`Mouse${button}`);
  }

  reset(): void {
    this.held.clear();
    this.justPressed.clear();
  }

  isDown(code: string): boolean {
    return this.held.has(code);
  }

  wasPressed(code: string): boolean {
    if (this.justPressed.has(code)) {
      this.justPressed.delete(code);
      return true;
    }
    return false;
  }

  mousePos(): Vec2 {
    return new Vec2(this.mouseX, this.mouseY);
  }

  movement(): Vec2 {
    let x = 0;
    let y = 0;
    if (this.isDown('KeyW') || this.isDown('ArrowUp')) y -= 1;
    if (this.isDown('KeyS') || this.isDown('ArrowDown')) y += 1;
    if (this.isDown('KeyA') || this.isDown('ArrowLeft')) x -= 1;
    if (this.isDown('KeyD') || this.isDown('ArrowRight')) x += 1;
    if (x === 0 && y === 0) return new Vec2(0, 0);
    const len = Math.sqrt(x * x + y * y);
    return new Vec2(x / len, y / len);
  }
}

export const Input = new InputManager();
```

- [ ] **Step 4: Run `npm test`, verify 43 passing (40 prior + 3 mouse)**

- [ ] **Step 5: Add a debug crosshair to GameScene**

Read the current `src/scenes/GameScene.ts`, then modify it to add a crosshair at the cursor position in world coords.

Add to imports at the top:
```ts
import { Container, Graphics } from 'pixi.js';
```
(Graphics is already imported in M1.8 — confirm it's there.)

Add a private field declaration after `private debugEnemy: Graphics;`:
```ts
private crosshair: Graphics;
```

Add to the constructor (after the `debugEnemy` setup):
```ts
this.crosshair = new Graphics()
  .moveTo(-8, 0).lineTo(8, 0)
  .moveTo(0, -8).lineTo(0, 8)
  .stroke({ color: 0xffe066, width: 2, alpha: 0.7 });
```

In `enter()`, add the crosshair to the scene root (AFTER particles container so it renders on top):
```ts
this.root.addChild(this.crosshair);
```

In `render(alpha)`, set the crosshair position by converting screen → world. Add at the end of render (after the shake position assignment):
```ts
// crosshair sits in world coords (sibling of player), so subtract base to convert
const m = Input.mousePos();
this.crosshair.position.set(m.x - this.baseX, m.y - this.baseY);
```

(Input is already imported in M1.6; confirm it's there.)

- [ ] **Step 6: Verify**

- `npx tsc --noEmit` clean
- `npm test` — 43 passing
- `npm run lint` silent

- [ ] **Step 7: Commit**

```bash
git add src/input/Input.ts tests/input/Input.test.ts src/scenes/GameScene.ts
git commit -m "feat(input): add mouse tracking + LMB/RMB buttons; debug crosshair"
```

---

## Task M2.4 — Projectile + PrimaryCast (LMB fires)

**Files:**
- Create: `src/entities/Projectile.ts`
- Create: `src/abilities/PrimaryCast.ts`
- Create: `tests/abilities/PrimaryCast.test.ts`
- Modify: `src/entities/Player.ts`
- Modify: `src/scenes/GameScene.ts`

- [ ] **Step 1: Add failing PrimaryCast tests**

Create `tests/abilities/PrimaryCast.test.ts`:
```ts
import { describe, it, expect, beforeEach } from 'vitest';
import { PrimaryCast } from '../../src/abilities/PrimaryCast';
import { Vec2 } from '../../src/util/Vec2';

describe('PrimaryCast', () => {
  let cast: PrimaryCast;
  beforeEach(() => { cast = new PrimaryCast(); });

  it('starts ready', () => {
    expect(cast.canCast()).toBe(true);
  });

  it('tryCast returns shot data when ready', () => {
    const shot = cast.tryCast(new Vec2(0, 0), new Vec2(100, 0));
    expect(shot).not.toBeNull();
    expect(shot!.direction.x).toBeCloseTo(1);
    expect(shot!.direction.y).toBeCloseTo(0);
    expect(shot!.damage).toBeGreaterThan(0);
    expect(shot!.speed).toBeGreaterThan(0);
  });

  it('goes on cooldown after a cast', () => {
    cast.tryCast(new Vec2(0, 0), new Vec2(100, 0));
    expect(cast.canCast()).toBe(false);
    expect(cast.tryCast(new Vec2(0, 0), new Vec2(100, 0))).toBeNull();
  });

  it('recovers after cooldown elapses', () => {
    cast.tryCast(new Vec2(0, 0), new Vec2(100, 0));
    cast.update(0.1);
    expect(cast.canCast()).toBe(false);
    cast.update(0.3);
    expect(cast.canCast()).toBe(true);
  });

  it('tryCast returns null when source and target coincide', () => {
    expect(cast.tryCast(new Vec2(5, 5), new Vec2(5, 5))).toBeNull();
  });

  it('cooldownFraction returns 0..1', () => {
    expect(cast.cooldownFraction()).toBe(1); // ready = fully recovered
    cast.tryCast(new Vec2(0, 0), new Vec2(100, 0));
    expect(cast.cooldownFraction()).toBeLessThan(0.1); // just fired
    cast.update(0.125); // halfway through 0.25s cooldown
    expect(cast.cooldownFraction()).toBeCloseTo(0.5, 1);
  });
});
```

- [ ] **Step 2: Run, verify 6 new failures**

- [ ] **Step 3: Implement PrimaryCast**

Create `src/abilities/PrimaryCast.ts`:
```ts
import { Vec2 } from '../util/Vec2';

const PRIMARY_COOLDOWN = 0.25; // seconds — 4 shots/sec
const PRIMARY_SPEED = 600;     // px/s
const PRIMARY_DAMAGE = 10;

export interface ShotData {
  from: Vec2;
  direction: Vec2;
  speed: number;
  damage: number;
}

export class PrimaryCast {
  private timeSinceLast = PRIMARY_COOLDOWN; // ready at construction

  canCast(): boolean {
    return this.timeSinceLast >= PRIMARY_COOLDOWN;
  }

  update(dt: number): void {
    this.timeSinceLast += dt;
  }

  /** Returns shot data if ready and direction is valid; null otherwise. */
  tryCast(from: Vec2, towardTarget: Vec2): ShotData | null {
    if (!this.canCast()) return null;
    const delta = towardTarget.sub(from);
    if (delta.len() === 0) return null;
    this.timeSinceLast = 0;
    return {
      from,
      direction: delta.normalize(),
      speed: PRIMARY_SPEED,
      damage: PRIMARY_DAMAGE,
    };
  }

  /** Returns 0..1 — 1 means fully recovered and ready. Useful for HUD. */
  cooldownFraction(): number {
    return Math.min(1, this.timeSinceLast / PRIMARY_COOLDOWN);
  }
}
```

- [ ] **Step 4: Run tests, verify 49 passing**

- [ ] **Step 5: Implement Projectile (no tests — pure composition; playtest-verified)**

Create `src/entities/Projectile.ts`:
```ts
import { Graphics } from 'pixi.js';
import { Vec2 } from '../util/Vec2';
import { Poolable } from '../util/Pool';

const PROJECTILE_RADIUS = 6;
const PROJECTILE_MAX_LIFETIME = 1.2; // seconds before auto-expire

export class Projectile implements Poolable {
  active = false;
  pos = new Vec2(0, 0);
  prevPos = new Vec2(0, 0);
  velocity = new Vec2(0, 0);
  damage = 0;
  lifetime = 0;
  readonly radius = PROJECTILE_RADIUS;
  readonly view: Graphics;

  constructor() {
    this.view = new Graphics()
      .circle(0, 0, PROJECTILE_RADIUS)
      .fill(0xffffff);
    this.view.tint = 0xffe066; // sodium yellow via tint so future HitFlash works
    this.view.visible = false;
  }

  /** Activate and configure for flight. Caller has already called Pool.acquire(). */
  fire(from: Vec2, direction: Vec2, speed: number, damage: number): void {
    this.pos = new Vec2(from.x, from.y);
    this.prevPos = new Vec2(from.x, from.y);
    this.velocity = direction.scale(speed);
    this.damage = damage;
    this.lifetime = 0;
    this.view.visible = true;
  }

  /** Returns true if the projectile is still alive after this update. */
  update(dt: number): boolean {
    this.prevPos = new Vec2(this.pos.x, this.pos.y);
    this.pos = this.pos.add(this.velocity.scale(dt));
    this.lifetime += dt;
    if (this.lifetime >= PROJECTILE_MAX_LIFETIME) {
      this.expire();
      return false;
    }
    return true;
  }

  expire(): void {
    this.active = false;
    this.view.visible = false;
  }

  render(alpha: number): void {
    const x = this.prevPos.x + (this.pos.x - this.prevPos.x) * alpha;
    const y = this.prevPos.y + (this.pos.y - this.prevPos.y) * alpha;
    this.view.position.set(x, y);
  }
}
```

- [ ] **Step 6: Add PrimaryCast to Player + cooldown update**

Read `src/entities/Player.ts`, then replace its contents:
```ts
import { Graphics, Container } from 'pixi.js';
import { Vec2 } from '../util/Vec2';
import { Input } from '../input/Input';
import { Dodge } from '../abilities/Dodge';
import { PrimaryCast } from '../abilities/PrimaryCast';

const PLAYER_SPEED = 240;
const PLAYER_RADIUS = 14;

export class Player {
  readonly view: Container;
  pos = new Vec2(0, 0);
  prevPos = new Vec2(0, 0);
  readonly dodge = new Dodge();
  readonly primary = new PrimaryCast();
  private body: Graphics;

  constructor() {
    this.view = new Container();
    this.body = new Graphics().circle(0, 0, PLAYER_RADIUS).fill(0xffe066);
    this.view.addChild(this.body);
  }

  update(dt: number): void {
    this.prevPos = new Vec2(this.pos.x, this.pos.y);

    if (Input.wasPressed('Space')) {
      this.dodge.trigger(Input.movement());
    }
    this.dodge.update(dt);
    this.primary.update(dt);

    const moveInput = Input.movement().scale(PLAYER_SPEED);
    const dash = this.dodge.currentVelocity();
    const total = moveInput.add(dash).scale(dt);
    this.pos = this.pos.add(total);
  }

  render(alpha: number): void {
    const x = this.prevPos.x + (this.pos.x - this.prevPos.x) * alpha;
    const y = this.prevPos.y + (this.pos.y - this.prevPos.y) * alpha;
    this.view.position.set(x, y);
    this.body.tint = this.dodge.isInvulnerable() ? 0xffffff : 0xffe066;
  }
}
```

- [ ] **Step 7: Wire firing into GameScene**

Read current `src/scenes/GameScene.ts` and replace its contents entirely:
```ts
import { Container, Graphics } from 'pixi.js';
import { Scene } from './Scene';
import { Player } from '../entities/Player';
import { Projectile } from '../entities/Projectile';
import { ScreenShake } from '../fx/ScreenShake';
import { ParticleSystem } from '../fx/Particles';
import { HitFlash } from '../fx/HitFlash';
import { Input } from '../input/Input';
import { Vec2 } from '../util/Vec2';
import { Pool } from '../util/Pool';

export class GameScene implements Scene {
  readonly root = new Container();
  private player = new Player();
  private shake = new ScreenShake();
  private particles = new ParticleSystem(300);
  private debugEnemy: Graphics;
  private crosshair: Graphics;
  private projectiles = new Pool<Projectile>(80, () => new Projectile());
  private projectileLayer = new Container();
  private baseX = 0;
  private baseY = 0;

  constructor() {
    this.debugEnemy = new Graphics().circle(0, 0, 20).fill(0xffffff);
    this.debugEnemy.tint = 0xc04060;
    this.debugEnemy.position.set(120, 0);

    this.crosshair = new Graphics()
      .moveTo(-8, 0).lineTo(8, 0)
      .moveTo(0, -8).lineTo(0, 8)
      .stroke({ color: 0xffe066, width: 2, alpha: 0.7 });
  }

  enter(): void {
    this.root.addChild(this.debugEnemy);
    this.root.addChild(this.player.view);
    this.root.addChild(this.projectileLayer);
    this.root.addChild(this.particles.container);
    this.root.addChild(this.crosshair);
    // Projectile views are mounted lazily on first fire (see update()).

    this.recenter();
    window.addEventListener('resize', () => this.recenter());
  }

  private recenter(): void {
    this.baseX = window.innerWidth / 2;
    this.baseY = window.innerHeight / 2;
  }

  exit(): void {
    this.root.removeChildren();
  }

  private screenToWorld(sx: number, sy: number): Vec2 {
    return new Vec2(sx - this.baseX, sy - this.baseY);
  }

  update(dt: number): void {
    this.player.update(dt);
    this.shake.update(dt);
    this.particles.update(dt);
    HitFlash.update(dt);

    // Hold LMB to fire toward cursor (world coords).
    if (Input.isDown('Mouse0')) {
      const target = this.screenToWorld(Input.mousePos().x, Input.mousePos().y);
      const shot = this.player.primary.tryCast(this.player.pos, target);
      if (shot) {
        const p = this.projectiles.acquire();
        if (p) {
          p.fire(shot.from, shot.direction, shot.speed, shot.damage);
          if (!this.projectileLayer.children.includes(p.view)) {
            this.projectileLayer.addChild(p.view);
          }
        }
      }
    }

    // Update projectiles; release expired ones
    this.projectiles.forEachActive((p) => {
      const alive = p.update(dt);
      if (!alive) this.projectiles.release(p);
    });

    // Debug keys
    if (Input.wasPressed('KeyJ')) this.shake.pulse(20);
    if (Input.wasPressed('KeyK')) this.particles.burst(new Vec2(0, 0), 25);
    if (Input.wasPressed('KeyL')) HitFlash.flash(this.debugEnemy);
  }

  render(alpha: number): void {
    this.player.render(alpha);
    this.projectiles.forEachActive((p) => p.render(alpha));

    const o = this.shake.currentOffset();
    this.root.position.set(this.baseX + o.x, this.baseY + o.y);

    const m = Input.mousePos();
    this.crosshair.position.set(m.x - this.baseX, m.y - this.baseY);
  }
}
```

NOTE on projectile sprite mounting: the inline `if (!projectileLayer.children.includes(...))` is O(n) per fire — acceptable at 80-projectile cap, but worth replacing in M2.6 with a proper "add all on construction, toggle visibility" pattern. Leave as-is for M2.4 since this is the simplest correct approach.

- [ ] **Step 8: Verify**

- `npx tsc --noEmit` clean
- `npm test` — 49 passing (43 prior + 6 PrimaryCast)
- `npm run lint` silent

- [ ] **Step 9: Commit**

```bash
git add src/entities/Projectile.ts src/abilities/PrimaryCast.ts tests/abilities/PrimaryCast.test.ts src/entities/Player.ts src/scenes/GameScene.ts
git commit -m "feat(combat): add Projectile + PrimaryCast; hold LMB to fire toward cursor"
```

**Playtest checkpoint:** at this commit, the user can `npm run dev`, move around, and hold LMB — yellow projectiles fly out toward the cursor at 4 shots/sec, fade out at the edge of their lifetime. No collision yet.

---

## Task M2.5 — Husk enemy + ChaseAI + spawn key

**Files:**
- Create: `src/ai/ChaseAI.ts`
- Create: `tests/ai/ChaseAI.test.ts`
- Create: `src/entities/enemies/Husk.ts`
- Modify: `src/scenes/GameScene.ts`
- Delete: `src/ai/.gitkeep`, `src/entities/enemies/.gitkeep` (if either still exists)

- [ ] **Step 1: Add failing ChaseAI tests**

Create `tests/ai/ChaseAI.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { ChaseAI } from '../../src/ai/ChaseAI';
import { Vec2 } from '../../src/util/Vec2';

describe('ChaseAI', () => {
  it('returns velocity vector pointing from self toward target at configured speed', () => {
    const ai = new ChaseAI(100);
    const vel = ai.velocityToward(new Vec2(0, 0), new Vec2(100, 0));
    expect(vel.x).toBeCloseTo(100);
    expect(vel.y).toBeCloseTo(0);
  });

  it('normalizes diagonal direction', () => {
    const ai = new ChaseAI(100);
    const vel = ai.velocityToward(new Vec2(0, 0), new Vec2(100, 100));
    expect(vel.x).toBeCloseTo(100 * Math.SQRT1_2);
    expect(vel.y).toBeCloseTo(100 * Math.SQRT1_2);
  });

  it('returns zero vector when self and target coincide', () => {
    const ai = new ChaseAI(100);
    const vel = ai.velocityToward(new Vec2(5, 5), new Vec2(5, 5));
    expect(vel.x).toBe(0);
    expect(vel.y).toBe(0);
  });
});
```

- [ ] **Step 2: Run, verify 3 new failures**

- [ ] **Step 3: Implement ChaseAI**

Create `src/ai/ChaseAI.ts`:
```ts
import { Vec2 } from '../util/Vec2';

/** Steers an entity toward a target point at a fixed speed. No acceleration, no avoidance. */
export class ChaseAI {
  constructor(public speed: number) {}

  velocityToward(self: Vec2, target: Vec2): Vec2 {
    const delta = target.sub(self);
    if (delta.len() === 0) return new Vec2(0, 0);
    return delta.normalize().scale(this.speed);
  }
}
```

- [ ] **Step 4: Run, verify 52 passing**

- [ ] **Step 5: Implement Husk (no tests — composition; playtest-verified)**

Create `src/entities/enemies/Husk.ts`:
```ts
import { Graphics } from 'pixi.js';
import { Vec2 } from '../../util/Vec2';
import { Poolable } from '../../util/Pool';
import { Health } from '../../components/Health';
import { ChaseAI } from '../../ai/ChaseAI';

const HUSK_SPEED = 90;
const HUSK_HP = 30;
const HUSK_CONTACT_DAMAGE = 10;
const HUSK_RADIUS = 16;
const HUSK_COLOR = 0xc04060;

export class Husk implements Poolable {
  active = false;
  pos = new Vec2(0, 0);
  prevPos = new Vec2(0, 0);
  health = new Health(HUSK_HP);
  ai = new ChaseAI(HUSK_SPEED);
  readonly radius = HUSK_RADIUS;
  readonly contactDamage = HUSK_CONTACT_DAMAGE;
  readonly view: Graphics;

  constructor() {
    // White geometry + tint so HitFlash works (same pattern as M1.8 debug enemy).
    this.view = new Graphics().circle(0, 0, HUSK_RADIUS).fill(0xffffff);
    this.view.tint = HUSK_COLOR;
    this.view.visible = false;
  }

  /** Reset and activate at a world position. */
  spawn(at: Vec2): void {
    this.pos = new Vec2(at.x, at.y);
    this.prevPos = new Vec2(at.x, at.y);
    this.health = new Health(HUSK_HP);
    this.view.visible = true;
    this.view.tint = HUSK_COLOR;
  }

  update(dt: number, playerPos: Vec2): void {
    this.prevPos = new Vec2(this.pos.x, this.pos.y);
    const vel = this.ai.velocityToward(this.pos, playerPos);
    this.pos = this.pos.add(vel.scale(dt));
  }

  despawn(): void {
    this.active = false;
    this.view.visible = false;
  }

  render(alpha: number): void {
    const x = this.prevPos.x + (this.pos.x - this.prevPos.x) * alpha;
    const y = this.prevPos.y + (this.pos.y - this.prevPos.y) * alpha;
    this.view.position.set(x, y);
  }
}
```

- [ ] **Step 6: Wire Husk spawning into GameScene**

Read current `src/scenes/GameScene.ts` and replace its contents:
```ts
import { Container, Graphics } from 'pixi.js';
import { Scene } from './Scene';
import { Player } from '../entities/Player';
import { Projectile } from '../entities/Projectile';
import { Husk } from '../entities/enemies/Husk';
import { ScreenShake } from '../fx/ScreenShake';
import { ParticleSystem } from '../fx/Particles';
import { HitFlash } from '../fx/HitFlash';
import { Input } from '../input/Input';
import { Vec2 } from '../util/Vec2';
import { Pool } from '../util/Pool';

export class GameScene implements Scene {
  readonly root = new Container();
  private player = new Player();
  private shake = new ScreenShake();
  private particles = new ParticleSystem(300);
  private crosshair: Graphics;
  private projectiles = new Pool<Projectile>(80, () => new Projectile());
  private husks = new Pool<Husk>(40, () => new Husk());
  private projectileLayer = new Container();
  private enemyLayer = new Container();
  private baseX = 0;
  private baseY = 0;

  constructor() {
    this.crosshair = new Graphics()
      .moveTo(-8, 0).lineTo(8, 0)
      .moveTo(0, -8).lineTo(0, 8)
      .stroke({ color: 0xffe066, width: 2, alpha: 0.7 });
  }

  enter(): void {
    this.root.addChild(this.enemyLayer);
    this.root.addChild(this.player.view);
    this.root.addChild(this.projectileLayer);
    this.root.addChild(this.particles.container);
    this.root.addChild(this.crosshair);
    // Projectile and Husk views are mounted lazily on first acquire (see update()).

    this.recenter();
    window.addEventListener('resize', () => this.recenter());
  }

  private recenter(): void {
    this.baseX = window.innerWidth / 2;
    this.baseY = window.innerHeight / 2;
  }

  exit(): void {
    this.root.removeChildren();
  }

  private screenToWorld(sx: number, sy: number): Vec2 {
    return new Vec2(sx - this.baseX, sy - this.baseY);
  }

  update(dt: number): void {
    this.player.update(dt);
    this.shake.update(dt);
    this.particles.update(dt);
    HitFlash.update(dt);

    // Hold LMB → fire toward cursor (world coords).
    if (Input.isDown('Mouse0')) {
      const target = this.screenToWorld(Input.mousePos().x, Input.mousePos().y);
      const shot = this.player.primary.tryCast(this.player.pos, target);
      if (shot) {
        const p = this.projectiles.acquire();
        if (p) {
          p.fire(shot.from, shot.direction, shot.speed, shot.damage);
          if (!this.projectileLayer.children.includes(p.view)) {
            this.projectileLayer.addChild(p.view);
          }
        }
      }
    }

    // Press G → spawn a Husk at cursor.
    if (Input.wasPressed('KeyG')) {
      const at = this.screenToWorld(Input.mousePos().x, Input.mousePos().y);
      const h = this.husks.acquire();
      if (h) {
        h.spawn(at);
        if (!this.enemyLayer.children.includes(h.view)) {
          this.enemyLayer.addChild(h.view);
        }
      }
    }

    // Update projectiles; release expired
    this.projectiles.forEachActive((p) => {
      const alive = p.update(dt);
      if (!alive) this.projectiles.release(p);
    });

    // Update Husks; chase the player
    this.husks.forEachActive((h) => {
      h.update(dt, this.player.pos);
    });

    // Debug keys
    if (Input.wasPressed('KeyJ')) this.shake.pulse(20);
    if (Input.wasPressed('KeyK')) this.particles.burst(new Vec2(0, 0), 25);
  }

  render(alpha: number): void {
    this.player.render(alpha);
    this.projectiles.forEachActive((p) => p.render(alpha));
    this.husks.forEachActive((h) => h.render(alpha));

    const o = this.shake.currentOffset();
    this.root.position.set(this.baseX + o.x, this.baseY + o.y);

    const m = Input.mousePos();
    this.crosshair.position.set(m.x - this.baseX, m.y - this.baseY);
  }
}
```

NOTE: The static pink debug enemy and the L key trigger from M1.8 are removed — replaced by real Husks spawned with G. HitFlash will be used on real Husks in M2.6.

- [ ] **Step 7: Verify**

- `npx tsc --noEmit` clean
- `npm test` — 52 passing
- `npm run lint` silent

- [ ] **Step 8: Commit**

```bash
git add src/ai/ChaseAI.ts tests/ai/ChaseAI.test.ts src/entities/enemies/Husk.ts src/scenes/GameScene.ts
git commit -m "feat(enemy): add Husk with ChaseAI; press G to spawn at cursor"
```

Include `.gitkeep` deletions in `src/ai/` and `src/entities/enemies/` if they exist.

**Playtest checkpoint:** at this commit, press G near the cursor — a pink Husk spawns and starts chasing the player. Projectiles still pass through (no collision yet). Husks pile up; the L key debug trigger is gone.

---

## Task M2.6 — CollisionSystem + CombatSystem + bidirectional damage

**Files:**
- Create: `src/systems/CollisionSystem.ts`
- Create: `tests/systems/CollisionSystem.test.ts`
- Create: `src/systems/CombatSystem.ts`
- Create: `tests/systems/CombatSystem.test.ts`
- Modify: `src/entities/Player.ts`
- Modify: `src/scenes/GameScene.ts`
- Delete: `src/systems/.gitkeep` (if exists)

- [ ] **Step 1: Add failing CollisionSystem tests**

Create `tests/systems/CollisionSystem.test.ts`:
```ts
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
```

- [ ] **Step 2: Run, verify 5 new failures**

- [ ] **Step 3: Implement CollisionSystem**

Create `src/systems/CollisionSystem.ts`:
```ts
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
```

- [ ] **Step 4: Run, verify 57 passing**

- [ ] **Step 5: Add failing CombatSystem tests**

Create `tests/systems/CombatSystem.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { CombatSystem } from '../../src/systems/CombatSystem';
import { Health } from '../../src/components/Health';

describe('CombatSystem', () => {
  it('drain returns empty array initially', () => {
    const cs = new CombatSystem();
    expect(cs.drain()).toEqual([]);
  });

  it('hit applies damage and emits an event', () => {
    const cs = new CombatSystem();
    const target = { health: new Health(50) };
    cs.hit(target, 10);
    expect(target.health.current).toBe(40);
    const events = cs.drain();
    expect(events.length).toBe(1);
    expect(events[0]?.damage).toBe(10);
    expect(events[0]?.killed).toBe(false);
  });

  it('hit that reduces HP to zero reports killed=true', () => {
    const cs = new CombatSystem();
    const target = { health: new Health(10) };
    cs.hit(target, 50);
    const events = cs.drain();
    expect(events[0]?.killed).toBe(true);
  });

  it('hit on an already-dead target is ignored', () => {
    const cs = new CombatSystem();
    const target = { health: new Health(10) };
    cs.hit(target, 50); // kills
    cs.drain();
    cs.hit(target, 50); // no-op
    expect(cs.drain()).toEqual([]);
  });

  it('drain clears events between calls', () => {
    const cs = new CombatSystem();
    const t = { health: new Health(100) };
    cs.hit(t, 10);
    expect(cs.drain().length).toBe(1);
    expect(cs.drain().length).toBe(0);
  });
});
```

- [ ] **Step 6: Run, verify 5 new failures**

- [ ] **Step 7: Implement CombatSystem**

Create `src/systems/CombatSystem.ts`:
```ts
import { Health } from '../components/Health';

export interface Damageable {
  health: Health;
}

export interface HitEvent {
  target: Damageable;
  damage: number;
  killed: boolean;
}

/**
 * Centralized damage application. Callers invoke `hit(target, amount)`; events are
 * queued and drained by the scene each frame to trigger FX (hit-flash, particles,
 * damage numbers) in one place.
 */
export class CombatSystem {
  private events: HitEvent[] = [];

  hit(target: Damageable, damage: number): void {
    if (target.health.isDead()) return;
    target.health.damage(damage);
    this.events.push({
      target,
      damage,
      killed: target.health.isDead(),
    });
  }

  drain(): HitEvent[] {
    const out = this.events;
    this.events = [];
    return out;
  }
}
```

- [ ] **Step 8: Run, verify 62 passing**

- [ ] **Step 9: Add `damage` and `health` to Player**

Read `src/entities/Player.ts` and replace its contents:
```ts
import { Graphics, Container } from 'pixi.js';
import { Vec2 } from '../util/Vec2';
import { Input } from '../input/Input';
import { Dodge } from '../abilities/Dodge';
import { PrimaryCast } from '../abilities/PrimaryCast';
import { Health } from '../components/Health';

const PLAYER_SPEED = 240;
const PLAYER_RADIUS = 14;
const PLAYER_MAX_HP = 100;

export class Player {
  readonly view: Container;
  pos = new Vec2(0, 0);
  prevPos = new Vec2(0, 0);
  readonly dodge = new Dodge();
  readonly primary = new PrimaryCast();
  health = new Health(PLAYER_MAX_HP);
  readonly radius = PLAYER_RADIUS;
  private body: Graphics;

  constructor() {
    this.view = new Container();
    this.body = new Graphics().circle(0, 0, PLAYER_RADIUS).fill(0xffffff);
    this.body.tint = 0xffe066;
    this.view.addChild(this.body);
  }

  /** Apply damage unless dodge is granting i-frames. */
  damage(amount: number): boolean {
    if (this.dodge.isInvulnerable()) return false;
    if (this.health.isDead()) return false;
    this.health.damage(amount);
    return true;
  }

  update(dt: number): void {
    this.prevPos = new Vec2(this.pos.x, this.pos.y);

    if (Input.wasPressed('Space')) {
      this.dodge.trigger(Input.movement());
    }
    this.dodge.update(dt);
    this.primary.update(dt);

    const moveInput = Input.movement().scale(PLAYER_SPEED);
    const dash = this.dodge.currentVelocity();
    const total = moveInput.add(dash).scale(dt);
    this.pos = this.pos.add(total);
  }

  render(alpha: number): void {
    const x = this.prevPos.x + (this.pos.x - this.prevPos.x) * alpha;
    const y = this.prevPos.y + (this.pos.y - this.prevPos.y) * alpha;
    this.view.position.set(x, y);
    // Body geometry is white; tint produces yellow normally, white during i-frames.
    this.body.tint = this.dodge.isInvulnerable() ? 0xffffff : 0xffe066;
  }
}
```

NOTE on Player body color change: changed from baked-yellow `fill(0xffe066)` to white-paint + tint pattern. This makes the i-frame tint toggle work the same way HitFlash works, and lays groundwork for HitFlash to work on the Player if we ever need it.

- [ ] **Step 10: Wire collision and combat into GameScene**

Read `src/scenes/GameScene.ts` and replace its contents:
```ts
import { Container, Graphics } from 'pixi.js';
import { Scene } from './Scene';
import { Player } from '../entities/Player';
import { Projectile } from '../entities/Projectile';
import { Husk } from '../entities/enemies/Husk';
import { ScreenShake } from '../fx/ScreenShake';
import { ParticleSystem } from '../fx/Particles';
import { HitFlash } from '../fx/HitFlash';
import { Input } from '../input/Input';
import { Vec2 } from '../util/Vec2';
import { Pool } from '../util/Pool';
import { CollisionSystem } from '../systems/CollisionSystem';
import { CombatSystem } from '../systems/CombatSystem';

export class GameScene implements Scene {
  readonly root = new Container();
  private player = new Player();
  private shake = new ScreenShake();
  private particles = new ParticleSystem(300);
  private crosshair: Graphics;
  private projectiles = new Pool<Projectile>(80, () => new Projectile());
  private husks = new Pool<Husk>(40, () => new Husk());
  private projectileLayer = new Container();
  private enemyLayer = new Container();
  private collisions = new CollisionSystem();
  private combat = new CombatSystem();
  private baseX = 0;
  private baseY = 0;

  constructor() {
    this.crosshair = new Graphics()
      .moveTo(-8, 0).lineTo(8, 0)
      .moveTo(0, -8).lineTo(0, 8)
      .stroke({ color: 0xffe066, width: 2, alpha: 0.7 });
  }

  enter(): void {
    this.root.addChild(this.enemyLayer);
    this.root.addChild(this.player.view);
    this.root.addChild(this.projectileLayer);
    this.root.addChild(this.particles.container);
    this.root.addChild(this.crosshair);

    this.recenter();
    window.addEventListener('resize', () => this.recenter());
  }

  private recenter(): void {
    this.baseX = window.innerWidth / 2;
    this.baseY = window.innerHeight / 2;
  }

  exit(): void {
    this.root.removeChildren();
  }

  private screenToWorld(sx: number, sy: number): Vec2 {
    return new Vec2(sx - this.baseX, sy - this.baseY);
  }

  private fireProjectile(): void {
    const target = this.screenToWorld(Input.mousePos().x, Input.mousePos().y);
    const shot = this.player.primary.tryCast(this.player.pos, target);
    if (!shot) return;
    const p = this.projectiles.acquire();
    if (!p) return;
    p.fire(shot.from, shot.direction, shot.speed, shot.damage);
    if (!this.projectileLayer.children.includes(p.view)) {
      this.projectileLayer.addChild(p.view);
    }
  }

  private spawnHusk(): void {
    const at = this.screenToWorld(Input.mousePos().x, Input.mousePos().y);
    const h = this.husks.acquire();
    if (!h) return;
    h.spawn(at);
    if (!this.enemyLayer.children.includes(h.view)) {
      this.enemyLayer.addChild(h.view);
    }
  }

  update(dt: number): void {
    this.player.update(dt);
    this.shake.update(dt);
    this.particles.update(dt);
    HitFlash.update(dt);

    if (Input.isDown('Mouse0')) this.fireProjectile();
    if (Input.wasPressed('KeyG')) this.spawnHusk();

    // Update projectiles
    this.projectiles.forEachActive((p) => {
      if (!p.update(dt)) this.projectiles.release(p);
    });

    // Update Husks
    this.husks.forEachActive((h) => {
      h.update(dt, this.player.pos);
    });

    // Collision: projectiles vs husks. Build active lists.
    const activeProjectiles: Projectile[] = [];
    this.projectiles.forEachActive((p) => activeProjectiles.push(p));
    const activeHusks: Husk[] = [];
    this.husks.forEachActive((h) => activeHusks.push(h));

    // Projectile (pos, radius) vs Husk (pos, radius)
    // Each projectile that hits a husk: apply damage, expire the projectile.
    const projVsHusk = this.collisions.pairs(activeProjectiles, activeHusks);
    for (const [proj, husk] of projVsHusk) {
      if (!proj.active || husk.health.isDead()) continue;
      this.combat.hit(husk, proj.damage);
      proj.expire();
      this.projectiles.release(proj);
    }

    // Husk vs Player (single entity)
    const huskVsPlayer = this.collisions.pairs(activeHusks, [this.player]);
    for (const [husk, player] of huskVsPlayer) {
      if (husk.health.isDead()) continue;
      const applied = player.damage(husk.contactDamage);
      if (applied) {
        this.shake.pulse(8);
      }
    }

    // Drain combat events → trigger FX (hit-flash, particles, death cleanup)
    for (const ev of this.combat.drain()) {
      const target = ev.target as Husk; // M2: only husks emit events through this path
      HitFlash.flash(target.view);
      if (ev.killed) {
        this.particles.burst(target.pos, 18, 0xc04060);
        this.shake.pulse(12);
        target.despawn();
        this.husks.release(target);
      }
    }

    // Debug
    if (Input.wasPressed('KeyJ')) this.shake.pulse(20);
    if (Input.wasPressed('KeyK')) this.particles.burst(new Vec2(0, 0), 25);
  }

  render(alpha: number): void {
    this.player.render(alpha);
    this.projectiles.forEachActive((p) => p.render(alpha));
    this.husks.forEachActive((h) => h.render(alpha));

    const o = this.shake.currentOffset();
    this.root.position.set(this.baseX + o.x, this.baseY + o.y);

    const m = Input.mousePos();
    this.crosshair.position.set(m.x - this.baseX, m.y - this.baseY);
  }
}
```

NOTE on the `target as Husk` cast: at M2 only Husks emit damage events through CombatSystem. When M3 adds more enemy types, we'll generalize the FX-on-hit dispatch (likely by adding a `view: Container` to the Damageable interface or by having entities self-flash via a callback). For now the cast is honest because the only `Damageable` reaching `combat.hit()` is a Husk.

- [ ] **Step 11: Verify**

- `npx tsc --noEmit` clean
- `npm test` — 62 passing
- `npm run lint` silent

- [ ] **Step 12: Commit**

```bash
git add src/systems/ tests/systems/ src/entities/Player.ts src/scenes/GameScene.ts
git commit -m "feat(combat): bidirectional damage via CollisionSystem + CombatSystem"
```

**Playtest checkpoint:** spawn Husks (G), hit them with projectiles (LMB hold) — they flash white on hit, burst into pink particles + screen shake on death, and disappear. Husks touching the player deal damage (player turns silently invulnerable for the dodge i-frame window) — but the player has no visible HP bar yet, so you'll have to count.

---

## Task M2.7 — DamageNumber FX

**Files:**
- Create: `src/fx/DamageNumber.ts`
- Modify: `src/scenes/GameScene.ts`

No new tests — visual-only, playtest-verified.

- [ ] **Step 1: Implement DamageNumberSystem**

Create `src/fx/DamageNumber.ts`:
```ts
import { Container, Text } from 'pixi.js';
import { Vec2 } from '../util/Vec2';
import { Pool, Poolable } from '../util/Pool';

const DMG_NUM_LIFE = 0.8;
const DMG_NUM_RISE = -80;  // px/s — negative = upward
const DMG_NUM_FRICTION = 0.92;

class DmgNum implements Poolable {
  active = false;
  x = 0;
  y = 0;
  vy = 0;
  life = 0;
  readonly text: Text;

  constructor() {
    this.text = new Text({
      text: '0',
      style: {
        fill: 0xffffff,
        fontSize: 18,
        fontFamily: 'Arial',
        fontWeight: 'bold',
        stroke: { color: 0x000000, width: 3 },
      },
    });
    this.text.anchor.set(0.5);
    this.text.visible = false;
  }
}

export class DamageNumberSystem {
  readonly container = new Container();
  private pool: Pool<DmgNum>;

  constructor(size = 40) {
    this.pool = new Pool<DmgNum>(size, () => {
      const n = new DmgNum();
      this.container.addChild(n.text);
      return n;
    });
  }

  spawn(at: Vec2, amount: number, color = 0xffffff): void {
    const n = this.pool.acquire();
    if (!n) return;
    n.x = at.x + (Math.random() - 0.5) * 20;
    n.y = at.y - 10;
    n.vy = DMG_NUM_RISE;
    n.life = 0;
    n.text.text = String(Math.round(amount));
    n.text.style.fill = color;
    n.text.position.set(n.x, n.y);
    n.text.visible = true;
    n.text.alpha = 1;
  }

  update(dt: number): void {
    this.pool.forEachActive((n) => {
      n.life += dt;
      if (n.life >= DMG_NUM_LIFE) {
        n.text.visible = false;
        this.pool.release(n);
        return;
      }
      n.y += n.vy * dt;
      n.vy *= DMG_NUM_FRICTION;
      n.text.position.set(n.x, n.y);
      n.text.alpha = 1 - n.life / DMG_NUM_LIFE;
    });
  }
}
```

- [ ] **Step 2: Wire into GameScene**

In `src/scenes/GameScene.ts`, add import:
```ts
import { DamageNumberSystem } from '../fx/DamageNumber';
```

Add field after `private particles`:
```ts
private damageNumbers = new DamageNumberSystem(40);
```

In `enter()`, add the damage numbers container after particles:
```ts
this.root.addChild(this.damageNumbers.container);
```

In `update()`, add the update call after `this.particles.update(dt)`:
```ts
this.damageNumbers.update(dt);
```

In the combat-event-drain loop, replace:
```ts
for (const ev of this.combat.drain()) {
  const target = ev.target as Husk;
  HitFlash.flash(target.view);
  if (ev.killed) {
    this.particles.burst(target.pos, 18, 0xc04060);
    this.shake.pulse(12);
    target.despawn();
    this.husks.release(target);
  }
}
```
with:
```ts
for (const ev of this.combat.drain()) {
  const target = ev.target as Husk;
  HitFlash.flash(target.view);
  this.damageNumbers.spawn(target.pos, ev.damage, 0xffe066);
  if (ev.killed) {
    this.particles.burst(target.pos, 18, 0xc04060);
    this.shake.pulse(12);
    target.despawn();
    this.husks.release(target);
  }
}
```

- [ ] **Step 3: Verify**

- `npx tsc --noEmit` clean
- `npm test` — 62 passing (no new tests)
- `npm run lint` silent

- [ ] **Step 4: Commit**

```bash
git add src/fx/DamageNumber.ts src/scenes/GameScene.ts
git commit -m "feat(fx): floating damage numbers on hit"
```

**Playtest checkpoint:** numbers fly up from Husks when shot, fade out over ~0.8s.

---

## Task M2.8 — HUD (HP bar + cast cooldown + run timer)

**Files:**
- Create: `src/ui/HUD.ts`
- Modify: `src/scenes/GameScene.ts`
- Delete: `src/ui/.gitkeep` (if exists)

No new tests — visual, playtest-verified.

- [ ] **Step 1: Implement HUD**

Create `src/ui/HUD.ts`:
```ts
import { Container, Graphics, Text } from 'pixi.js';

const PAD = 20;
const HP_WIDTH = 240;
const HP_HEIGHT = 18;
const COOLDOWN_RADIUS = 22;

export class HUD {
  readonly container = new Container();
  private hpBg: Graphics;
  private hpFg: Graphics;
  private hpLabel: Text;
  private timerText: Text;
  private cooldownIndicator: Graphics;
  private cooldownLabel: Text;

  constructor() {
    // HP bar (top-left)
    this.hpBg = new Graphics()
      .rect(0, 0, HP_WIDTH, HP_HEIGHT)
      .fill({ color: 0x000000, alpha: 0.5 });
    this.hpBg.position.set(PAD, PAD);

    this.hpFg = new Graphics()
      .rect(0, 0, HP_WIDTH, HP_HEIGHT)
      .fill(0xffe066);
    this.hpFg.position.set(PAD, PAD);

    this.hpLabel = new Text({
      text: 'HP',
      style: { fill: 0xffffff, fontSize: 11, fontFamily: 'Arial', fontWeight: 'bold' },
    });
    this.hpLabel.position.set(PAD + 6, PAD + 3);

    // Run timer (top-right)
    this.timerText = new Text({
      text: '0:00',
      style: { fill: 0xffffff, fontSize: 22, fontFamily: 'monospace' },
    });
    this.timerText.anchor.set(1, 0);

    // Cooldown indicator (bottom-left)
    this.cooldownIndicator = new Graphics();
    this.cooldownLabel = new Text({
      text: 'LMB',
      style: { fill: 0xffffff, fontSize: 10, fontFamily: 'Arial', fontWeight: 'bold' },
    });
    this.cooldownLabel.anchor.set(0.5);

    this.container.addChild(this.hpBg, this.hpFg, this.hpLabel, this.timerText, this.cooldownIndicator, this.cooldownLabel);

    this.resize(window.innerWidth, window.innerHeight);
  }

  setHpFraction(f: number): void {
    this.hpFg.scale.x = Math.max(0, Math.min(1, f));
  }

  setRunTime(seconds: number): void {
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    this.timerText.text = `${m}:${s.toString().padStart(2, '0')}`;
  }

  /** fraction = 0 means just fired (empty indicator), 1 means fully recovered. */
  setCastCooldown(fraction: number): void {
    this.cooldownIndicator.clear();
    // Background ring
    this.cooldownIndicator
      .circle(0, 0, COOLDOWN_RADIUS)
      .fill({ color: 0x000000, alpha: 0.5 });
    // Foreground arc — full circle when ready, shrinking wedge when on cooldown
    if (fraction >= 1) {
      this.cooldownIndicator.circle(0, 0, COOLDOWN_RADIUS - 3).fill(0xffe066);
    } else if (fraction > 0) {
      // Approximate radial sweep: draw an arc filled wedge
      this.cooldownIndicator.moveTo(0, 0);
      this.cooldownIndicator.arc(0, 0, COOLDOWN_RADIUS - 3, -Math.PI / 2, -Math.PI / 2 + fraction * Math.PI * 2);
      this.cooldownIndicator.lineTo(0, 0);
      this.cooldownIndicator.fill(0xffe066);
    }
  }

  resize(width: number, height: number): void {
    this.timerText.position.set(width - PAD, PAD);
    this.cooldownIndicator.position.set(PAD + COOLDOWN_RADIUS, height - PAD - COOLDOWN_RADIUS);
    this.cooldownLabel.position.set(PAD + COOLDOWN_RADIUS, height - PAD - COOLDOWN_RADIUS);
  }
}
```

- [ ] **Step 2: Wire HUD into GameScene with a UI layer that doesn't shake**

Read `src/scenes/GameScene.ts` and modify the structure to add a non-shaking UI layer. Replace the file with:

```ts
import { Container, Graphics } from 'pixi.js';
import { Scene } from './Scene';
import { Player } from '../entities/Player';
import { Projectile } from '../entities/Projectile';
import { Husk } from '../entities/enemies/Husk';
import { ScreenShake } from '../fx/ScreenShake';
import { ParticleSystem } from '../fx/Particles';
import { HitFlash } from '../fx/HitFlash';
import { DamageNumberSystem } from '../fx/DamageNumber';
import { Input } from '../input/Input';
import { Vec2 } from '../util/Vec2';
import { Pool } from '../util/Pool';
import { CollisionSystem } from '../systems/CollisionSystem';
import { CombatSystem } from '../systems/CombatSystem';
import { HUD } from '../ui/HUD';

export class GameScene implements Scene {
  readonly root = new Container();
  private world = new Container();  // shakes
  private ui = new Container();     // does not shake

  private player = new Player();
  private shake = new ScreenShake();
  private particles = new ParticleSystem(300);
  private damageNumbers = new DamageNumberSystem(40);
  private crosshair: Graphics;
  private projectiles = new Pool<Projectile>(80, () => new Projectile());
  private husks = new Pool<Husk>(40, () => new Husk());
  private projectileLayer = new Container();
  private enemyLayer = new Container();
  private collisions = new CollisionSystem();
  private combat = new CombatSystem();
  private hud = new HUD();
  private baseX = 0;
  private baseY = 0;
  private runTime = 0;

  constructor() {
    this.crosshair = new Graphics()
      .moveTo(-8, 0).lineTo(8, 0)
      .moveTo(0, -8).lineTo(0, 8)
      .stroke({ color: 0xffe066, width: 2, alpha: 0.7 });
  }

  enter(): void {
    this.root.addChild(this.world);
    this.root.addChild(this.ui);

    this.world.addChild(this.enemyLayer);
    this.world.addChild(this.player.view);
    this.world.addChild(this.projectileLayer);
    this.world.addChild(this.particles.container);
    this.world.addChild(this.damageNumbers.container);
    this.world.addChild(this.crosshair);

    this.ui.addChild(this.hud.container);

    this.recenter();
    window.addEventListener('resize', () => this.recenter());
  }

  private recenter(): void {
    this.baseX = window.innerWidth / 2;
    this.baseY = window.innerHeight / 2;
    this.hud.resize(window.innerWidth, window.innerHeight);
  }

  exit(): void {
    this.root.removeChildren();
  }

  private screenToWorld(sx: number, sy: number): Vec2 {
    return new Vec2(sx - this.baseX, sy - this.baseY);
  }

  private fireProjectile(): void {
    const target = this.screenToWorld(Input.mousePos().x, Input.mousePos().y);
    const shot = this.player.primary.tryCast(this.player.pos, target);
    if (!shot) return;
    const p = this.projectiles.acquire();
    if (!p) return;
    p.fire(shot.from, shot.direction, shot.speed, shot.damage);
    if (!this.projectileLayer.children.includes(p.view)) {
      this.projectileLayer.addChild(p.view);
    }
  }

  private spawnHusk(): void {
    const at = this.screenToWorld(Input.mousePos().x, Input.mousePos().y);
    const h = this.husks.acquire();
    if (!h) return;
    h.spawn(at);
    if (!this.enemyLayer.children.includes(h.view)) {
      this.enemyLayer.addChild(h.view);
    }
  }

  update(dt: number): void {
    this.runTime += dt;

    this.player.update(dt);
    this.shake.update(dt);
    this.particles.update(dt);
    this.damageNumbers.update(dt);
    HitFlash.update(dt);

    if (Input.isDown('Mouse0')) this.fireProjectile();
    if (Input.wasPressed('KeyG')) this.spawnHusk();

    this.projectiles.forEachActive((p) => {
      if (!p.update(dt)) this.projectiles.release(p);
    });

    this.husks.forEachActive((h) => {
      h.update(dt, this.player.pos);
    });

    const activeProjectiles: Projectile[] = [];
    this.projectiles.forEachActive((p) => activeProjectiles.push(p));
    const activeHusks: Husk[] = [];
    this.husks.forEachActive((h) => activeHusks.push(h));

    const projVsHusk = this.collisions.pairs(activeProjectiles, activeHusks);
    for (const [proj, husk] of projVsHusk) {
      if (!proj.active || husk.health.isDead()) continue;
      this.combat.hit(husk, proj.damage);
      proj.expire();
      this.projectiles.release(proj);
    }

    const huskVsPlayer = this.collisions.pairs(activeHusks, [this.player]);
    for (const [husk, player] of huskVsPlayer) {
      if (husk.health.isDead()) continue;
      const applied = player.damage(husk.contactDamage);
      if (applied) {
        this.shake.pulse(8);
      }
    }

    for (const ev of this.combat.drain()) {
      const target = ev.target as Husk;
      HitFlash.flash(target.view);
      this.damageNumbers.spawn(target.pos, ev.damage, 0xffe066);
      if (ev.killed) {
        this.particles.burst(target.pos, 18, 0xc04060);
        this.shake.pulse(12);
        target.despawn();
        this.husks.release(target);
      }
    }

    // HUD updates
    this.hud.setHpFraction(this.player.health.fraction());
    this.hud.setRunTime(this.runTime);
    this.hud.setCastCooldown(this.player.primary.cooldownFraction());

    if (Input.wasPressed('KeyJ')) this.shake.pulse(20);
    if (Input.wasPressed('KeyK')) this.particles.burst(new Vec2(0, 0), 25);
  }

  render(alpha: number): void {
    this.player.render(alpha);
    this.projectiles.forEachActive((p) => p.render(alpha));
    this.husks.forEachActive((h) => h.render(alpha));

    // Shake only the world layer
    const o = this.shake.currentOffset();
    this.world.position.set(this.baseX + o.x, this.baseY + o.y);

    // Crosshair lives in world coords (sibling of player), uses unshaken base
    const m = Input.mousePos();
    this.crosshair.position.set(m.x - this.baseX, m.y - this.baseY);
  }
}
```

- [ ] **Step 3: Verify**

- `npx tsc --noEmit` clean
- `npm test` — 62 passing
- `npm run lint` silent

- [ ] **Step 4: Commit**

```bash
git add src/ui/HUD.ts src/scenes/GameScene.ts
git commit -m "feat(ui): add HUD (HP bar + cast cooldown indicator + run timer)"
```

Include `src/ui/.gitkeep` deletion if present.

**Playtest checkpoint:** HP bar top-left depletes as Husks hit you; run timer counts up top-right; cooldown indicator bottom-left fills as primary cast recharges. HUD does NOT shake with the world.

---

## Task M2.9 — Player death freeze

**Files:**
- Modify: `src/scenes/GameScene.ts`

No new tests — visual state, playtest-verified.

- [ ] **Step 1: Add death-detection and freeze logic to GameScene**

Read `src/scenes/GameScene.ts`. Make these targeted changes:

Add a field after `runTime`:
```ts
private dimOverlay: Graphics | null = null;
```

In `enter()`, add (after `this.ui.addChild(this.hud.container);`):
```ts
this.dimOverlay = new Graphics();
this.ui.addChild(this.dimOverlay);
this.dimOverlay.visible = false;
```

Add to imports at the top (Graphics is already imported):
```ts
// no new imports needed
```

At the **top of `update(dt)`**, BEFORE `this.runTime += dt;`, add:
```ts
// Player dead → freeze gameplay. FX (shake, particles, damage numbers) still tick
// so any in-flight effects finish gracefully.
if (this.player.health.isDead()) {
  this.shake.update(dt);
  this.particles.update(dt);
  this.damageNumbers.update(dt);
  HitFlash.update(dt);
  this.showDimOverlay();
  return;
}
```

Add a private method to GameScene (before `render`):
```ts
private showDimOverlay(): void {
  if (!this.dimOverlay) return;
  this.dimOverlay.clear();
  this.dimOverlay
    .rect(0, 0, window.innerWidth, window.innerHeight)
    .fill({ color: 0x000000, alpha: 0.5 });
  this.dimOverlay.visible = true;
}
```

Also update `recenter()` to resize the overlay (append, don't replace):
```ts
private recenter(): void {
  this.baseX = window.innerWidth / 2;
  this.baseY = window.innerHeight / 2;
  this.hud.resize(window.innerWidth, window.innerHeight);
  if (this.dimOverlay && this.dimOverlay.visible) this.showDimOverlay();
}
```

- [ ] **Step 2: Verify**

- `npx tsc --noEmit` clean
- `npm test` — 62 passing
- `npm run lint` silent

- [ ] **Step 3: Commit**

```bash
git add src/scenes/GameScene.ts
git commit -m "feat(scene): freeze and dim world on player death (game-over screen comes in M5)"
```

**Playtest checkpoint:** stand still next to a Husk and let it kill you. World freezes (enemies stop moving, projectiles stop), screen dims to 50% black, HP bar reads 0. No game-over screen yet — that's M5.

---

## M2 Acceptance Playtest

Run from `C:\Users\suhy2\projects\game-portfolio`:

```bash
npm run dev
```

Open the browser to `http://localhost:5173/` and verify:

1. **Movement + dodge still work** (M1 regressions: WASD movement, Space dodge, J/K debug keys still functional)
2. **Crosshair tracks cursor** — yellow `+` follows the mouse in world coords
3. **Hold LMB → projectiles** — yellow circles fly out toward cursor at ~4 shots/sec; cast cooldown indicator (bottom-left) fills as you fire
4. **Press G → spawn Husk** — pink circle appears at cursor, starts chasing player
5. **Projectiles damage Husks** — hit-flash on hit, damage numbers (yellow "10") rise from the hit point, Husks die after 3 hits (pink burst + screen shake on kill, then they vanish)
6. **Husks damage player** — touching the player drops HP bar; small screen shake on contact; dodge i-frames protect (no damage during dodge)
7. **HUD** — HP bar top-left, run timer top-right counts up, cast cooldown indicator bottom-left fills
8. **HUD doesn't shake** when world shakes
9. **Player death freeze** — get killed; world stops, screen dims, HP bar empty
10. **30+ Husks at once stays at 60fps** — spam G to spawn ~30 Husks, hold LMB to fire 50+ projectiles, watch frame rate in F12 → Performance Monitor

All Vitest tests pass: `npm test` → green, **62 tests**.

If all checked, M2 complete. Re-invoke `superpowers:writing-plans` for M3 (all 5 enemy types + wave spawning).

---

## Risks Carried Forward

- **Resize listener leak in GameScene.enter()** — still present from M1. Scene transitions land at M8; revisit then.
- **`target as Husk` cast in combat-event drain** — works for M2 (only Husks emit events). At M3 we'll generalize via `Damageable & { view: Container; pos: Vec2 }` interface.
- **`projectileLayer.children.includes(p.view)` is O(n) per fire** — fine at 80-projectile cap; revisit if perf shows up.
- **Vec2 allocation churn** — flagged in M1.4 review; still latent. Will reassess at M3 with 30+ enemies all calling Vec2.add per frame.

---

*End of M2 plan.*
