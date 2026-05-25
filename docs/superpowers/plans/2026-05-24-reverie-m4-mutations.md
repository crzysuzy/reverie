# REVERIE M4 — Absorption + Mutations Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn REVERIE from "shoot dudes" into a roguelike. Every enemy killed drops an essence; absorbing 5 essences pauses the game and offers 3 mutation cards; picking 1 transforms how the primary cast works. 8 mutations available, one-of-each per run.

**Architecture:** Mutations are pure functions over a `ShotPlan` (description of what a cast produces) + optional on-hit/on-kill hooks. No central "MutationManager" with branching — the active mutation list reduces a base plan into the final plan each frame, and hooks fire side-effects in the existing handleProjectileHits loop. The picker UI is a state in GameScene that early-returns the update loop while open.

**Tech Stack:** PixiJS 8, TypeScript strict, Vitest. Same patterns as M3 (Pool, white-paint+tint, prevPos interpolation).

---

## File Structure

**New files:**
- `src/entities/Essence.ts` — drop-on-kill collectible with magnet pull
- `src/abilities/ShotPlan.ts` — description of what a cast produces (replaces the old ShotData)
- `src/abilities/Mutation.ts` — Mutation interface + base plan
- `src/abilities/MutationDeck.ts` — one-of-each draw logic
- `src/content/mutations.ts` — the 8 mutation definitions
- `src/systems/EssenceTracker.ts` — absorb counter + threshold detection
- `src/ui/MutationCard.ts` — single card view
- `src/ui/MutationPicker.ts` — overlay with 3 cards
- `src/util/colorBlend.ts` — average RGB blend across N colors
- `tests/abilities/ShotPlan.test.ts`
- `tests/abilities/MutationDeck.test.ts`
- `tests/content/mutations.test.ts`
- `tests/systems/EssenceTracker.test.ts`
- `tests/util/colorBlend.test.ts`

**Modified files:**
- `src/abilities/PrimaryCast.ts` — returns ShotPlan, no longer ShotData
- `src/entities/Projectile.ts` — gains pierce, homing, color, lifetime configurability
- `src/entities/Player.ts` — radius accessible for magnet (already public), exposed for hooks
- `src/scenes/GameScene.ts` — picker state, essence pool, mutation pipeline integration
- `src/ui/HUD.ts` — essence counter + active mutation icon row

**Total new TDD tests:** ~25.

---

## Task M4.1 — Essence entity + drop on kill

Essence is a small collectible orb that drops when an enemy dies. It has a 10s lifetime, gentle magnet pull toward the player when within 80px, and is absorbed on overlap with the player.

**Files:**
- Create: `src/entities/Essence.ts`
- Modify: `src/scenes/GameScene.ts`

- [ ] **Step 1: Create Essence**

Create `src/entities/Essence.ts`:
```ts
import { Graphics } from 'pixi.js';
import { Vec2 } from '../util/Vec2';
import { Poolable } from '../util/Pool';

const ESSENCE_RADIUS = 6;
const ESSENCE_LIFETIME = 10;       // seconds before despawn if uncollected
const MAGNET_RANGE = 80;            // pull begins within this radius
const MAGNET_MAX_SPEED = 400;       // px/s pull at 0 distance (scales linearly with proximity)
const ESSENCE_COLOR = 0xc0a0ff;    // soft lavender — distinct from shots and enemies

export class Essence implements Poolable {
  active = false;
  pos = new Vec2(0, 0);
  prevPos = new Vec2(0, 0);
  lifetime = 0;
  readonly radius = ESSENCE_RADIUS;
  readonly view: Graphics;

  constructor() {
    this.view = new Graphics().circle(0, 0, ESSENCE_RADIUS).fill(0xffffff);
    this.view.tint = ESSENCE_COLOR;
    this.view.visible = false;
  }

  spawn(at: Vec2): void {
    this.pos = new Vec2(at.x, at.y);
    this.prevPos = new Vec2(at.x, at.y);
    this.lifetime = 0;
    this.view.visible = true;
    this.view.alpha = 1;
  }

  /**
   * Advance lifetime and apply magnet pull if player is close. Returns true if the
   * essence is still alive after this tick (false → caller should release to pool).
   */
  update(dt: number, playerPos: Vec2): boolean {
    this.prevPos = new Vec2(this.pos.x, this.pos.y);
    this.lifetime += dt;
    if (this.lifetime >= ESSENCE_LIFETIME) {
      this.despawn();
      return false;
    }
    // Magnet pull: stronger when closer.
    const delta = playerPos.sub(this.pos);
    const dist = delta.len();
    if (dist > 0 && dist < MAGNET_RANGE) {
      const strength = (1 - dist / MAGNET_RANGE) * MAGNET_MAX_SPEED;
      const pull = delta.normalize().scale(strength * dt);
      this.pos = this.pos.add(pull);
    }
    // Fade out in the last 1 second of lifetime.
    const fadeStart = ESSENCE_LIFETIME - 1;
    this.view.alpha = this.lifetime > fadeStart ? 1 - (this.lifetime - fadeStart) : 1;
    return true;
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

- [ ] **Step 2: Wire Essence pool into GameScene**

Read `src/scenes/GameScene.ts`. Targeted edits:

2a) Add import after the EnemyProjectile import:
```ts
import { Essence } from '../entities/Essence';
```

2b) Add field after `enemyProjectiles`:
```ts
  private essences = new Pool<Essence>(300, () => new Essence());
```

2c) Add a layer after `enemyProjectileLayer` declaration:
```ts
  private essenceLayer = new Container();
```

2d) In `enter()`, mount the essence layer between `enemyProjectileLayer` and `particles.container`:
```ts
    this.world.addChild(this.enemyProjectileLayer);
    this.world.addChild(this.essenceLayer);
    this.world.addChild(this.particles.container);
```

2e) Add a private helper after `spawnMotesAt()`:
```ts
  /** Drop an essence at a position. Called from every enemy's onKill callback. */
  private dropEssence(pos: Vec2): void {
    const e = this.essences.acquire();
    if (!e) return;
    e.spawn(pos);
    if (!this.essenceLayer.children.includes(e.view)) {
      this.essenceLayer.addChild(e.view);
    }
  }
```

2f) Update `handleProjectileHits` — in the `onKill` callback, add the essence drop before `enemyRef.despawn()`:
```ts
        onKill: () => {
          this.particles.burst(enemyRef.pos, 18, killColor);
          this.shake.pulse(12);
          this.dropEssence(new Vec2(enemyRef.pos.x, enemyRef.pos.y));
          if (onAfterKill) onAfterKill(new Vec2(enemyRef.pos.x, enemyRef.pos.y));
          enemyRef.despawn();
          pool.release(enemyRef);
        },
```

2g) In `update(dt)`, after the `enemyProjectiles.forEachActive` block, add the essence update loop:
```ts
    this.essences.forEachActive((e) => {
      if (!e.update(dt, this.player.pos)) this.essences.release(e);
    });
```

2h) In `render(alpha)`, after the `enemyProjectiles.forEachActive` render, add:
```ts
    this.essences.forEachActive((e) => e.render(alpha));
```

- [ ] **Step 3: Verify**
- `npx tsc --noEmit` clean
- `npm test` — 79 passing (no new tests yet)
- `npm run lint` silent

- [ ] **Step 4: Commit**

```bash
git add src/entities/Essence.ts src/scenes/GameScene.ts
git commit -m "feat(essence): add Essence drop on kill (lavender orbs, magnet pull, 10s lifetime)"
```

**Playtest checkpoint:** play a few seconds. When you kill a Husk, a small lavender dot appears at its position. Walk near it — it drifts toward you. Walk over it — nothing happens yet (absorption comes in M4.2). After 10 seconds uncollected, it fades and disappears.

---

## Task M4.2 — Essence absorption + EssenceTracker

Player absorbs essences on overlap (no button). EssenceTracker counts absorptions and flags when the threshold (5) is hit.

**Files:**
- Create: `src/systems/EssenceTracker.ts`
- Create: `tests/systems/EssenceTracker.test.ts`
- Modify: `src/scenes/GameScene.ts`

- [ ] **Step 1: Add failing EssenceTracker tests**

Create `tests/systems/EssenceTracker.test.ts`:
```ts
import { describe, it, expect, beforeEach } from 'vitest';
import { EssenceTracker } from '../../src/systems/EssenceTracker';

describe('EssenceTracker', () => {
  let tracker: EssenceTracker;
  beforeEach(() => {
    tracker = new EssenceTracker();
  });

  it('starts at 0 count', () => {
    expect(tracker.getCount()).toBe(0);
    expect(tracker.fraction()).toBeCloseTo(0);
  });

  it('threshold is 5 by default', () => {
    expect(tracker.threshold).toBe(5);
  });

  it('absorb returns false before threshold', () => {
    expect(tracker.absorb()).toBe(false);
    expect(tracker.absorb()).toBe(false);
    expect(tracker.absorb()).toBe(false);
    expect(tracker.absorb()).toBe(false);
    expect(tracker.getCount()).toBe(4);
  });

  it('absorb returns true on the 5th call and resets count', () => {
    tracker.absorb();
    tracker.absorb();
    tracker.absorb();
    tracker.absorb();
    expect(tracker.absorb()).toBe(true);
    expect(tracker.getCount()).toBe(0);
  });

  it('fraction reflects current progress', () => {
    tracker.absorb();
    tracker.absorb();
    expect(tracker.fraction()).toBeCloseTo(0.4);
  });

  it('threshold resets cleanly — next 5 also trigger', () => {
    for (let i = 0; i < 5; i++) tracker.absorb();
    expect(tracker.getCount()).toBe(0);
    for (let i = 0; i < 4; i++) tracker.absorb();
    expect(tracker.absorb()).toBe(true);
  });
});
```

- [ ] **Step 2: Run, verify 6 new failures**

Run: `npx vitest run tests/systems/EssenceTracker.test.ts`
Expected: 6 failures (module not found).

- [ ] **Step 3: Implement EssenceTracker**

Create `src/systems/EssenceTracker.ts`:
```ts
const DEFAULT_THRESHOLD = 5;

/**
 * Counts essence absorptions. When the threshold is hit, absorb() returns true
 * and resets the count. The owner (scene) uses that signal to trigger the
 * mutation picker.
 */
export class EssenceTracker {
  private count = 0;
  readonly threshold: number;

  constructor(threshold: number = DEFAULT_THRESHOLD) {
    this.threshold = threshold;
  }

  /** Returns true if this absorption triggered the threshold. */
  absorb(): boolean {
    this.count++;
    if (this.count >= this.threshold) {
      this.count = 0;
      return true;
    }
    return false;
  }

  getCount(): number {
    return this.count;
  }

  fraction(): number {
    return this.count / this.threshold;
  }
}
```

- [ ] **Step 4: Run, verify 85 passing (79 + 6)**

Run: `npm test`
Expected: 85 passing.

- [ ] **Step 5: Wire absorption into GameScene**

Read `src/scenes/GameScene.ts`. Targeted edits:

5a) Add import:
```ts
import { EssenceTracker } from '../systems/EssenceTracker';
```

5b) Add field after `essences`:
```ts
  private essenceTracker = new EssenceTracker();
```

5c) Add an absorption handler after `handleEnemyProjectileHitsOnPlayer()`:
```ts
  /** For each essence overlapping the player: absorb it. */
  private handleEssenceAbsorption(): void {
    const active: Essence[] = [];
    this.essences.forEachActive((e) => active.push(e));
    if (active.length === 0) return;
    const pairs = this.collisions.pairs(active, [this.player]);
    for (const [essence] of pairs) {
      if (!essence.active) continue;
      const triggered = this.essenceTracker.absorb();
      this.particles.burst(essence.pos, 4, 0xc0a0ff);
      essence.despawn();
      this.essences.release(essence);
      if (triggered) {
        // M4.7 will open the picker here.
        // For M4.2, just log so the playtest shows it's working.
        // eslint-disable-next-line no-console
        console.log('[M4.2] threshold hit — picker pending in M4.7');
      }
    }
  }
```

5d) Add the import for Essence at the top if not already present (from M4.1 it should be):
```ts
import { Essence } from '../entities/Essence';
```

5e) In `update(dt)`, call the absorption handler after `handleEnemyProjectileHitsOnPlayer()`:
```ts
    this.handleEnemyProjectileHitsOnPlayer();
    this.handleEssenceAbsorption();
```

- [ ] **Step 6: Verify**
- `npx tsc --noEmit` clean
- `npm test` — 85 passing
- `npm run lint` silent

- [ ] **Step 7: Commit**

```bash
git add src/systems/EssenceTracker.ts tests/systems/EssenceTracker.test.ts src/scenes/GameScene.ts
git commit -m "feat(essence): absorption on overlap + EssenceTracker (5-essence threshold)"
```

**Playtest checkpoint:** kill enemies, walk over the lavender orbs. Each absorbed orb spawns a tiny lavender particle puff. Every 5 absorptions, the browser console (F12 → Console) logs "[M4.2] threshold hit — picker pending in M4.7". No picker UI yet.

---

## Task M4.3 — ShotPlan refactor

Generalize PrimaryCast to produce a `ShotPlan` (a description of N projectiles with shared properties) instead of a single `ShotData`. Update GameScene to fire the configured number of projectiles per cast. Adds pierce/homing/lifetime/color fields to Projectile (unused yet — wired in later tasks).

**Files:**
- Create: `src/abilities/ShotPlan.ts`
- Create: `tests/abilities/ShotPlan.test.ts`
- Modify: `src/abilities/PrimaryCast.ts`
- Modify: `src/entities/Projectile.ts`
- Modify: `src/scenes/GameScene.ts`

- [ ] **Step 1: Add failing ShotPlan tests**

Create `tests/abilities/ShotPlan.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { baseShotPlan, ShotPlan } from '../../src/abilities/ShotPlan';

describe('baseShotPlan', () => {
  it('has count=1 by default', () => {
    expect(baseShotPlan().count).toBe(1);
  });

  it('has spreadAngle=0 by default (single line)', () => {
    expect(baseShotPlan().spreadAngle).toBe(0);
  });

  it('has 10 damage by default', () => {
    expect(baseShotPlan().damage).toBe(10);
  });

  it('has 600 px/s speed by default', () => {
    expect(baseShotPlan().speed).toBe(600);
  });

  it('has 6px projectile radius by default', () => {
    expect(baseShotPlan().projectileRadius).toBe(6);
  });

  it('has 0.25s cooldown by default (4 shots/sec)', () => {
    expect(baseShotPlan().cooldown).toBe(0.25);
  });

  it('has pierce=false, homing=false, splitOnHit=false by default', () => {
    const p = baseShotPlan();
    expect(p.pierce).toBe(false);
    expect(p.homing).toBe(false);
    expect(p.splitOnHit).toBe(false);
  });

  it('has sodium yellow color by default', () => {
    expect(baseShotPlan().color).toBe(0xffe066);
  });

  it('baseShotPlan returns a fresh object each call (no aliasing)', () => {
    const a: ShotPlan = baseShotPlan();
    a.count = 99;
    const b = baseShotPlan();
    expect(b.count).toBe(1);
  });
});
```

- [ ] **Step 2: Run, verify 9 new failures**

Run: `npx vitest run tests/abilities/ShotPlan.test.ts`
Expected: 9 failures.

- [ ] **Step 3: Implement ShotPlan**

Create `src/abilities/ShotPlan.ts`:
```ts
/**
 * Description of what a single cast should produce. PrimaryCast emits a base
 * plan; mutations transform it; GameScene reads the final plan and fires
 * accordingly. Pure data — no methods.
 */
export interface ShotPlan {
  /** Number of projectiles to spawn per cast. */
  count: number;
  /** Total spread angle in radians (0 = single line; 0.4 ≈ 23° fan). */
  spreadAngle: number;
  /** Damage per projectile. */
  damage: number;
  /** Speed in px/s per projectile. */
  speed: number;
  /** Projectile circle radius for collision + visual. */
  projectileRadius: number;
  /** Seconds between casts. */
  cooldown: number;
  /** True → projectile passes through enemies, dealing damage to each. */
  pierce: boolean;
  /** True → projectile steers toward nearest enemy each tick. */
  homing: boolean;
  /** True → on impact, spawn 3 child mini-shots. */
  splitOnHit: boolean;
  /** Tint applied to the projectile sprite. */
  color: number;
}

const DEFAULT_COUNT = 1;
const DEFAULT_SPREAD = 0;
const DEFAULT_DAMAGE = 10;
const DEFAULT_SPEED = 600;
const DEFAULT_RADIUS = 6;
const DEFAULT_COOLDOWN = 0.25;
const DEFAULT_COLOR = 0xffe066;

/** Returns a fresh base plan — the un-mutated default cast. */
export function baseShotPlan(): ShotPlan {
  return {
    count: DEFAULT_COUNT,
    spreadAngle: DEFAULT_SPREAD,
    damage: DEFAULT_DAMAGE,
    speed: DEFAULT_SPEED,
    projectileRadius: DEFAULT_RADIUS,
    cooldown: DEFAULT_COOLDOWN,
    pierce: false,
    homing: false,
    splitOnHit: false,
    color: DEFAULT_COLOR,
  };
}
```

- [ ] **Step 4: Run, verify 94 passing (85 + 9)**

Run: `npm test`
Expected: 94 passing.

- [ ] **Step 5: Refactor PrimaryCast to use ShotPlan**

Read `src/abilities/PrimaryCast.ts`. Replace its full contents:
```ts
import { Vec2 } from '../util/Vec2';
import { ShotPlan, baseShotPlan } from './ShotPlan';

export interface CastResult {
  /** Where shots originate. */
  from: Vec2;
  /** Aim direction (normalized). The plan's `count` decides how many to fire. */
  aim: Vec2;
  /** The plan to use for this cast (already mutated). */
  plan: ShotPlan;
}

/**
 * Primary cast trigger. Maintains a cooldown that re-evaluates against the
 * current plan's `cooldown` field (so mutations like Rapid take effect).
 */
export class PrimaryCast {
  private timeSinceLast = Number.POSITIVE_INFINITY; // ready at construction

  canCast(currentCooldown: number): boolean {
    return this.timeSinceLast >= currentCooldown;
  }

  update(dt: number): void {
    this.timeSinceLast += dt;
  }

  /**
   * Try to cast given the current plan. Returns a CastResult if ready and the
   * aim is valid; null otherwise.
   */
  tryCast(from: Vec2, towardTarget: Vec2, plan: ShotPlan): CastResult | null {
    if (!this.canCast(plan.cooldown)) return null;
    const delta = towardTarget.sub(from);
    if (delta.len() === 0) return null;
    this.timeSinceLast = 0;
    return {
      from,
      aim: delta.normalize(),
      plan,
    };
  }

  /** Returns 0..1 for the HUD wedge, based on a reference cooldown. */
  cooldownFraction(referenceCooldown: number = baseShotPlan().cooldown): number {
    return Math.min(1, this.timeSinceLast / referenceCooldown);
  }
}
```

- [ ] **Step 6: Update PrimaryCast tests**

Read `tests/abilities/PrimaryCast.test.ts`. The existing tests use `tryCast(from, target)` (2 args). Replace its full contents:
```ts
import { describe, it, expect } from 'vitest';
import { PrimaryCast } from '../../src/abilities/PrimaryCast';
import { baseShotPlan } from '../../src/abilities/ShotPlan';
import { Vec2 } from '../../src/util/Vec2';

describe('PrimaryCast', () => {
  it('is ready at construction', () => {
    const cast = new PrimaryCast();
    expect(cast.canCast(baseShotPlan().cooldown)).toBe(true);
  });

  it('returns a CastResult on a valid first cast', () => {
    const cast = new PrimaryCast();
    const plan = baseShotPlan();
    const result = cast.tryCast(new Vec2(0, 0), new Vec2(10, 0), plan);
    expect(result).not.toBeNull();
    expect(result!.aim.x).toBeCloseTo(1);
    expect(result!.aim.y).toBeCloseTo(0);
    expect(result!.plan.damage).toBe(10);
  });

  it('returns null while on cooldown', () => {
    const cast = new PrimaryCast();
    const plan = baseShotPlan();
    cast.tryCast(new Vec2(0, 0), new Vec2(10, 0), plan);
    expect(cast.tryCast(new Vec2(0, 0), new Vec2(10, 0), plan)).toBeNull();
  });

  it('returns null when aim direction is zero (target == from)', () => {
    const cast = new PrimaryCast();
    const plan = baseShotPlan();
    expect(cast.tryCast(new Vec2(0, 0), new Vec2(0, 0), plan)).toBeNull();
  });

  it('resets cooldown to ready after enough update time', () => {
    const cast = new PrimaryCast();
    const plan = baseShotPlan();
    cast.tryCast(new Vec2(0, 0), new Vec2(10, 0), plan);
    cast.update(plan.cooldown + 0.01);
    expect(cast.canCast(plan.cooldown)).toBe(true);
  });

  it('uses the plan-supplied cooldown (so Rapid mutation works)', () => {
    const cast = new PrimaryCast();
    const rapid = { ...baseShotPlan(), cooldown: 0.125 };
    cast.tryCast(new Vec2(0, 0), new Vec2(10, 0), rapid);
    cast.update(0.13);
    expect(cast.canCast(rapid.cooldown)).toBe(true);
    expect(cast.canCast(baseShotPlan().cooldown)).toBe(false);
  });
});
```

- [ ] **Step 7: Update Projectile to accept plan-derived properties**

Read `src/entities/Projectile.ts`. Replace its full contents:
```ts
import { Graphics } from 'pixi.js';
import { Vec2 } from '../util/Vec2';
import { Poolable } from '../util/Pool';

const PROJECTILE_MAX_LIFETIME = 1.2;

/**
 * Stored on each projectile so per-instance behavior (size, color, pierce, etc.)
 * can vary across casts driven by mutations.
 */
export interface ProjectileConfig {
  radius: number;
  color: number;
  pierce: boolean;
  homing: boolean;
  splitOnHit: boolean;
}

export class Projectile implements Poolable {
  active = false;
  pos = new Vec2(0, 0);
  prevPos = new Vec2(0, 0);
  velocity = new Vec2(0, 0);
  damage = 0;
  lifetime = 0;
  pierce = false;
  homing = false;
  splitOnHit = false;
  /** Tracked separately from view; the geometry stays at default radius and is scaled at fire time. */
  radius = 6;
  /** Enemies this projectile has already hit (only consulted when pierce=true). */
  readonly piercedIds = new Set<number>();
  readonly view: Graphics;

  constructor() {
    this.view = new Graphics().circle(0, 0, 1).fill(0xffffff);
    this.view.tint = 0xffe066;
    this.view.visible = false;
  }

  /** Activate and configure for flight. */
  fire(from: Vec2, direction: Vec2, speed: number, damage: number, cfg: ProjectileConfig): void {
    this.pos = new Vec2(from.x, from.y);
    this.prevPos = new Vec2(from.x, from.y);
    this.velocity = direction.scale(speed);
    this.damage = damage;
    this.lifetime = 0;
    this.radius = cfg.radius;
    this.pierce = cfg.pierce;
    this.homing = cfg.homing;
    this.splitOnHit = cfg.splitOnHit;
    this.piercedIds.clear();
    this.view.tint = cfg.color;
    // Scale unit-circle geometry to actual radius (avoids re-baking geometry per shot).
    this.view.scale.set(cfg.radius);
    this.view.visible = true;
  }

  /**
   * Steer toward nearest enemy if homing is enabled. Called from GameScene each
   * frame before update(dt). Implementation is here so projectile owns its motion.
   */
  applyHoming(dt: number, nearest: Vec2 | null): void {
    if (!this.homing || !nearest) return;
    const desired = nearest.sub(this.pos).normalize();
    const currentSpeed = this.velocity.len();
    if (currentSpeed === 0) return;
    const currentDir = this.velocity.normalize();
    const TURN_RATE = 4.0; // radians per second (gentle)
    const blendFactor = Math.min(1, TURN_RATE * dt);
    const newDir = new Vec2(
      currentDir.x * (1 - blendFactor) + desired.x * blendFactor,
      currentDir.y * (1 - blendFactor) + desired.y * blendFactor,
    ).normalize();
    this.velocity = newDir.scale(currentSpeed);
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

- [ ] **Step 8: Update GameScene fireProjectile to use ShotPlan**

Read `src/scenes/GameScene.ts`. Targeted edits:

8a) Add imports at the top:
```ts
import { ShotPlan, baseShotPlan } from '../abilities/ShotPlan';
import { ProjectileConfig } from '../entities/Projectile';
```

8b) Add a field tracking the current plan (right before `private hud = new HUD();`):
```ts
  /** Current ShotPlan — base for now; mutations transform this in M4.4+. */
  private currentPlan: ShotPlan = baseShotPlan();
```

8c) Replace `fireProjectile()` with the multi-projectile version:
```ts
  private fireProjectile(): void {
    const target = this.screenToWorld(Input.mousePos().x, Input.mousePos().y);
    const result = this.player.primary.tryCast(this.player.pos, target, this.currentPlan);
    if (!result) return;
    const cfg: ProjectileConfig = {
      radius: this.currentPlan.projectileRadius,
      color: this.currentPlan.color,
      pierce: this.currentPlan.pierce,
      homing: this.currentPlan.homing,
      splitOnHit: this.currentPlan.splitOnHit,
    };
    const { count, spreadAngle, damage, speed } = this.currentPlan;
    const baseAngle = Math.atan2(result.aim.y, result.aim.x);
    // For count==1, fire straight; for count>1, fan out spreadAngle total.
    for (let i = 0; i < count; i++) {
      const t = count === 1 ? 0 : i / (count - 1) - 0.5; // -0.5 .. +0.5
      const angle = baseAngle + t * spreadAngle;
      const dir = new Vec2(Math.cos(angle), Math.sin(angle));
      const p = this.projectiles.acquire();
      if (!p) return;
      p.fire(result.from, dir, speed, damage, cfg);
      if (!this.projectileLayer.children.includes(p.view)) {
        this.projectileLayer.addChild(p.view);
      }
    }
  }
```

8d) Update the HUD cooldown call. Find:
```ts
    this.hud.setCastCooldown(this.player.primary.cooldownFraction());
```
Replace with:
```ts
    this.hud.setCastCooldown(this.player.primary.cooldownFraction(this.currentPlan.cooldown));
```

- [ ] **Step 9: Verify**
- `npx tsc --noEmit` clean
- `npm test` — 94 passing (the PrimaryCast tests count was 6; rewrites keep it at 6, so net new = 9 from ShotPlan = 94 total)
- `npm run lint` silent

- [ ] **Step 10: Commit**

```bash
git add src/abilities/ShotPlan.ts src/abilities/PrimaryCast.ts src/entities/Projectile.ts src/scenes/GameScene.ts tests/abilities/ShotPlan.test.ts tests/abilities/PrimaryCast.test.ts
git commit -m "refactor(cast): introduce ShotPlan; projectiles now plan-driven (sets up mutations)"
```

**Playtest checkpoint:** game plays identically to before. Single yellow projectile per LMB hold, 4/sec. The refactor is invisible to the player — mutations come next.

---

## Task M4.4 — Mutation foundation (interface + deck)

Define the Mutation interface (apply-to-plan + on-hit/on-kill hooks) and a MutationDeck that draws N unique mutations without replacement and removes picked ones.

**Files:**
- Create: `src/abilities/Mutation.ts`
- Create: `src/abilities/MutationDeck.ts`
- Create: `tests/abilities/MutationDeck.test.ts`

- [ ] **Step 1: Create the Mutation interface**

Create `src/abilities/Mutation.ts`:
```ts
import { Vec2 } from '../util/Vec2';
import { Player } from '../entities/Player';
import { ShotPlan } from './ShotPlan';
import { Enemy } from '../entities/enemies/Enemy';
import { CombatSystem } from '../systems/CombatSystem';

export type MutationId =
  | 'multishot'
  | 'pierce'
  | 'bigger'
  | 'rapid'
  | 'homing'
  | 'split'
  | 'lifesteal'
  | 'detonate';

/** Context passed to on-hit hooks (lifesteal needs the player). */
export interface HitContext {
  enemyPos: Vec2;
  damage: number;
  player: Player;
}

/** Context passed to on-kill hooks (detonate needs nearby enemies + combat). */
export interface KillContext {
  enemyPos: Vec2;
  damage: number;
  combat: CombatSystem;
  /** All currently active enemies of every type, flattened. Detonate scans this for AoE targets. */
  enemies: Enemy[];
}

/** A mutation. Some apply to the cast plan; some run side-effects on hits/kills. */
export interface Mutation {
  id: MutationId;
  name: string;
  description: string;
  color: number;
  /** Pure function transforming the plan. Omit if mutation only uses hooks. */
  applyToPlan?: (plan: ShotPlan) => ShotPlan;
  /** Side effect when a projectile lands a hit. */
  onProjectileHit?: (ctx: HitContext) => void;
  /** Side effect when a projectile lands a killing hit. */
  onProjectileKill?: (ctx: KillContext) => void;
}

/**
 * Reduce a base plan through a list of mutations in order. Pure — does not
 * mutate input.
 */
export function composePlan(base: ShotPlan, mutations: Mutation[]): ShotPlan {
  return mutations.reduce((plan, m) => (m.applyToPlan ? m.applyToPlan(plan) : plan), base);
}
```

- [ ] **Step 2: Add failing MutationDeck tests**

Create `tests/abilities/MutationDeck.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { MutationDeck } from '../../src/abilities/MutationDeck';
import { MutationId } from '../../src/abilities/Mutation';

const ALL: MutationId[] = ['multishot', 'pierce', 'bigger', 'rapid', 'homing', 'split', 'lifesteal', 'detonate'];

describe('MutationDeck', () => {
  it('starts with all mutations available', () => {
    const deck = new MutationDeck(ALL);
    expect(deck.remaining()).toBe(8);
    expect(deck.isEmpty()).toBe(false);
  });

  it('draw(3) returns 3 unique ids', () => {
    const deck = new MutationDeck(ALL);
    const drawn = deck.draw(3);
    expect(drawn.length).toBe(3);
    expect(new Set(drawn).size).toBe(3); // no duplicates within a draw
  });

  it('draw(N) returns at most remaining()', () => {
    const small = new MutationDeck(['multishot', 'pierce']);
    const drawn = small.draw(5);
    expect(drawn.length).toBe(2);
  });

  it('drawing does not remove from the deck', () => {
    const deck = new MutationDeck(ALL);
    deck.draw(3);
    expect(deck.remaining()).toBe(8);
  });

  it('take(id) removes the mutation from the pool', () => {
    const deck = new MutationDeck(ALL);
    deck.take('multishot');
    expect(deck.remaining()).toBe(7);
    const drawn = deck.draw(8);
    expect(drawn).not.toContain('multishot');
  });

  it('take on a non-existent id is a no-op', () => {
    const deck = new MutationDeck(['multishot']);
    deck.take('pierce');
    expect(deck.remaining()).toBe(1);
  });

  it('isEmpty() is true after all taken', () => {
    const deck = new MutationDeck(['multishot', 'pierce']);
    deck.take('multishot');
    deck.take('pierce');
    expect(deck.isEmpty()).toBe(true);
    expect(deck.remaining()).toBe(0);
  });

  it('draw on empty deck returns empty array', () => {
    const deck = new MutationDeck([]);
    expect(deck.draw(3)).toEqual([]);
  });
});
```

- [ ] **Step 3: Run, verify 8 new failures**

Run: `npx vitest run tests/abilities/MutationDeck.test.ts`
Expected: 8 failures (module not found).

- [ ] **Step 4: Implement MutationDeck**

Create `src/abilities/MutationDeck.ts`:
```ts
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
```

- [ ] **Step 5: Run, verify 102 passing (94 + 8)**

Run: `npm test`
Expected: 102 passing.

- [ ] **Step 6: Commit**

```bash
git add src/abilities/Mutation.ts src/abilities/MutationDeck.ts tests/abilities/MutationDeck.test.ts
git commit -m "feat(mutations): add Mutation interface + MutationDeck (one-of-each draw)"
```

---

## Task M4.5 — The 8 mutations (data + ShotPlan transforms)

Define all 8 mutations with full TDD on each `applyToPlan` transform. Hooks (lifesteal, detonate) get their tests via M4.6.

**Files:**
- Create: `src/content/mutations.ts`
- Create: `tests/content/mutations.test.ts`

- [ ] **Step 1: Add failing mutation tests**

Create `tests/content/mutations.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { ALL_MUTATIONS, getMutation } from '../../src/content/mutations';
import { baseShotPlan } from '../../src/abilities/ShotPlan';
import { composePlan } from '../../src/abilities/Mutation';

describe('mutations data', () => {
  it('exports exactly 8 mutations', () => {
    expect(ALL_MUTATIONS.length).toBe(8);
  });

  it('all 8 ids are unique', () => {
    const ids = ALL_MUTATIONS.map((m) => m.id);
    expect(new Set(ids).size).toBe(8);
  });

  it('every mutation has name, description, color', () => {
    for (const m of ALL_MUTATIONS) {
      expect(m.name.length).toBeGreaterThan(0);
      expect(m.description.length).toBeGreaterThan(0);
      expect(typeof m.color).toBe('number');
    }
  });

  it('getMutation returns the matching mutation', () => {
    const multi = getMutation('multishot');
    expect(multi.id).toBe('multishot');
    expect(multi.name).toBe('Multishot');
  });
});

describe('multishot transform', () => {
  it('increases count by 2 (1 → 3)', () => {
    const out = getMutation('multishot').applyToPlan!(baseShotPlan());
    expect(out.count).toBe(3);
  });
  it('sets spread to at least 0.4 rad', () => {
    const out = getMutation('multishot').applyToPlan!(baseShotPlan());
    expect(out.spreadAngle).toBeGreaterThanOrEqual(0.4);
  });
  it('scales damage to 70%', () => {
    const out = getMutation('multishot').applyToPlan!(baseShotPlan());
    expect(out.damage).toBeCloseTo(7);
  });
});

describe('pierce transform', () => {
  it('sets pierce true', () => {
    const out = getMutation('pierce').applyToPlan!(baseShotPlan());
    expect(out.pierce).toBe(true);
  });
});

describe('bigger transform', () => {
  it('doubles projectile radius', () => {
    const out = getMutation('bigger').applyToPlan!(baseShotPlan());
    expect(out.projectileRadius).toBe(12);
  });
  it('multiplies damage by 1.5', () => {
    const out = getMutation('bigger').applyToPlan!(baseShotPlan());
    expect(out.damage).toBeCloseTo(15);
  });
});

describe('rapid transform', () => {
  it('halves cooldown', () => {
    const out = getMutation('rapid').applyToPlan!(baseShotPlan());
    expect(out.cooldown).toBeCloseTo(0.125);
  });
  it('scales damage to 70%', () => {
    const out = getMutation('rapid').applyToPlan!(baseShotPlan());
    expect(out.damage).toBeCloseTo(7);
  });
});

describe('homing transform', () => {
  it('sets homing true', () => {
    const out = getMutation('homing').applyToPlan!(baseShotPlan());
    expect(out.homing).toBe(true);
  });
});

describe('split transform', () => {
  it('sets splitOnHit true', () => {
    const out = getMutation('split').applyToPlan!(baseShotPlan());
    expect(out.splitOnHit).toBe(true);
  });
});

describe('lifesteal mutation', () => {
  it('has no applyToPlan (pure hook)', () => {
    expect(getMutation('lifesteal').applyToPlan).toBeUndefined();
  });
  it('has onProjectileHit hook', () => {
    expect(getMutation('lifesteal').onProjectileHit).toBeDefined();
  });
});

describe('detonate mutation', () => {
  it('has no applyToPlan (pure hook)', () => {
    expect(getMutation('detonate').applyToPlan).toBeUndefined();
  });
  it('has onProjectileKill hook', () => {
    expect(getMutation('detonate').onProjectileKill).toBeDefined();
  });
});

describe('composePlan stacking', () => {
  it('multishot + bigger: 3 shots, double radius, multiplied damage', () => {
    const out = composePlan(baseShotPlan(), [getMutation('multishot'), getMutation('bigger')]);
    expect(out.count).toBe(3);
    expect(out.projectileRadius).toBe(12);
    // damage: base 10 → *0.7 = 7 → *1.5 = 10.5
    expect(out.damage).toBeCloseTo(10.5);
  });

  it('rapid + multishot: 3 shots at 2x rate, damage = 0.7 * 0.7 = 0.49', () => {
    const out = composePlan(baseShotPlan(), [getMutation('rapid'), getMutation('multishot')]);
    expect(out.count).toBe(3);
    expect(out.cooldown).toBeCloseTo(0.125);
    expect(out.damage).toBeCloseTo(4.9);
  });
});
```

- [ ] **Step 2: Run, verify ~25 new failures**

Run: `npx vitest run tests/content/mutations.test.ts`
Expected: ~25 failures (module not found / undefined mutation).

- [ ] **Step 3: Implement the 8 mutations**

Create `src/content/mutations.ts`:
```ts
import { Mutation, MutationId } from '../abilities/Mutation';

const MULTISHOT: Mutation = {
  id: 'multishot',
  name: 'Multishot',
  description: '3 projectiles per cast, 70% damage each',
  color: 0x40c0ff,
  applyToPlan: (p) => ({
    ...p,
    count: p.count + 2,
    spreadAngle: Math.max(p.spreadAngle, 0.4),
    damage: p.damage * 0.7,
  }),
};

const PIERCE: Mutation = {
  id: 'pierce',
  name: 'Pierce',
  description: 'Projectiles pass through enemies',
  color: 0xffffff,
  applyToPlan: (p) => ({ ...p, pierce: true }),
};

const BIGGER: Mutation = {
  id: 'bigger',
  name: 'Bigger',
  description: 'Larger projectiles, +50% damage',
  color: 0xff8040,
  applyToPlan: (p) => ({
    ...p,
    projectileRadius: p.projectileRadius * 2,
    damage: p.damage * 1.5,
  }),
};

const RAPID: Mutation = {
  id: 'rapid',
  name: 'Rapid',
  description: '2x fire rate, -30% damage',
  color: 0x40ff60,
  applyToPlan: (p) => ({
    ...p,
    cooldown: p.cooldown * 0.5,
    damage: p.damage * 0.7,
  }),
};

const HOMING: Mutation = {
  id: 'homing',
  name: 'Homing',
  description: 'Projectiles steer toward nearest enemy',
  color: 0xc060ff,
  applyToPlan: (p) => ({ ...p, homing: true }),
};

const SPLIT: Mutation = {
  id: 'split',
  name: 'Split',
  description: 'On impact: spawn 3 mini-shots (40% damage)',
  color: 0xff60c0,
  applyToPlan: (p) => ({ ...p, splitOnHit: true }),
};

const LIFESTEAL: Mutation = {
  id: 'lifesteal',
  name: 'Lifesteal',
  description: 'Each projectile hit heals you +1 HP',
  color: 0xff4040,
  onProjectileHit: (ctx) => {
    ctx.player.health.heal(1);
  },
};

const DETONATE_RADIUS = 80;
const DETONATE_DAMAGE_FRACTION = 0.5;

const DETONATE: Mutation = {
  id: 'detonate',
  name: 'Detonate',
  description: 'On kill: AoE explosion deals 50% damage nearby',
  color: 0xffa040,
  onProjectileKill: (ctx) => {
    const aoeDamage = ctx.damage * DETONATE_DAMAGE_FRACTION;
    for (const enemy of ctx.enemies) {
      if (enemy.health.isDead()) continue;
      const dx = enemy.pos.x - ctx.enemyPos.x;
      const dy = enemy.pos.y - ctx.enemyPos.y;
      if (dx * dx + dy * dy < DETONATE_RADIUS * DETONATE_RADIUS) {
        // (no callbacks here — kills don't recursively detonate; M5 polish can revisit)
        ctx.combat.hit(enemy, aoeDamage);
      }
    }
  },
};

export const ALL_MUTATIONS: readonly Mutation[] = [
  MULTISHOT,
  PIERCE,
  BIGGER,
  RAPID,
  HOMING,
  SPLIT,
  LIFESTEAL,
  DETONATE,
];

export function getMutation(id: MutationId): Mutation {
  const m = ALL_MUTATIONS.find((x) => x.id === id);
  if (!m) throw new Error(`Unknown mutation id: ${id}`);
  return m;
}
```

- [ ] **Step 4: Run, verify ~127 passing (102 + ~25)**

Run: `npm test`
Expected: ~127 passing. (Exact count depends on test count; should be 102 + N where N is the test count above.)

- [ ] **Step 5: Commit**

```bash
git add src/content/mutations.ts tests/content/mutations.test.ts
git commit -m "feat(mutations): add 8 mutations with shot plan transforms + on-hit/on-kill hooks"
```

---

## Task M4.6 — Wire mutation hooks into GameScene + pierce + homing + split

Hook up the active-mutations pipeline. Recompose the plan whenever the active list changes. In `handleProjectileHits`: fire on-hit/on-kill hooks for active mutations; respect `pierce` (don't expire on first enemy); handle `splitOnHit` (spawn 3 mini-projectiles). In the projectile update loop: call `applyHoming` for projectiles with the flag.

**Files:**
- Modify: `src/scenes/GameScene.ts`

- [ ] **Step 1: Add mutation tracking + recompose helper**

Read `src/scenes/GameScene.ts`. Targeted edits:

1a) Add imports at the top:
```ts
import { Mutation, composePlan, HitContext, KillContext } from '../abilities/Mutation';
import { ALL_MUTATIONS } from '../content/mutations';
import { MutationDeck } from '../abilities/MutationDeck';
```

1b) Add fields right after `currentPlan`:
```ts
  /** Mutations the player has picked up this run, in pick order. */
  private activeMutations: Mutation[] = [];
  /** Pool of mutations still available to offer. */
  private mutationDeck = new MutationDeck(ALL_MUTATIONS.map((m) => m.id));
```

1c) Add a helper after `dropEssence()`:
```ts
  /** Recompute currentPlan from the active mutation stack. Call after pick. */
  private recomposePlan(): void {
    this.currentPlan = composePlan(baseShotPlan(), this.activeMutations);
  }

  /** Apply a newly-picked mutation: store it, recompose the plan, remove from deck. */
  private applyMutation(m: Mutation): void {
    this.activeMutations.push(m);
    this.mutationDeck.take(m.id);
    this.recomposePlan();
  }
```

1d) Add an enemies-flattening helper after `recomposePlan()`:
```ts
  /** Collect every active enemy across all pools — needed for the detonate hook. */
  private collectAllEnemies(): Enemy[] {
    const out: Enemy[] = [];
    this.husks.forEachActive((h) => out.push(h));
    this.motes.forEachActive((m) => out.push(m));
    this.splinters.forEachActive((s) => out.push(s));
    this.effigies.forEachActive((e) => out.push(e));
    this.echoes.forEachActive((e) => out.push(e));
    return out;
  }
```

1e) Add a split helper after `collectAllEnemies()`:
```ts
  /** Spawn 3 mini-projectiles fanning outward from impact point at 40% damage. */
  private spawnSplitShards(at: Vec2, parentVelocity: Vec2, parentDamage: number, parentColor: number): void {
    const SHARD_COUNT = 3;
    const SHARD_SPREAD = 1.2; // radians total
    const SHARD_SPEED = 400;
    const SHARD_DAMAGE_FRACTION = 0.4;
    const SHARD_RADIUS = 4;
    const baseAngle = parentVelocity.len() === 0
      ? 0
      : Math.atan2(parentVelocity.y, parentVelocity.x);
    const cfg: ProjectileConfig = {
      radius: SHARD_RADIUS,
      color: parentColor,
      pierce: false,
      homing: false,
      splitOnHit: false, // shards don't recursively split
    };
    for (let i = 0; i < SHARD_COUNT; i++) {
      const t = i / (SHARD_COUNT - 1) - 0.5; // -0.5..+0.5
      const angle = baseAngle + t * SHARD_SPREAD;
      const dir = new Vec2(Math.cos(angle), Math.sin(angle));
      const p = this.projectiles.acquire();
      if (!p) return;
      p.fire(new Vec2(at.x, at.y), dir, SHARD_SPEED, parentDamage * SHARD_DAMAGE_FRACTION, cfg);
      if (!this.projectileLayer.children.includes(p.view)) {
        this.projectileLayer.addChild(p.view);
      }
    }
  }
```

- [ ] **Step 2: Update handleProjectileHits to fire hooks + respect pierce + handle split**

Find the `handleProjectileHits` method. Replace its full body with the hook-aware version:
```ts
  private handleProjectileHits<T extends Enemy>(
    pool: Pool<T>,
    killColor: number,
    projectiles: Projectile[],
    onAfterKill?: (pos: Vec2) => void,
  ): void {
    const active: T[] = [];
    pool.forEachActive((e) => active.push(e));
    if (active.length === 0) return;
    const pairs = this.collisions.pairs(projectiles, active);
    // For pierce tracking, we need stable enemy ids. Use a Map enemy → id.
    const enemyIds = new Map<T, number>();
    let nextId = 0;
    for (const e of active) enemyIds.set(e, nextId++);

    for (const [proj, enemy] of pairs) {
      if (!proj.active || enemy.health.isDead()) continue;
      const enemyRef = enemy;
      const damage = proj.damage;
      const projColor = proj.view.tint as number;
      const projVel = new Vec2(proj.velocity.x, proj.velocity.y);
      const projPos = new Vec2(proj.pos.x, proj.pos.y);

      if (proj.pierce) {
        const id = enemyIds.get(enemy)!;
        if (proj.piercedIds.has(id)) continue;
        proj.piercedIds.add(id);
      }

      this.combat.hit(enemy, damage, {
        onHit: () => {
          HitFlash.flash(enemyRef.view);
          this.damageNumbers.spawn(enemyRef.pos, damage, 0xffe066);
          // Fire on-hit hooks (lifesteal, etc.)
          const hitCtx: HitContext = {
            enemyPos: new Vec2(enemyRef.pos.x, enemyRef.pos.y),
            damage,
            player: this.player,
          };
          for (const m of this.activeMutations) {
            m.onProjectileHit?.(hitCtx);
          }
        },
        onKill: () => {
          this.particles.burst(enemyRef.pos, 18, killColor);
          this.shake.pulse(12);
          this.dropEssence(new Vec2(enemyRef.pos.x, enemyRef.pos.y));
          if (onAfterKill) onAfterKill(new Vec2(enemyRef.pos.x, enemyRef.pos.y));
          // Fire on-kill hooks (detonate, etc.). Capture enemies BEFORE despawn
          // so detonate sees the still-active world snapshot.
          const killCtx: KillContext = {
            enemyPos: new Vec2(enemyRef.pos.x, enemyRef.pos.y),
            damage,
            combat: this.combat,
            enemies: this.collectAllEnemies(),
          };
          enemyRef.despawn();
          pool.release(enemyRef);
          for (const m of this.activeMutations) {
            m.onProjectileKill?.(killCtx);
          }
        },
      });

      // Split: spawn shards at hit position regardless of pierce or kill state.
      if (proj.splitOnHit) {
        this.spawnSplitShards(projPos, projVel, damage, projColor);
      }

      // Pierce: keep flying. Otherwise expire on first hit.
      if (!proj.pierce) {
        proj.expire();
        this.projectiles.release(proj);
      }
    }
  }
```

- [ ] **Step 3: Add homing support in the projectile update loop**

Find the projectile-update line in `update(dt)`:
```ts
    this.projectiles.forEachActive((p) => {
      if (!p.update(dt)) this.projectiles.release(p);
    });
```

Replace with the homing-aware version:
```ts
    this.projectiles.forEachActive((p) => {
      if (p.homing) {
        // Find nearest enemy across all pools.
        let nearestPos: Vec2 | null = null;
        let nearestDist2 = Infinity;
        for (const e of this.collectAllEnemies()) {
          const dx = e.pos.x - p.pos.x;
          const dy = e.pos.y - p.pos.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < nearestDist2) {
            nearestDist2 = d2;
            nearestPos = e.pos;
          }
        }
        p.applyHoming(dt, nearestPos);
      }
      if (!p.update(dt)) this.projectiles.release(p);
    });
```

- [ ] **Step 4: Add a debug key to test mutation pipeline before picker UI exists**

In `update(dt)`, find the existing debug FX key block:
```ts
    if (Input.wasPressed('KeyJ')) this.shake.pulse(20);
    if (Input.wasPressed('KeyK')) this.particles.burst(new Vec2(0, 0), 25);
```

Add a debug key right after to grant a random mutation (only for testing M4.6 before M4.7 ships):
```ts
    if (Input.wasPressed('KeyM')) {
      const ids = this.mutationDeck.draw(1);
      if (ids.length > 0) {
        const m = ALL_MUTATIONS.find((x) => x.id === ids[0])!;
        this.applyMutation(m);
        // eslint-disable-next-line no-console
        console.log('[M4.6 debug] granted mutation:', m.name);
      }
    }
```

Also add the import for getMutation if needed (already covered by ALL_MUTATIONS import in step 1a).

- [ ] **Step 5: Verify**
- `npx tsc --noEmit` clean
- `npm test` — same count as M4.5 (no new tests)
- `npm run lint` silent

- [ ] **Step 6: Commit**

```bash
git add src/scenes/GameScene.ts
git commit -m "feat(mutations): wire pierce/homing/split/hooks into combat loop (M key debug grants)"
```

**Playtest checkpoint:** play normally, then press M to grant a random mutation. Each press grants a new one (no duplicates). Try them in combination:
- Press M until you get **multishot** → see 3 shots per cast
- Press M until you get **pierce** → projectiles pass through husks
- Press M until you get **homing** → projectiles curve toward enemies
- Press M until you get **split** → on impact, 3 small shots fan out
- Press M until you get **lifesteal** → HP bar inches up after each hit
- Press M until you get **detonate** → killing an enemy in a crowd chains damage

Combos stack. M key is a debug — gone in M4.10.

---

## Task M4.7 — Mutation picker UI (cards + pause)

When EssenceTracker.absorb returns true, set the scene to a 'picking' state. While picking, the update loop early-returns past gameplay simulation, the picker draws 3 cards centered on the screen, and clicking a card applies the mutation and resumes gameplay.

**Files:**
- Create: `src/ui/MutationCard.ts`
- Create: `src/ui/MutationPicker.ts`
- Modify: `src/scenes/GameScene.ts`

- [ ] **Step 1: Create MutationCard**

Create `src/ui/MutationCard.ts`:
```ts
import { Container, Graphics, Text } from 'pixi.js';
import { Mutation } from '../abilities/Mutation';

const CARD_WIDTH = 200;
const CARD_HEIGHT = 300;
const BORDER_THICKNESS = 4;
const NAME_FONT_SIZE = 20;
const DESC_FONT_SIZE = 13;

export class MutationCard {
  readonly container = new Container();
  readonly mutation: Mutation;
  private bg: Graphics;
  private border: Graphics;
  private nameText: Text;
  private descText: Text;

  constructor(mutation: Mutation) {
    this.mutation = mutation;

    this.bg = new Graphics()
      .rect(0, 0, CARD_WIDTH, CARD_HEIGHT)
      .fill({ color: 0x0a0612, alpha: 0.95 });

    this.border = new Graphics()
      .rect(0, 0, CARD_WIDTH, CARD_HEIGHT)
      .stroke({ color: mutation.color, width: BORDER_THICKNESS });

    this.nameText = new Text({
      text: mutation.name.toUpperCase(),
      style: {
        fill: mutation.color,
        fontSize: NAME_FONT_SIZE,
        fontFamily: 'Arial',
        fontWeight: 'bold',
        align: 'center',
      },
    });
    this.nameText.anchor.set(0.5, 0);
    this.nameText.position.set(CARD_WIDTH / 2, 40);

    this.descText = new Text({
      text: mutation.description,
      style: {
        fill: 0xffffff,
        fontSize: DESC_FONT_SIZE,
        fontFamily: 'Arial',
        align: 'center',
        wordWrap: true,
        wordWrapWidth: CARD_WIDTH - 24,
      },
    });
    this.descText.anchor.set(0.5, 0);
    this.descText.position.set(CARD_WIDTH / 2, 100);

    this.container.addChild(this.bg, this.border, this.nameText, this.descText);
  }

  /** Test if a point (in MutationPicker-local coords) is inside this card. */
  contains(x: number, y: number): boolean {
    const cx = this.container.position.x;
    const cy = this.container.position.y;
    return x >= cx && x <= cx + CARD_WIDTH && y >= cy && y <= cy + CARD_HEIGHT;
  }
}

export const CARD_W = CARD_WIDTH;
export const CARD_H = CARD_HEIGHT;
```

- [ ] **Step 2: Create MutationPicker**

Create `src/ui/MutationPicker.ts`:
```ts
import { Container, Graphics } from 'pixi.js';
import { Mutation, MutationId } from '../abilities/Mutation';
import { MutationCard, CARD_W, CARD_H } from './MutationCard';
import { ALL_MUTATIONS } from '../content/mutations';
import { Input } from '../input/Input';

const CARD_GAP = 40;

/**
 * Overlay shown when the player must pick a mutation. Manages 3 cards and the
 * dim background. `update()` returns the picked MutationId once the player
 * clicks one; null otherwise.
 */
export class MutationPicker {
  readonly container = new Container();
  private dim: Graphics;
  private cardRow = new Container();
  private cards: MutationCard[] = [];

  constructor() {
    this.dim = new Graphics();
    this.container.addChild(this.dim);
    this.container.addChild(this.cardRow);
    this.container.visible = false;
  }

  /** Show 3 cards for the given mutation ids. */
  open(ids: MutationId[], viewportWidth: number, viewportHeight: number): void {
    this.container.visible = true;

    // Dim layer covering the screen.
    this.dim.clear();
    this.dim.rect(0, 0, viewportWidth, viewportHeight).fill({ color: 0x000000, alpha: 0.7 });

    // Reset cards.
    this.cardRow.removeChildren();
    this.cards = [];

    const mutations: Mutation[] = ids.map((id) => {
      const m = ALL_MUTATIONS.find((x) => x.id === id);
      if (!m) throw new Error(`Unknown mutation id: ${id}`);
      return m;
    });

    const totalWidth = mutations.length * CARD_W + (mutations.length - 1) * CARD_GAP;
    const startX = (viewportWidth - totalWidth) / 2;
    const y = (viewportHeight - CARD_H) / 2;

    for (let i = 0; i < mutations.length; i++) {
      const card = new MutationCard(mutations[i]!);
      card.container.position.set(startX + i * (CARD_W + CARD_GAP), y);
      this.cardRow.addChild(card.container);
      this.cards.push(card);
    }
  }

  close(): void {
    this.container.visible = false;
    this.cardRow.removeChildren();
    this.cards = [];
  }

  /**
   * Poll for a click. Returns the picked MutationId if a card was clicked this
   * frame; null otherwise. Caller is responsible for calling close().
   */
  update(): MutationId | null {
    if (!this.container.visible) return null;
    if (!Input.wasPressed('Mouse0')) return null;
    const m = Input.mousePos();
    for (const card of this.cards) {
      if (card.contains(m.x, m.y)) {
        return card.mutation.id;
      }
    }
    return null;
  }

  resize(width: number, height: number): void {
    if (!this.container.visible) return;
    // Re-layout: redraw dim + reposition cards using the same mutation ids.
    const ids = this.cards.map((c) => c.mutation.id);
    this.open(ids, width, height);
  }
}
```

- [ ] **Step 3: Wire picker into GameScene**

Read `src/scenes/GameScene.ts`. Targeted edits:

3a) Add imports:
```ts
import { MutationPicker } from '../ui/MutationPicker';
```

3b) Add state enum + fields after `mutationDeck`:
```ts
  private sceneState: 'playing' | 'picking' = 'playing';
  private picker = new MutationPicker();
```

3c) In `enter()`, add the picker overlay to `ui` after the HUD:
```ts
    this.ui.addChild(this.picker.container);
```

3d) In `recenter()`, also resize the picker:
```ts
    this.picker.resize(window.innerWidth, window.innerHeight);
```

3e) Update `handleEssenceAbsorption()` to open the picker on threshold instead of console.log. Find this block:
```ts
      if (triggered) {
        // M4.7 will open the picker here.
        // For M4.2, just log so the playtest shows it's working.
        // eslint-disable-next-line no-console
        console.log('[M4.2] threshold hit — picker pending in M4.7');
      }
```

Replace with:
```ts
      if (triggered && !this.mutationDeck.isEmpty()) {
        this.openPicker();
      }
```

3f) Add a method `openPicker()` after `handleEssenceAbsorption()`:
```ts
  private openPicker(): void {
    const ids = this.mutationDeck.draw(3);
    if (ids.length === 0) return;
    this.picker.open(ids, window.innerWidth, window.innerHeight);
    this.sceneState = 'picking';
  }
```

3g) In `update(dt)`, find the existing `if (this.player.health.isDead()) { ... return; }` block at the top of the method. After it returns, but **before** the `this.runTime += dt;` line, insert this new block:
```ts
    if (this.sceneState === 'picking') {
      const pickedId = this.picker.update();
      if (pickedId) {
        const m = ALL_MUTATIONS.find((x) => x.id === pickedId)!;
        this.applyMutation(m);
        this.picker.close();
        this.sceneState = 'playing';
      }
      return; // freeze gameplay while picker is open
    }
```

The full top of `update(dt)` should then read in order: dead-check (returns), picking-check (returns), `this.runTime += dt;`, rest of normal gameplay.

3h) Remove the debug M key from M4.6 (it's now replaced by the picker). Find and delete this block:
```ts
    if (Input.wasPressed('KeyM')) {
      const ids = this.mutationDeck.draw(1);
      if (ids.length > 0) {
        const m = ALL_MUTATIONS.find((x) => x.id === ids[0])!;
        this.applyMutation(m);
        // eslint-disable-next-line no-console
        console.log('[M4.6 debug] granted mutation:', m.name);
      }
    }
```

- [ ] **Step 4: Verify**
- `npx tsc --noEmit` clean
- `npm test` — same count (no new tests)
- `npm run lint` silent

- [ ] **Step 5: Commit**

```bash
git add src/ui/MutationCard.ts src/ui/MutationPicker.ts src/scenes/GameScene.ts
git commit -m "feat(mutations): add picker UI — 3 cards on threshold, click to apply"
```

**Playtest checkpoint:** kill 5 enemies. The screen dims, 3 mutation cards appear. Click one — it applies, picker closes, game resumes. Picked mutation is removed from the deck (next picker shows 3 others). Keep going: 5 more kills → another picker. After 8 picks the deck is empty and absorbed essences just count up with no picker (still triggers — confirm in M4.10).

---

## Task M4.8 — HUD essence counter + active mutation icons

Add a small "X/5" essence indicator below the HP bar, plus a horizontal row of small colored dots showing which mutations are active.

**Files:**
- Modify: `src/ui/HUD.ts`
- Modify: `src/scenes/GameScene.ts`

- [ ] **Step 1: Extend HUD**

Read `src/ui/HUD.ts`. Replace its full contents:
```ts
import { Container, Graphics, Text } from 'pixi.js';

const PAD = 20;
const HP_WIDTH = 240;
const HP_HEIGHT = 18;
const COOLDOWN_RADIUS = 22;
const ESSENCE_BAR_WIDTH = 240;
const ESSENCE_BAR_HEIGHT = 8;
const ESSENCE_GAP = 8;             // spacing between HP bar and essence bar
const MUTATION_DOT_RADIUS = 6;
const MUTATION_DOT_SPACING = 16;
const MUTATION_ROW_GAP = 12;       // spacing between essence bar and mutation row

export class HUD {
  readonly container = new Container();
  private hpBg: Graphics;
  private hpFg: Graphics;
  private hpLabel: Text;
  private timerText: Text;
  private cooldownIndicator: Graphics;
  private cooldownLabel: Text;
  private essenceBg: Graphics;
  private essenceFg: Graphics;
  private essenceLabel: Text;
  private mutationRow: Container;

  constructor() {
    // HP bar (top-left).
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

    // Essence bar (just below HP).
    const essenceY = PAD + HP_HEIGHT + ESSENCE_GAP;
    this.essenceBg = new Graphics()
      .rect(0, 0, ESSENCE_BAR_WIDTH, ESSENCE_BAR_HEIGHT)
      .fill({ color: 0x000000, alpha: 0.5 });
    this.essenceBg.position.set(PAD, essenceY);

    this.essenceFg = new Graphics()
      .rect(0, 0, ESSENCE_BAR_WIDTH, ESSENCE_BAR_HEIGHT)
      .fill(0xc0a0ff);
    this.essenceFg.position.set(PAD, essenceY);
    this.essenceFg.scale.x = 0;

    this.essenceLabel = new Text({
      text: '0/5',
      style: { fill: 0xc0a0ff, fontSize: 10, fontFamily: 'Arial', fontWeight: 'bold' },
    });
    this.essenceLabel.position.set(PAD + ESSENCE_BAR_WIDTH + 6, essenceY - 2);

    // Mutation icon row (below essence bar).
    this.mutationRow = new Container();
    this.mutationRow.position.set(PAD, essenceY + ESSENCE_BAR_HEIGHT + MUTATION_ROW_GAP);

    // Timer (top-right).
    this.timerText = new Text({
      text: '0:00',
      style: { fill: 0xffffff, fontSize: 22, fontFamily: 'monospace' },
    });
    this.timerText.anchor.set(1, 0);

    // Cooldown ring (bottom-left).
    this.cooldownIndicator = new Graphics();
    this.cooldownLabel = new Text({
      text: 'LMB',
      style: { fill: 0xffffff, fontSize: 10, fontFamily: 'Arial', fontWeight: 'bold' },
    });
    this.cooldownLabel.anchor.set(0.5);

    this.container.addChild(
      this.hpBg, this.hpFg, this.hpLabel,
      this.essenceBg, this.essenceFg, this.essenceLabel,
      this.mutationRow,
      this.timerText,
      this.cooldownIndicator, this.cooldownLabel,
    );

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

  setCastCooldown(fraction: number): void {
    this.cooldownIndicator.clear();
    this.cooldownIndicator
      .circle(0, 0, COOLDOWN_RADIUS)
      .fill({ color: 0x000000, alpha: 0.5 });
    if (fraction >= 1) {
      this.cooldownIndicator.circle(0, 0, COOLDOWN_RADIUS - 3).fill(0xffe066);
    } else if (fraction > 0) {
      this.cooldownIndicator.moveTo(0, 0);
      this.cooldownIndicator.arc(0, 0, COOLDOWN_RADIUS - 3, -Math.PI / 2, -Math.PI / 2 + fraction * Math.PI * 2);
      this.cooldownIndicator.lineTo(0, 0);
      this.cooldownIndicator.fill(0xffe066);
    }
  }

  /** count of essences absorbed toward next pick; threshold = denominator for label. */
  setEssenceProgress(count: number, threshold: number): void {
    this.essenceFg.scale.x = Math.max(0, Math.min(1, count / threshold));
    this.essenceLabel.text = `${count}/${threshold}`;
  }

  /** Replace the mutation icon row with one colored dot per active mutation. */
  setActiveMutations(colors: number[]): void {
    this.mutationRow.removeChildren();
    for (let i = 0; i < colors.length; i++) {
      const dot = new Graphics().circle(0, 0, MUTATION_DOT_RADIUS).fill(0xffffff);
      dot.tint = colors[i]!;
      dot.position.set(MUTATION_DOT_RADIUS + i * MUTATION_DOT_SPACING, MUTATION_DOT_RADIUS);
      this.mutationRow.addChild(dot);
    }
  }

  resize(width: number, height: number): void {
    this.timerText.position.set(width - PAD, PAD);
    this.cooldownIndicator.position.set(PAD + COOLDOWN_RADIUS, height - PAD - COOLDOWN_RADIUS);
    this.cooldownLabel.position.set(PAD + COOLDOWN_RADIUS, height - PAD - COOLDOWN_RADIUS);
  }
}
```

- [ ] **Step 2: Push state from GameScene each frame**

Read `src/scenes/GameScene.ts`. In `update(dt)`, find the HUD setter block:
```ts
    this.hud.setHpFraction(this.player.health.fraction());
    this.hud.setRunTime(this.runTime);
    this.hud.setCastCooldown(this.player.primary.cooldownFraction(this.currentPlan.cooldown));
```

Add the new setters right after:
```ts
    this.hud.setEssenceProgress(this.essenceTracker.getCount(), this.essenceTracker.threshold);
    this.hud.setActiveMutations(this.activeMutations.map((m) => m.color));
```

- [ ] **Step 3: Verify**
- `npx tsc --noEmit` clean
- `npm test` — same count
- `npm run lint` silent

- [ ] **Step 4: Commit**

```bash
git add src/ui/HUD.ts src/scenes/GameScene.ts
git commit -m "feat(hud): add essence counter + active mutation dot row"
```

**Playtest checkpoint:** below the HP bar is now a lavender essence bar (X/5). As you absorb orbs, it fills. After picking a mutation, a colored dot for it appears below the essence bar. After several picks, the row has multiple dots in pick order.

---

## Task M4.9 — Projectile color blending across active mutations

When multiple mutations are active, the projectile's color is the average RGB of each mutation's color. Pure mutations (lifesteal/detonate) contribute too, even though they have no `applyToPlan`.

**Files:**
- Create: `src/util/colorBlend.ts`
- Create: `tests/util/colorBlend.test.ts`
- Modify: `src/scenes/GameScene.ts`

- [ ] **Step 1: Add failing colorBlend tests**

Create `tests/util/colorBlend.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { blendColors } from '../../src/util/colorBlend';

describe('blendColors', () => {
  it('returns the single color when only one is provided', () => {
    expect(blendColors([0xff0000])).toBe(0xff0000);
  });

  it('averages two colors channel-by-channel', () => {
    // red + blue = purple-ish (0x800080)
    expect(blendColors([0xff0000, 0x0000ff])).toBe(0x7f007f);
  });

  it('averages three colors', () => {
    // red + green + blue = grey (each channel averages to 0x55)
    expect(blendColors([0xff0000, 0x00ff00, 0x0000ff])).toBe(0x555555);
  });

  it('handles empty list with a fallback yellow', () => {
    expect(blendColors([])).toBe(0xffe066);
  });

  it('handles white + black = mid grey', () => {
    expect(blendColors([0xffffff, 0x000000])).toBe(0x7f7f7f);
  });
});
```

- [ ] **Step 2: Run, verify 5 new failures**

Run: `npx vitest run tests/util/colorBlend.test.ts`
Expected: 5 failures.

- [ ] **Step 3: Implement blendColors**

Create `src/util/colorBlend.ts`:
```ts
const DEFAULT_FALLBACK = 0xffe066;

/**
 * Average a list of 24-bit hex colors channel-by-channel. Empty list returns
 * the project's default sodium yellow.
 */
export function blendColors(colors: number[]): number {
  if (colors.length === 0) return DEFAULT_FALLBACK;
  if (colors.length === 1) return colors[0]!;
  let r = 0;
  let g = 0;
  let b = 0;
  for (const c of colors) {
    r += (c >> 16) & 0xff;
    g += (c >> 8) & 0xff;
    b += c & 0xff;
  }
  const n = colors.length;
  return ((Math.floor(r / n) & 0xff) << 16) | ((Math.floor(g / n) & 0xff) << 8) | (Math.floor(b / n) & 0xff);
}
```

- [ ] **Step 4: Run, verify all tests pass**

Run: `npm test`
Expected: previous count + 5.

- [ ] **Step 5: Wire blended color into the plan recompose**

Read `src/scenes/GameScene.ts`. Targeted edits:

5a) Add import:
```ts
import { blendColors } from '../util/colorBlend';
```

5b) Update `recomposePlan()`:
```ts
  private recomposePlan(): void {
    this.currentPlan = composePlan(baseShotPlan(), this.activeMutations);
    if (this.activeMutations.length > 0) {
      this.currentPlan = {
        ...this.currentPlan,
        color: blendColors(this.activeMutations.map((m) => m.color)),
      };
    }
  }
```

- [ ] **Step 6: Verify**
- `npx tsc --noEmit` clean
- `npm test` — green
- `npm run lint` silent

- [ ] **Step 7: Commit**

```bash
git add src/util/colorBlend.ts tests/util/colorBlend.test.ts src/scenes/GameScene.ts
git commit -m "feat(visual): blend projectile color across active mutations"
```

**Playtest checkpoint:** before any mutation, projectiles are sodium yellow. After picking Multishot (cyan), shots tint cyan. Pick Bigger (orange) too — shots are now a cyan-orange blend. Each pick shifts the visual signature.

---

## Task M4.10 — Acceptance pass + tuning

Final M4 task. Verify the full loop end-to-end and tune any obvious issues found in playtest.

**Files:**
- Modify: (only if tuning required)

- [ ] **Step 1: Run a full 6:30 sequence**

```bash
npm run dev
```

In the browser, play the full 6:30 wave-spawn sequence. Verify:

| Behavior | Expected |
|---|---|
| Husks die in 3 shots from the player | Yes (10 dmg × 3 = 30 HP) |
| First kill drops a lavender orb | Yes |
| Orb pulls toward you within ~80px | Yes (gentle drift) |
| Uncollected orb fades and despawns after 10s | Yes (last 1s alpha falls) |
| HUD essence bar fills as you absorb | Yes (0/5 → 5/5) |
| At 5/5, screen dims and 3 cards appear | Yes (gameplay frozen) |
| Click a card → it applies + game resumes + dot in HUD row | Yes |
| Each mutation visibly changes shot behavior | Yes (see M4.6 list) |
| 8th pick empties the deck — further thresholds don't reopen picker | Yes (deck.isEmpty guard) |
| Survives full 6:30 if you pick well | Should be achievable with multishot + bigger / pierce |

- [ ] **Step 2: Identify tuning issues**

Common things you might find — fix the ones that show up:

**(a) Detonate one-shots crowds, trivializing the mid game.**
- Fix: reduce `DETONATE_DAMAGE_FRACTION` to 0.3 or `DETONATE_RADIUS` to 60.

**(b) Homing makes the player invincible at long range.**
- Fix: reduce `TURN_RATE` to 2.5 in Projectile.applyHoming.

**(c) Multishot + Rapid + Pierce becomes a wall of bullets that kills everything.**
- Probably fine — the spec wants late-run power fantasy. Don't nerf unless playtest shows it kills the boss before M5 is interesting.

**(d) Essence orbs pile up and don't get absorbed (player on the move).**
- Fix: increase `MAGNET_RANGE` to 100 in Essence.ts.

**(e) Picker click registers on the second card when you aimed for the first.**
- Hit-test bug: check `MutationCard.contains` math is in same coord space as `Input.mousePos`. Both are screen coords from the picker's perspective.

**(f) Picker doesn't dismiss if you click outside any card.**
- Working as designed — picker requires a choice. If this feels wrong, add a "ESC to skip" handler (not recommended for portfolio polish).

- [ ] **Step 3: Apply tuning fixes (if any)**

Edit the files identified in Step 2. Run `npm test` and `npx tsc --noEmit` to confirm green.

- [ ] **Step 4: Final verify**
- `npx tsc --noEmit` clean
- `npm test` — all green
- `npm run lint` silent

- [ ] **Step 5: Commit (only if tuning applied)**

```bash
git add <changed files>
git commit -m "balance: M4 mutation tuning pass — <what was changed>"
```

If no changes needed, skip this step.

---

## M4 Acceptance Playtest

After all 10 tasks ship, the user playtests:

```bash
npm run dev
```

**Test plan:**
1. Survive 0:00–1:00 — only Husks, ~20 over the minute. Each kill drops a lavender orb.
2. By ~0:30 you've absorbed 5 orbs. The screen dims, 3 cards appear. Pick **Multishot** (cyan). Cards close, game resumes, you now fire 3 shots in a fan.
3. By 1:00 Motes appear in clumps of 5. Multishot makes them trivial.
4. Pick **Pierce** at next threshold. Now your fans pass through entire Mote clumps.
5. By 2:30 Echoes appear. Their red telegraph + projectile pattern is now your main threat.
6. Pick **Bigger** + **Homing** as they come up. Each pick visibly changes the projectile color (blended).
7. By 5:30 you should have 5-6 mutations active and a full power-fantasy build.
8. Stillness at 6:30: spawning stops, you clean up the last enemies.

**M4 complete** if:
- All 8 mutations get picked across a single run (one-of-each empties the deck cleanly)
- Each picked mutation visibly changes shots
- Picker reliably opens and closes on threshold + click
- HUD reflects essence progress and active mutation count
- Detonate chains in crowds; lifesteal restores HP on hit
- 79 + 25 ≈ 104 tests passing, tsc + lint clean

**Next milestone:** M5 (Boss). The Stillness at 6:30 currently leaves the world empty — M5 spawns the Boss to fight as the climax.

---

## Risks Carried Forward

- **GameScene is now ~400 lines.** Past the 200-line guideline; the SceneManager split in M8 will partition picker-state vs gameplay-state.
- **Homing nearest-enemy scan is O(N) per projectile per frame.** With many homing projectiles + many enemies, becomes O(N×M). At M4 scale (≤30 projectiles × ≤80 enemies = 2,400 ops/frame), fine. M6 polish could cache.
- **Detonate AoE doesn't recursively chain on kills.** Spec choice — chain detonation is a balance nightmare. Revisit only if playtest demands it.
- **Pierce uses a per-frame Map<Enemy, id>** to assign stable ids — small allocation churn. Acceptable; revisit if pierce becomes per-frame hot.
- **No "skip mutation" affordance.** If a player gets to 8 picks and one of them was a "trap" (e.g., Rapid stacked with already-low-damage), they can't undo. Pre-M4 design call: each mutation only appears once, the trap risk is bounded by 1 pick.

---

*End of M4 plan.*
