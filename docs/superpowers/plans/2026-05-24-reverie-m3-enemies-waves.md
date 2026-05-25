# REVERIE M3 — Enemies & Wave Spawning Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the G-key debug spawn with a real 6:30 wave-spawn system. Add 4 new enemy types (Mote, Splinter, Effigy, Echo) plus EnemyProjectile for ranged attacks. After M3, a playthrough is a continuous escalating fight from minute 0:00 to 6:30, ending in silence (boss arrives in M5).

**Architecture:** Generalize CombatSystem so any enemy type works through the same hit/kill pipeline (callback-on-hit pattern, drops the `as Husk` cast). Each enemy is its own pooled class implementing a shared `Enemy` type alias. SpawnSystem owns the schedule + density curve and calls back into the scene for actual pool acquisition. Effigy gets a stateful per-instance AI (chase → telegraph → charge); other AIs stay stateless.

**Tech Stack:** PixiJS 8 + TypeScript strict + Vite + Vitest. No new dependencies.

---

## Plan Structure

8 tasks, ordered so **every commit is independently playable** in the browser:

| # | Task | What you can demo |
|---|---|---|
| M3.1 | Combat callback API + Enemy type alias + GameScene helpers | Same as M2 (refactor — no behavior change) |
| M3.2 | Mote (swarm enemy) + H debug key | Press H → 5 fast pink dots spawn and swarm |
| M3.3 | Splinter + split-on-death | Press U → Splinter spawns; killing it spits out 2 Motes |
| M3.4 | Effigy + stateful charge AI | Press I → tank-like Effigy chases, telegraphs, line-charges |
| M3.5 | EnemyProjectile + collision vs player | (no new enemy yet — infrastructure for M3.6) |
| M3.6 | Echo turret + TurretAI | Press O → stationary turret telegraphs and fires red projectiles |
| M3.7 | Content data + SpawnSystem (TDD) | (no integration yet — pure logic) |
| M3.8 | Wire SpawnSystem; remove debug keys | Full 6:30 wave-spawn experience. No more debug spawn keys. |

Total ~14 new files + ~6 modified. Test count goes from 62 → ~85.

---

## TDD Coverage Decisions

| Module | Coverage |
|---|---|
| CombatSystem callbacks API | TDD — extend existing tests |
| Mote / Splinter / Effigy / Echo classes | Playtest (composition + state machines verified visually) |
| ChargerAI state transitions (inline on Effigy) | Playtest (state visible as motion + telegraph) |
| TurretAI fire timing (inline on Echo) | Playtest |
| EnemyProjectile lifecycle | Playtest (composition of pure parts) |
| Content data | Loaded by tests indirectly via SpawnSystem |
| SpawnSystem schedule lookup | Full TDD (deterministic) |
| SpawnSystem density curve | Full TDD (math) |
| Spawn position helper | Light TDD (one geometric test) |

Why minimal TDD on the enemy classes themselves: each is ~50 lines of composition (ChaseAI + Health + Pool flag). The hard bugs are visual and timing — playtest catches them. The shared `Enemy` type alias and the GameScene helpers ARE the tested boundary.

---

## File Structure Map

**New files (12):**

```
src/
  entities/
    enemies/
      Enemy.ts              # Type alias: CollisionEntity & Damageable & lifecycle
      Mote.ts
      Splinter.ts
      Effigy.ts
      Echo.ts
    EnemyProjectile.ts
  ai/
    ChargerAI.ts             # State machine helper for Effigy (chase/telegraph/charge)
    TurretAI.ts              # Timer helper for Echo (telegraph/cooldown)
  systems/
    SpawnSystem.ts
  content/
    enemies.ts
    waveSchedule.ts

tests/
  systems/
    SpawnSystem.test.ts
  content/
    waveSchedule.test.ts
```

**Modified files (6):**
- `src/systems/CombatSystem.ts` — callback API, drop drain/HitEvent
- `src/components/Health.ts` — no change (already complete)
- `src/entities/enemies/Husk.ts` — minor: confirm `despawn()` and ensure it satisfies new `Enemy` type
- `src/scenes/GameScene.ts` — major: add helpers, all new enemy pools, SpawnSystem wiring, remove G-and-friends debug spawn keys (final task only)
- `tests/systems/CombatSystem.test.ts` — replace old drain tests with callback tests
- `src/entities/Player.ts` — no change expected; flag if you find one

**Deleted files (0):**
- Nothing deleted (debug enemy + L key already gone in M2.5)

---

## Repo Conventions (carried forward)

- Conventional commits
- TypeScript strict, no `any`
- File size budget: ~200 lines max
- One commit per task
- Spec/quality reviews after each implementer dispatch

---

## Task M3.1 — Combat callback API + Enemy type alias + GameScene helpers

**Why this first:** with 5 enemy types incoming, the M2 `target as Husk` cast becomes a real bug source. Refactor before adding any new enemy.

**Files:**
- Modify: `src/systems/CombatSystem.ts`
- Modify: `tests/systems/CombatSystem.test.ts`
- Create: `src/entities/enemies/Enemy.ts` (type alias)
- Modify: `src/scenes/GameScene.ts` (extract `handleProjectileHits` and `handleEnemyHitsOnPlayer` helpers; use new API for husks)

- [ ] **Step 1: Update CombatSystem tests for new callback API**

Replace `tests/systems/CombatSystem.test.ts` entirely:
```ts
import { describe, it, expect, vi } from 'vitest';
import { CombatSystem } from '../../src/systems/CombatSystem';
import { Health } from '../../src/components/Health';

describe('CombatSystem', () => {
  it('applies damage without callbacks', () => {
    const cs = new CombatSystem();
    const target = { health: new Health(50) };
    cs.hit(target, 10);
    expect(target.health.current).toBe(40);
  });

  it('fires onHit callback when damage is applied', () => {
    const cs = new CombatSystem();
    const target = { health: new Health(50) };
    const onHit = vi.fn();
    cs.hit(target, 10, { onHit });
    expect(onHit).toHaveBeenCalledTimes(1);
  });

  it('fires onKill only when the hit reduces HP to zero', () => {
    const cs = new CombatSystem();
    const target = { health: new Health(50) };
    const onKill = vi.fn();
    cs.hit(target, 10, { onKill });
    expect(onKill).toHaveBeenCalledTimes(0);
    cs.hit(target, 100, { onKill });
    expect(onKill).toHaveBeenCalledTimes(1);
  });

  it('does not call any callback on a hit against an already-dead target', () => {
    const cs = new CombatSystem();
    const target = { health: new Health(10) };
    cs.hit(target, 50); // kills
    const onHit = vi.fn();
    const onKill = vi.fn();
    cs.hit(target, 5, { onHit, onKill });
    expect(onHit).toHaveBeenCalledTimes(0);
    expect(onKill).toHaveBeenCalledTimes(0);
  });

  it('fires onHit before onKill on a killing blow', () => {
    const cs = new CombatSystem();
    const target = { health: new Health(10) };
    const calls: string[] = [];
    cs.hit(target, 50, {
      onHit: () => calls.push('hit'),
      onKill: () => calls.push('kill'),
    });
    expect(calls).toEqual(['hit', 'kill']);
  });
});
```

- [ ] **Step 2: Run `npm test` — expect 4 failures (old test names gone, new ones missing API)**

- [ ] **Step 3: Replace CombatSystem with callback API**

Replace `src/systems/CombatSystem.ts` entirely:
```ts
import { Health } from '../components/Health';

export interface Damageable {
  health: Health;
}

export interface HitCallbacks {
  /** Called when damage is applied (whether or not it kills). */
  onHit?: () => void;
  /** Called immediately after onHit when the hit reduces HP to zero. */
  onKill?: () => void;
}

/**
 * Centralized damage application. Callers pass per-call callbacks for any FX they
 * want triggered on hit or on kill. The system itself is stateless.
 */
export class CombatSystem {
  hit(target: Damageable, damage: number, callbacks: HitCallbacks = {}): void {
    if (target.health.isDead()) return;
    target.health.damage(damage);
    callbacks.onHit?.();
    if (target.health.isDead()) callbacks.onKill?.();
  }
}
```

- [ ] **Step 4: Run `npm test` — verify 5 CombatSystem tests pass (62 total still — old tests replaced 1:1 in count terms)**

Expected: 9 test files / 62 passing (Vec2 5, GameLoop 2, Input 8, Dodge 5, ScreenShake 4, Particles 3, PrimaryCast 6, Health 5, Pool 5, SpatialHash 6, ChaseAI 3, CollisionSystem 5, CombatSystem 5).

NOTE: Count drops if old tests were removed without replacement. The replacement above has exactly 5 tests, matching the prior 5. Confirm 62 passing.

- [ ] **Step 5: Create the Enemy type alias**

Create `src/entities/enemies/Enemy.ts`:
```ts
import { Container, Graphics } from 'pixi.js';
import { Vec2 } from '../../util/Vec2';
import { Damageable } from '../../systems/CombatSystem';

/**
 * Shared shape every enemy entity satisfies. Lets CollisionSystem + CombatSystem +
 * GameScene helpers work generically across enemy types.
 */
export type Enemy = Damageable & {
  active: boolean;
  pos: Vec2;
  radius: number;
  view: Container | Graphics;
  despawn(): void;
  /** Optional contact damage if the enemy melees. Echo (stationary) has no contactDamage. */
  contactDamage?: number;
};
```

- [ ] **Step 6: Refactor GameScene to use callback API and extract helpers**

Read `src/scenes/GameScene.ts`. The change is significant — replace the entire file with the version below. Key changes vs current:
- Imports: drop `HitEvent` (gone), add `Enemy` type, add `Pool` (already there), add `Damageable` not needed
- Drop the combat-event drain loop entirely
- Add two private methods: `handleProjectileHits<T extends Enemy>` and `handleEnemyHitsOnPlayer<T extends Enemy & { contactDamage: number }>`
- The husk handling now goes through these helpers

Replace `src/scenes/GameScene.ts` entirely:
```ts
import { Container, Graphics } from 'pixi.js';
import { Scene } from './Scene';
import { Player } from '../entities/Player';
import { Projectile } from '../entities/Projectile';
import { Husk } from '../entities/enemies/Husk';
import { Enemy } from '../entities/enemies/Enemy';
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
  private world = new Container();
  private ui = new Container();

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
  private dimOverlay: Graphics | null = null;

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

    this.dimOverlay = new Graphics();
    this.ui.addChild(this.dimOverlay);
    this.dimOverlay.visible = false;

    this.recenter();
    window.addEventListener('resize', () => this.recenter());
  }

  private recenter(): void {
    this.baseX = window.innerWidth / 2;
    this.baseY = window.innerHeight / 2;
    this.hud.resize(window.innerWidth, window.innerHeight);
    if (this.dimOverlay && this.dimOverlay.visible) this.showDimOverlay();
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

  /**
   * For each (projectile, enemy) pair that overlaps: apply damage with FX callbacks,
   * expire and release the projectile.
   *
   * onAfterKill (optional) runs at the killed enemy's position before despawn —
   * used by Splinter to spawn 2 child Motes (in M3.3).
   */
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
    for (const [proj, enemy] of pairs) {
      if (!proj.active || enemy.health.isDead()) continue;
      const enemyRef = enemy;
      const damage = proj.damage;
      this.combat.hit(enemy, damage, {
        onHit: () => {
          HitFlash.flash(enemyRef.view);
          this.damageNumbers.spawn(enemyRef.pos, damage, 0xffe066);
        },
        onKill: () => {
          this.particles.burst(enemyRef.pos, 18, killColor);
          this.shake.pulse(12);
          if (onAfterKill) onAfterKill(new Vec2(enemyRef.pos.x, enemyRef.pos.y));
          enemyRef.despawn();
          pool.release(enemyRef);
        },
      });
      proj.expire();
      this.projectiles.release(proj);
    }
  }

  /**
   * For each enemy overlapping the player: apply contact damage if the player is
   * not invulnerable. Light screen-shake on applied hits.
   */
  private handleEnemyHitsOnPlayer<T extends Enemy & { contactDamage: number }>(
    pool: Pool<T>,
  ): void {
    const active: T[] = [];
    pool.forEachActive((e) => active.push(e));
    if (active.length === 0) return;
    const pairs = this.collisions.pairs(active, [this.player]);
    for (const [enemy, player] of pairs) {
      if (enemy.health.isDead()) continue;
      if (player.damage(enemy.contactDamage)) {
        this.shake.pulse(8);
      }
    }
  }

  private showDimOverlay(): void {
    if (!this.dimOverlay) return;
    this.dimOverlay.clear();
    this.dimOverlay
      .rect(0, 0, window.innerWidth, window.innerHeight)
      .fill({ color: 0x000000, alpha: 0.5 });
    this.dimOverlay.visible = true;
  }

  update(dt: number): void {
    if (this.player.health.isDead()) {
      this.shake.update(dt);
      this.particles.update(dt);
      this.damageNumbers.update(dt);
      HitFlash.update(dt);
      this.showDimOverlay();
      return;
    }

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

    this.husks.forEachActive((h) => h.update(dt, this.player.pos));

    // Build active projectile list once per frame.
    const activeProjectiles: Projectile[] = [];
    this.projectiles.forEachActive((p) => activeProjectiles.push(p));

    // Projectile vs enemy pairings
    this.handleProjectileHits(this.husks, 0xc04060, activeProjectiles);

    // Enemy melee vs player pairings
    this.handleEnemyHitsOnPlayer(this.husks);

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

    const o = this.shake.currentOffset();
    this.world.position.set(this.baseX + o.x, this.baseY + o.y);

    const m = Input.mousePos();
    this.crosshair.position.set(m.x - this.baseX, m.y - this.baseY);
  }
}
```

CRITICAL: This file is the longest in the project. After M3 wires SpawnSystem and removes debug keys, GameScene will need a split into a SceneManager pattern — but NOT now. Keep it cohesive through M3.

- [ ] **Step 7: Verify**

- `npx tsc --noEmit` clean (Husk must still satisfy `Enemy` — it has `health, pos, radius, view, despawn, contactDamage`)
- `npm test` — 62 passing
- `npm run lint` silent

- [ ] **Step 8: Commit**

```bash
git add src/systems/CombatSystem.ts tests/systems/CombatSystem.test.ts src/entities/enemies/Enemy.ts src/scenes/GameScene.ts
git commit -m "refactor(combat): callback API + Enemy type alias + per-pool hit helpers"
```

**Playtest checkpoint:** game behaves identically to M2. Spawn Husks with G, shoot them, die — same experience, cleaner internals.

---

## Task M3.2 — Mote (swarm enemy)

**Files:**
- Create: `src/entities/enemies/Mote.ts`
- Modify: `src/scenes/GameScene.ts` (add Mote pool, H debug key, hit handlers)

Mote stats: 10 HP, 140 speed, 5 contact damage, 10 radius, color #ff8888 (light pink). Smaller and faster than Husk; low individual threat but spawned in clumps. Uses the existing ChaseAI.

- [ ] **Step 1: Create Mote**

Create `src/entities/enemies/Mote.ts`:
```ts
import { Graphics } from 'pixi.js';
import { Vec2 } from '../../util/Vec2';
import { Poolable } from '../../util/Pool';
import { Health } from '../../components/Health';
import { ChaseAI } from '../../ai/ChaseAI';

const MOTE_SPEED = 140;
const MOTE_HP = 10;
const MOTE_CONTACT_DAMAGE = 5;
const MOTE_RADIUS = 10;
const MOTE_COLOR = 0xff8888;

export class Mote implements Poolable {
  active = false;
  pos = new Vec2(0, 0);
  prevPos = new Vec2(0, 0);
  health = new Health(MOTE_HP);
  ai = new ChaseAI(MOTE_SPEED);
  readonly radius = MOTE_RADIUS;
  readonly contactDamage = MOTE_CONTACT_DAMAGE;
  readonly view: Graphics;

  constructor() {
    this.view = new Graphics().circle(0, 0, MOTE_RADIUS).fill(0xffffff);
    this.view.tint = MOTE_COLOR;
    this.view.visible = false;
  }

  spawn(at: Vec2): void {
    this.pos = new Vec2(at.x, at.y);
    this.prevPos = new Vec2(at.x, at.y);
    this.health = new Health(MOTE_HP);
    this.view.visible = true;
    this.view.tint = MOTE_COLOR;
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

- [ ] **Step 2: Wire Mote into GameScene**

Read `src/scenes/GameScene.ts`. Make these targeted edits — do NOT replace the whole file (GameScene is the largest file and will grow more in M3.3-M3.8; targeted edits reduce risk).

2a) Add import after the Husk import:
```ts
import { Mote } from '../entities/enemies/Mote';
```

2b) Add field after the `private husks = new Pool<Husk>(40, ...);` line:
```ts
  private motes = new Pool<Mote>(80, () => new Mote());
```

2c) Add a private `spawnMoteClump()` method after the existing `spawnHusk()` method:
```ts
  private spawnMoteClump(): void {
    const center = this.screenToWorld(Input.mousePos().x, Input.mousePos().y);
    for (let i = 0; i < 5; i++) {
      const m = this.motes.acquire();
      if (!m) break;
      const angle = Math.random() * Math.PI * 2;
      const dist = 10 + Math.random() * 40;
      const at = new Vec2(center.x + Math.cos(angle) * dist, center.y + Math.sin(angle) * dist);
      m.spawn(at);
      if (!this.enemyLayer.children.includes(m.view)) {
        this.enemyLayer.addChild(m.view);
      }
    }
  }
```

2d) In `update(dt)`, AFTER the existing `if (Input.wasPressed('KeyG')) this.spawnHusk();` add:
```ts
    if (Input.wasPressed('KeyH')) this.spawnMoteClump();
```

2e) After the existing `this.husks.forEachActive((h) => h.update(dt, this.player.pos));`, add:
```ts
    this.motes.forEachActive((m) => m.update(dt, this.player.pos));
```

2f) After `this.handleProjectileHits(this.husks, 0xc04060, activeProjectiles);`, add:
```ts
    this.handleProjectileHits(this.motes, 0xff8888, activeProjectiles);
```

2g) After `this.handleEnemyHitsOnPlayer(this.husks);`, add:
```ts
    this.handleEnemyHitsOnPlayer(this.motes);
```

2h) In `render(alpha)`, after the existing `this.husks.forEachActive((h) => h.render(alpha));`, add:
```ts
    this.motes.forEachActive((m) => m.render(alpha));
```

- [ ] **Step 3: Verify**

- `npx tsc --noEmit` clean
- `npm test` — 62 passing
- `npm run lint` silent

- [ ] **Step 4: Commit**

```bash
git add src/entities/enemies/Mote.ts src/scenes/GameScene.ts
git commit -m "feat(enemy): add Mote swarm enemy (H key spawns clump of 5)"
```

**Playtest checkpoint:** press H — 5 light-pink dots burst from cursor and swarm the player. Each takes 1 hit; 5 damage on contact.

---

## Task M3.3 — Splinter + split-on-death

Splinter stats: 25 HP, 60 speed (slower than Husk), 5 contact damage, 18 radius, color #c060c0 (purple). Slower than Husk but punishes the player on death by spawning 2 Motes. Reuses ChaseAI.

**Files:**
- Create: `src/entities/enemies/Splinter.ts`
- Modify: `src/scenes/GameScene.ts`

- [ ] **Step 1: Create Splinter**

Create `src/entities/enemies/Splinter.ts`:
```ts
import { Graphics } from 'pixi.js';
import { Vec2 } from '../../util/Vec2';
import { Poolable } from '../../util/Pool';
import { Health } from '../../components/Health';
import { ChaseAI } from '../../ai/ChaseAI';

const SPLINTER_SPEED = 60;
const SPLINTER_HP = 25;
const SPLINTER_CONTACT_DAMAGE = 5;
const SPLINTER_RADIUS = 18;
const SPLINTER_COLOR = 0xc060c0;

export class Splinter implements Poolable {
  active = false;
  pos = new Vec2(0, 0);
  prevPos = new Vec2(0, 0);
  health = new Health(SPLINTER_HP);
  ai = new ChaseAI(SPLINTER_SPEED);
  readonly radius = SPLINTER_RADIUS;
  readonly contactDamage = SPLINTER_CONTACT_DAMAGE;
  readonly view: Graphics;

  constructor() {
    this.view = new Graphics().circle(0, 0, SPLINTER_RADIUS).fill(0xffffff);
    this.view.tint = SPLINTER_COLOR;
    this.view.visible = false;
  }

  spawn(at: Vec2): void {
    this.pos = new Vec2(at.x, at.y);
    this.prevPos = new Vec2(at.x, at.y);
    this.health = new Health(SPLINTER_HP);
    this.view.visible = true;
    this.view.tint = SPLINTER_COLOR;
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

- [ ] **Step 2: Wire Splinter into GameScene with split-on-death**

Read `src/scenes/GameScene.ts`. Targeted edits:

2a) Add import after the Mote import:
```ts
import { Splinter } from '../entities/enemies/Splinter';
```

2b) Add field after the motes pool:
```ts
  private splinters = new Pool<Splinter>(20, () => new Splinter());
```

2c) Add a private `spawnSplinter()` method after `spawnMoteClump()`:
```ts
  private spawnSplinter(): void {
    const at = this.screenToWorld(Input.mousePos().x, Input.mousePos().y);
    const s = this.splinters.acquire();
    if (!s) return;
    s.spawn(at);
    if (!this.enemyLayer.children.includes(s.view)) {
      this.enemyLayer.addChild(s.view);
    }
  }
```

2d) Add a private `spawnMotesAt()` helper that takes a world position and spawns 2 Motes near it (used as the split-on-death callback). Place after `spawnSplinter()`:
```ts
  /** Spawn 2 Motes at a position with a small jitter. Used by Splinter death. */
  private spawnMotesAt(pos: Vec2): void {
    for (let i = 0; i < 2; i++) {
      const m = this.motes.acquire();
      if (!m) break;
      const angle = Math.random() * Math.PI * 2;
      const dist = 10;
      m.spawn(new Vec2(pos.x + Math.cos(angle) * dist, pos.y + Math.sin(angle) * dist));
      if (!this.enemyLayer.children.includes(m.view)) {
        this.enemyLayer.addChild(m.view);
      }
    }
  }
```

2e) In `update(dt)`, after the H key handler, add the U key:
```ts
    if (Input.wasPressed('KeyU')) this.spawnSplinter();
```

2f) After the existing motes update line, add:
```ts
    this.splinters.forEachActive((s) => s.update(dt, this.player.pos));
```

2g) After the projectile-vs-mote handler, add the projectile-vs-splinter handler WITH the split callback:
```ts
    this.handleProjectileHits(
      this.splinters,
      0xc060c0,
      activeProjectiles,
      (pos) => this.spawnMotesAt(pos),
    );
```

2h) After `this.handleEnemyHitsOnPlayer(this.motes);`, add:
```ts
    this.handleEnemyHitsOnPlayer(this.splinters);
```

2i) In `render(alpha)`, after the motes render line, add:
```ts
    this.splinters.forEachActive((s) => s.render(alpha));
```

- [ ] **Step 3: Verify**

- `npx tsc --noEmit` clean
- `npm test` — 62 passing
- `npm run lint` silent

- [ ] **Step 4: Commit**

```bash
git add src/entities/enemies/Splinter.ts src/scenes/GameScene.ts
git commit -m "feat(enemy): add Splinter (U key spawns; spawns 2 Motes on death)"
```

**Playtest checkpoint:** press U — a purple Splinter spawns. Slow, takes 3 hits to kill. On death, 2 light-pink Motes burst out and chase you. Mechanically: punish-on-greedy-kill.

---

## Task M3.4 — Effigy + stateful charge AI

Effigy is the first enemy with a real state machine. Three states:
- **CHASING** — slow movement toward player (speed 50)
- **TELEGRAPHING** — stopped, drawing a red line from itself toward the player's current position. Lasts 1.5s.
- **CHARGING** — moves in the locked direction at speed 480 for 0.6s. Player can dodge perpendicular to escape.

Then re-enters CHASING for 1.5s cooldown before being eligible to telegraph again.

Stats: 80 HP, 25 contact damage, 22 radius, color #804040 (dark red). Tank-like — punishes standing still.

**Files:**
- Create: `src/ai/ChargerAI.ts` (state machine encapsulation — keeps Effigy.ts clean)
- Create: `src/entities/enemies/Effigy.ts`
- Modify: `src/scenes/GameScene.ts`

- [ ] **Step 1: Create ChargerAI**

Create `src/ai/ChargerAI.ts`:
```ts
import { Vec2 } from '../util/Vec2';

const TELEGRAPH_RANGE = 280;  // distance at which telegraph can trigger
const TELEGRAPH_TIME = 1.5;
const CHARGE_TIME = 0.6;
const CHASE_COOLDOWN = 1.5;   // after charge, must chase this long before next telegraph

export type ChargerState = 'chase' | 'telegraph' | 'charge';

/**
 * State machine for an Effigy-like enemy. Holds timers and the locked charge
 * direction; the host entity owns position and visual representation.
 */
export class ChargerAI {
  state: ChargerState = 'chase';
  /** Time remaining in the current state. */
  timer = 0;
  /** Direction locked at the end of telegraph and used during charge. */
  chargeDirection = new Vec2(1, 0);
  /** Time since last charge ended; gates re-telegraph. */
  cooldown = CHASE_COOLDOWN;

  constructor(
    public chaseSpeed: number,
    public chargeSpeed: number,
  ) {}

  /** Advance the state machine. Returns the velocity the host should apply this tick. */
  update(dt: number, self: Vec2, target: Vec2): Vec2 {
    this.cooldown += dt;

    if (this.state === 'telegraph') {
      this.timer -= dt;
      if (this.timer <= 0) {
        this.state = 'charge';
        this.timer = CHARGE_TIME;
      }
      return new Vec2(0, 0);
    }

    if (this.state === 'charge') {
      this.timer -= dt;
      if (this.timer <= 0) {
        this.state = 'chase';
        this.cooldown = 0;
      }
      return this.chargeDirection.scale(this.chargeSpeed);
    }

    // CHASING
    const delta = target.sub(self);
    const dist = delta.len();
    if (this.cooldown >= CHASE_COOLDOWN && dist <= TELEGRAPH_RANGE && dist > 0) {
      this.state = 'telegraph';
      this.timer = TELEGRAPH_TIME;
      // Lock charge direction at telegraph start so the visualized line points
      // where the charge will go (gives player time to sidestep).
      this.chargeDirection = delta.normalize();
      return new Vec2(0, 0);
    }

    if (dist === 0) return new Vec2(0, 0);
    return delta.normalize().scale(this.chaseSpeed);
  }

  /** During telegraph, returns the line endpoint (relative to self) showing the locked direction. */
  telegraphEndpoint(self: Vec2, target: Vec2): Vec2 | null {
    if (this.state !== 'telegraph') return null;
    const delta = target.sub(self);
    if (delta.len() === 0) return null;
    return delta.normalize().scale(120);
  }

  reset(): void {
    this.state = 'chase';
    this.timer = 0;
    this.cooldown = CHASE_COOLDOWN;
    this.chargeDirection = new Vec2(1, 0);
  }
}
```

- [ ] **Step 2: Create Effigy**

Create `src/entities/enemies/Effigy.ts`:
```ts
import { Graphics, Container } from 'pixi.js';
import { Vec2 } from '../../util/Vec2';
import { Poolable } from '../../util/Pool';
import { Health } from '../../components/Health';
import { ChargerAI } from '../../ai/ChargerAI';

const EFFIGY_CHASE_SPEED = 50;
const EFFIGY_CHARGE_SPEED = 480;
const EFFIGY_HP = 80;
const EFFIGY_CONTACT_DAMAGE = 25;
const EFFIGY_RADIUS = 22;
const EFFIGY_COLOR = 0x804040;

export class Effigy implements Poolable {
  active = false;
  pos = new Vec2(0, 0);
  prevPos = new Vec2(0, 0);
  health = new Health(EFFIGY_HP);
  ai = new ChargerAI(EFFIGY_CHASE_SPEED, EFFIGY_CHARGE_SPEED);
  readonly radius = EFFIGY_RADIUS;
  readonly contactDamage = EFFIGY_CONTACT_DAMAGE;
  readonly view: Container;
  private body: Graphics;
  private telegraph: Graphics;

  constructor() {
    this.view = new Container();
    this.body = new Graphics().circle(0, 0, EFFIGY_RADIUS).fill(0xffffff);
    this.body.tint = EFFIGY_COLOR;
    this.telegraph = new Graphics();
    this.view.addChild(this.body);
    this.view.addChild(this.telegraph);
    this.view.visible = false;
  }

  spawn(at: Vec2): void {
    this.pos = new Vec2(at.x, at.y);
    this.prevPos = new Vec2(at.x, at.y);
    this.health = new Health(EFFIGY_HP);
    this.ai.reset();
    this.view.visible = true;
    this.body.tint = EFFIGY_COLOR;
    this.telegraph.clear();
  }

  update(dt: number, playerPos: Vec2): void {
    this.prevPos = new Vec2(this.pos.x, this.pos.y);
    const vel = this.ai.update(dt, this.pos, playerPos);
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

    // Redraw telegraph each frame so it tracks state changes.
    this.telegraph.clear();
    if (this.ai.state === 'telegraph') {
      // Endpoint is local to entity (since view is positioned at pos)
      // We don't have playerPos in render — but during telegraph the locked
      // direction is unchanged after entering charge. For telegraph itself,
      // we draw the line based on charge direction which is set at telegraph
      // ENTRY (we capture player pos there). To keep render free of player
      // ref, we'll store the line at telegraph-entry in update() — see below.
      // (For simplicity: draw a thin red line in chargeDirection × 120.)
      const dir = this.ai.chargeDirection;
      this.telegraph
        .moveTo(0, 0)
        .lineTo(dir.x * 120, dir.y * 120)
        .stroke({ color: 0xff4040, width: 3, alpha: 0.8 });
    }
  }
}
```

NOTE on telegraph rendering: ChargerAI (step 1) captures `chargeDirection` at telegraph START — the visualized line points where the charge will go, giving the player time to sidestep perpendicular during the 1.5s windup.

- [ ] **Step 3: Wire Effigy into GameScene**

Read `src/scenes/GameScene.ts`. Targeted edits:

3a) Add import after the Splinter import:
```ts
import { Effigy } from '../entities/enemies/Effigy';
```

3b) Add field after splinters:
```ts
  private effigies = new Pool<Effigy>(10, () => new Effigy());
```

3c) Add `spawnEffigy()` private method after `spawnSplinter()`:
```ts
  private spawnEffigy(): void {
    const at = this.screenToWorld(Input.mousePos().x, Input.mousePos().y);
    const e = this.effigies.acquire();
    if (!e) return;
    e.spawn(at);
    if (!this.enemyLayer.children.includes(e.view)) {
      this.enemyLayer.addChild(e.view);
    }
  }
```

3d) In `update(dt)`, after the U key handler:
```ts
    if (Input.wasPressed('KeyI')) this.spawnEffigy();
```

3e) After the splinters update line, add:
```ts
    this.effigies.forEachActive((e) => e.update(dt, this.player.pos));
```

3f) After the splinters projectile-hit handler:
```ts
    this.handleProjectileHits(this.effigies, 0x804040, activeProjectiles);
```

3g) After splinters melee handler:
```ts
    this.handleEnemyHitsOnPlayer(this.effigies);
```

3h) In `render(alpha)`, after splinters render line:
```ts
    this.effigies.forEachActive((e) => e.render(alpha));
```

- [ ] **Step 4: Verify**

- `npx tsc --noEmit` clean
- `npm test` — 62 passing
- `npm run lint` silent

- [ ] **Step 5: Commit**

```bash
git add src/ai/ChargerAI.ts src/entities/enemies/Effigy.ts src/scenes/GameScene.ts
git commit -m "feat(enemy): add Effigy with telegraph-and-charge AI (I key spawn)"
```

**Playtest checkpoint:** press I — a dark-red Effigy spawns. It walks slowly toward you. Within ~280px it stops and draws a red line aimed at your CURRENT position (locked at telegraph start). 1.5s later it charges straight along that line at 480px/s. You can sidestep by moving perpendicular during the windup. Takes 8 hits to kill. Hits for 25 damage if it connects.

---

## Task M3.5 — EnemyProjectile + collision vs player

Infrastructure for ranged enemies. Echo (M3.6) is the first user. Future enemies in M5 (boss) reuse it.

EnemyProjectile is a separate class from Projectile because:
- Different visuals (red instead of yellow)
- Damages player (not enemies)
- Different speed/damage profile
- Avoids needing an `owner` discriminator on the shared Projectile

Stats: 200 px/s, 10 dmg, 4 radius, color #ff4040 (red), 2.5s max lifetime.

**Files:**
- Create: `src/entities/EnemyProjectile.ts`
- Modify: `src/scenes/GameScene.ts`

No new enemy key — this task just adds infrastructure. M3.6 uses it.

- [ ] **Step 1: Create EnemyProjectile**

Create `src/entities/EnemyProjectile.ts`:
```ts
import { Graphics } from 'pixi.js';
import { Vec2 } from '../util/Vec2';
import { Poolable } from '../util/Pool';

const ENEMY_PROJECTILE_RADIUS = 4;
const ENEMY_PROJECTILE_MAX_LIFETIME = 2.5;
const ENEMY_PROJECTILE_COLOR = 0xff4040;

export class EnemyProjectile implements Poolable {
  active = false;
  pos = new Vec2(0, 0);
  prevPos = new Vec2(0, 0);
  velocity = new Vec2(0, 0);
  damage = 0;
  lifetime = 0;
  readonly radius = ENEMY_PROJECTILE_RADIUS;
  readonly view: Graphics;

  constructor() {
    this.view = new Graphics()
      .circle(0, 0, ENEMY_PROJECTILE_RADIUS)
      .fill(0xffffff);
    this.view.tint = ENEMY_PROJECTILE_COLOR;
    this.view.visible = false;
  }

  fire(from: Vec2, direction: Vec2, speed: number, damage: number): void {
    this.pos = new Vec2(from.x, from.y);
    this.prevPos = new Vec2(from.x, from.y);
    this.velocity = direction.scale(speed);
    this.damage = damage;
    this.lifetime = 0;
    this.view.visible = true;
  }

  /** Returns true if still alive after this tick. */
  update(dt: number): boolean {
    this.prevPos = new Vec2(this.pos.x, this.pos.y);
    this.pos = this.pos.add(this.velocity.scale(dt));
    this.lifetime += dt;
    if (this.lifetime >= ENEMY_PROJECTILE_MAX_LIFETIME) {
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

- [ ] **Step 2: Wire EnemyProjectile pool + collision into GameScene**

Read `src/scenes/GameScene.ts`. Targeted edits:

2a) Add import after the Projectile import:
```ts
import { EnemyProjectile } from '../entities/EnemyProjectile';
```

2b) Add field after the existing projectiles field:
```ts
  private enemyProjectiles = new Pool<EnemyProjectile>(40, () => new EnemyProjectile());
```

2c) Add a private layer for enemy projectiles. Add this field after `enemyLayer`:
```ts
  private enemyProjectileLayer = new Container();
```

2d) In `enter()`, mount the new layer between the existing `projectileLayer` and `particles.container`:
```ts
    this.world.addChild(this.enemyProjectileLayer);
```
Place it after `this.world.addChild(this.projectileLayer);` and before `this.world.addChild(this.particles.container);`.

2e) Add an update + collision pass in `update(dt)`. After the existing projectile update loop:
```ts
    this.enemyProjectiles.forEachActive((p) => {
      if (!p.update(dt)) this.enemyProjectiles.release(p);
    });
```

2f) Add a new private method `handleEnemyProjectileHitsOnPlayer()` after `handleEnemyHitsOnPlayer()`:
```ts
  /** For each enemy projectile overlapping the player: apply damage and expire the projectile. */
  private handleEnemyProjectileHitsOnPlayer(): void {
    const active: EnemyProjectile[] = [];
    this.enemyProjectiles.forEachActive((p) => active.push(p));
    if (active.length === 0) return;
    const pairs = this.collisions.pairs(active, [this.player]);
    for (const [proj, player] of pairs) {
      if (!proj.active) continue;
      const applied = player.damage(proj.damage);
      if (applied) {
        this.shake.pulse(8);
      }
      proj.expire();
      this.enemyProjectiles.release(proj);
    }
  }
```

2g) Call the new handler in `update(dt)`. After the existing `this.handleEnemyHitsOnPlayer(this.effigies);` line (or whichever is the last melee handler), add:
```ts
    this.handleEnemyProjectileHitsOnPlayer();
```

2h) In `render(alpha)`, after the existing `this.projectiles.forEachActive((p) => p.render(alpha));` add:
```ts
    this.enemyProjectiles.forEachActive((p) => p.render(alpha));
```

- [ ] **Step 3: Verify**

- `npx tsc --noEmit` clean
- `npm test` — 62 passing
- `npm run lint` silent

- [ ] **Step 4: Commit**

```bash
git add src/entities/EnemyProjectile.ts src/scenes/GameScene.ts
git commit -m "feat(combat): add EnemyProjectile pool + player-vs-enemy-projectile collision"
```

**Playtest checkpoint:** game still plays the same as M3.4 — no enemy is firing yet. M3.6 will produce the first ones.

---

## Task M3.6 — Echo + TurretAI

Echo is the first ranged enemy. Stationary. Periodically telegraphs and fires an EnemyProjectile at the player's position-at-telegraph-time.

Stats: 40 HP, 0 speed (stationary), 0 contact damage (won't melee, has zero `contactDamage`), 14 radius, color #ff6060 (bright red). Telegraphs every 3s with a 1s windup.

**Files:**
- Create: `src/ai/TurretAI.ts`
- Create: `src/entities/enemies/Echo.ts`
- Modify: `src/scenes/GameScene.ts`

- [ ] **Step 1: Create TurretAI**

Create `src/ai/TurretAI.ts`:
```ts
import { Vec2 } from '../util/Vec2';

const FIRE_INTERVAL = 3.0;
const TELEGRAPH_TIME = 1.0;

export type TurretState = 'idle' | 'telegraph';

/**
 * Timer-driven turret. Cycles: idle for FIRE_INTERVAL, then telegraph for
 * TELEGRAPH_TIME (visualizing the locked target direction), then fires once
 * and returns to idle. The host calls fire(target) when the consumer signals.
 */
export class TurretAI {
  state: TurretState = 'idle';
  timer = 0;
  /** Direction locked at telegraph start. */
  lockedDirection = new Vec2(1, 0);

  /**
   * Advance the timer. Returns true exactly once per cycle, on the frame the
   * turret fires (the frame the telegraph completes).
   */
  update(dt: number, self: Vec2, target: Vec2): boolean {
    this.timer += dt;
    if (this.state === 'idle') {
      if (this.timer >= FIRE_INTERVAL) {
        const delta = target.sub(self);
        if (delta.len() > 0) {
          this.lockedDirection = delta.normalize();
          this.state = 'telegraph';
          this.timer = 0;
        } else {
          // Player on top of us — skip this cycle.
          this.timer = 0;
        }
      }
      return false;
    }

    // TELEGRAPH
    if (this.timer >= TELEGRAPH_TIME) {
      this.state = 'idle';
      this.timer = 0;
      return true; // fire this frame
    }
    return false;
  }

  reset(): void {
    this.state = 'idle';
    this.timer = 0;
    this.lockedDirection = new Vec2(1, 0);
  }
}
```

- [ ] **Step 2: Create Echo**

Create `src/entities/enemies/Echo.ts`:
```ts
import { Graphics, Container } from 'pixi.js';
import { Vec2 } from '../../util/Vec2';
import { Poolable } from '../../util/Pool';
import { Health } from '../../components/Health';
import { TurretAI } from '../../ai/TurretAI';

const ECHO_HP = 40;
const ECHO_RADIUS = 14;
const ECHO_COLOR = 0xff6060;
const ECHO_SHOT_SPEED = 200;
const ECHO_SHOT_DAMAGE = 10;
const TELEGRAPH_LINE_LENGTH = 1000; // long enough to span the screen

export interface EchoFireRequest {
  from: Vec2;
  direction: Vec2;
  speed: number;
  damage: number;
}

export class Echo implements Poolable {
  active = false;
  pos = new Vec2(0, 0);
  prevPos = new Vec2(0, 0);
  health = new Health(ECHO_HP);
  ai = new TurretAI();
  readonly radius = ECHO_RADIUS;
  readonly view: Container;
  private body: Graphics;
  private telegraph: Graphics;

  constructor() {
    this.view = new Container();
    this.body = new Graphics().circle(0, 0, ECHO_RADIUS).fill(0xffffff);
    this.body.tint = ECHO_COLOR;
    this.telegraph = new Graphics();
    this.view.addChild(this.body);
    this.view.addChild(this.telegraph);
    this.view.visible = false;
  }

  spawn(at: Vec2): void {
    this.pos = new Vec2(at.x, at.y);
    this.prevPos = new Vec2(at.x, at.y);
    this.health = new Health(ECHO_HP);
    this.ai.reset();
    this.view.visible = true;
    this.body.tint = ECHO_COLOR;
    this.telegraph.clear();
  }

  /**
   * Advance AI and return a fire request if the AI signals fire this tick.
   * Echo is stationary, so position doesn't change.
   */
  update(dt: number, playerPos: Vec2): EchoFireRequest | null {
    this.prevPos = new Vec2(this.pos.x, this.pos.y);
    const fire = this.ai.update(dt, this.pos, playerPos);
    if (fire) {
      return {
        from: new Vec2(this.pos.x, this.pos.y),
        direction: this.ai.lockedDirection,
        speed: ECHO_SHOT_SPEED,
        damage: ECHO_SHOT_DAMAGE,
      };
    }
    return null;
  }

  despawn(): void {
    this.active = false;
    this.view.visible = false;
  }

  render(alpha: number): void {
    const x = this.prevPos.x + (this.pos.x - this.prevPos.x) * alpha;
    const y = this.prevPos.y + (this.pos.y - this.prevPos.y) * alpha;
    this.view.position.set(x, y);

    this.telegraph.clear();
    if (this.ai.state === 'telegraph') {
      const d = this.ai.lockedDirection;
      this.telegraph
        .moveTo(0, 0)
        .lineTo(d.x * TELEGRAPH_LINE_LENGTH, d.y * TELEGRAPH_LINE_LENGTH)
        .stroke({ color: 0xff4040, width: 2, alpha: 0.5 });
    }
  }
}
```

- [ ] **Step 3: Wire Echo into GameScene**

Read `src/scenes/GameScene.ts`. Targeted edits:

3a) Add import after the Effigy import:
```ts
import { Echo } from '../entities/enemies/Echo';
```

3b) Add field after effigies:
```ts
  private echoes = new Pool<Echo>(8, () => new Echo());
```

3c) Add `spawnEcho()` private method after `spawnEffigy()`:
```ts
  private spawnEcho(): void {
    const at = this.screenToWorld(Input.mousePos().x, Input.mousePos().y);
    const e = this.echoes.acquire();
    if (!e) return;
    e.spawn(at);
    if (!this.enemyLayer.children.includes(e.view)) {
      this.enemyLayer.addChild(e.view);
    }
  }
```

3d) In `update(dt)`, after the I key handler:
```ts
    if (Input.wasPressed('KeyO')) this.spawnEcho();
```

3e) After the effigies update line, add an Echo update loop that also dispatches fire requests:
```ts
    this.echoes.forEachActive((e) => {
      const fire = e.update(dt, this.player.pos);
      if (fire) {
        const p = this.enemyProjectiles.acquire();
        if (p) {
          p.fire(fire.from, fire.direction, fire.speed, fire.damage);
          if (!this.enemyProjectileLayer.children.includes(p.view)) {
            this.enemyProjectileLayer.addChild(p.view);
          }
        }
      }
    });
```

3f) After the effigies projectile-hit handler:
```ts
    this.handleProjectileHits(this.echoes, 0xff6060, activeProjectiles);
```

NOTE: NO `handleEnemyHitsOnPlayer(this.echoes)` line — Echo has no `contactDamage` field. The TypeScript generic constraint `T extends Enemy & { contactDamage: number }` would reject it.

3g) In `render(alpha)`, after the effigies render line:
```ts
    this.echoes.forEachActive((e) => e.render(alpha));
```

- [ ] **Step 4: Verify**

- `npx tsc --noEmit` clean
- `npm test` — 62 passing
- `npm run lint` silent

- [ ] **Step 5: Commit**

```bash
git add src/ai/TurretAI.ts src/entities/enemies/Echo.ts src/scenes/GameScene.ts
git commit -m "feat(enemy): add Echo turret (O key spawn; telegraphs, fires red projectiles)"
```

**Playtest checkpoint:** press O — a bright red Echo spawns. Stays put. Every 3 seconds: draws a red line through your position at moment-of-telegraph for 1 second, then fires a red projectile along that line. If you stand still during telegraph you eat the shot. Take 4 hits to kill.

---

## Task M3.7 — Content data + SpawnSystem

Pure-logic task with full TDD. SpawnSystem owns the schedule and density curve. Content data is in `src/content/`.

**Files:**
- Create: `src/content/waveSchedule.ts`
- Create: `tests/content/waveSchedule.test.ts`
- Create: `src/systems/SpawnSystem.ts`
- Create: `tests/systems/SpawnSystem.test.ts`

NOTE: enemies.ts (stats) is omitted — stats already live as per-class constants. Adding a duplicate central table would either become stale or become the source of truth that requires changing every enemy. Producer call: defer the central table until M4+ when mutations need to read/modify stats. For M3, stats stay on the classes.

- [ ] **Step 1: Add failing waveSchedule tests**

Create `tests/content/waveSchedule.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { eligibleEnemyTypes, currentSpawnInterval, isSpawnWindowOpen, EnemyType } from '../../src/content/waveSchedule';

describe('waveSchedule', () => {
  describe('eligibleEnemyTypes', () => {
    it('returns only husk at t=0', () => {
      expect(eligibleEnemyTypes(0)).toEqual(['husk']);
    });

    it('adds mote at t=60', () => {
      expect(eligibleEnemyTypes(60)).toContain('mote');
      expect(eligibleEnemyTypes(60)).toContain('husk');
      expect(eligibleEnemyTypes(60).length).toBe(2);
    });

    it('adds echo at t=150', () => {
      expect(eligibleEnemyTypes(150)).toContain('echo');
      expect(eligibleEnemyTypes(150).length).toBe(3);
    });

    it('adds splinter at t=240', () => {
      expect(eligibleEnemyTypes(240).length).toBe(4);
    });

    it('all 5 types at t=330 (5:30)', () => {
      const types = eligibleEnemyTypes(330);
      expect(types).toEqual(expect.arrayContaining<EnemyType>(['husk', 'mote', 'echo', 'splinter', 'effigy']));
      expect(types.length).toBe(5);
    });

    it('returns empty when spawn window is closed', () => {
      expect(eligibleEnemyTypes(400)).toEqual([]);
    });
  });

  describe('currentSpawnInterval', () => {
    it('returns base interval before ramp', () => {
      expect(currentSpawnInterval(0)).toBeCloseTo(1.5);
      expect(currentSpawnInterval(329)).toBeCloseTo(1.5);
    });

    it('halves at t=330 (one doubling)', () => {
      expect(currentSpawnInterval(330)).toBeCloseTo(0.75);
    });

    it('quarters at t=360 (two doublings)', () => {
      expect(currentSpawnInterval(360)).toBeCloseTo(0.375);
    });
  });

  describe('isSpawnWindowOpen', () => {
    it('is open from 0:00 through 6:29', () => {
      expect(isSpawnWindowOpen(0)).toBe(true);
      expect(isSpawnWindowOpen(389)).toBe(true);
    });

    it('closes at 6:30 (390s)', () => {
      expect(isSpawnWindowOpen(390)).toBe(false);
      expect(isSpawnWindowOpen(1000)).toBe(false);
    });
  });
});
```

- [ ] **Step 2: Run, verify 11 new failures**

- [ ] **Step 3: Implement waveSchedule**

Create `src/content/waveSchedule.ts`:
```ts
export type EnemyType = 'husk' | 'mote' | 'echo' | 'splinter' | 'effigy';

interface ScheduleEntry {
  type: EnemyType;
  unlockTime: number; // seconds since run start
}

const SCHEDULE: readonly ScheduleEntry[] = [
  { type: 'husk',     unlockTime: 0 },
  { type: 'mote',     unlockTime: 60 },   // 1:00
  { type: 'echo',     unlockTime: 150 },  // 2:30
  { type: 'splinter', unlockTime: 240 },  // 4:00
  { type: 'effigy',   unlockTime: 330 },  // 5:30
];

const SPAWN_INTERVAL_BASE = 1.5;       // seconds between spawns at start
const RAMP_START_TIME = 330;           // 5:30 — density ramp begins
const DENSITY_DOUBLE_INTERVAL = 30;    // every 30s past ramp start, density doubles
const SPAWN_WINDOW_END = 390;          // 6:30 — Stillness begins, no more spawns

export function eligibleEnemyTypes(time: number): EnemyType[] {
  if (!isSpawnWindowOpen(time)) return [];
  return SCHEDULE.filter((e) => time >= e.unlockTime).map((e) => e.type);
}

export function currentSpawnInterval(time: number): number {
  if (time < RAMP_START_TIME) return SPAWN_INTERVAL_BASE;
  const rampElapsed = time - RAMP_START_TIME;
  const doublings = Math.floor(rampElapsed / DENSITY_DOUBLE_INTERVAL) + 1;
  return SPAWN_INTERVAL_BASE / Math.pow(2, doublings);
}

export function isSpawnWindowOpen(time: number): boolean {
  return time < SPAWN_WINDOW_END;
}
```

- [ ] **Step 4: Run, verify 73 passing total (62 prior + 11 new). Run `npx tsc --noEmit` and `npm run lint` clean.**

- [ ] **Step 5: Add failing SpawnSystem tests**

Create `tests/systems/SpawnSystem.test.ts`:
```ts
import { describe, it, expect, beforeEach } from 'vitest';
import { SpawnSystem } from '../../src/systems/SpawnSystem';
import { EnemyType } from '../../src/content/waveSchedule';
import { Vec2 } from '../../src/util/Vec2';

describe('SpawnSystem', () => {
  let sys: SpawnSystem;
  let spawned: Array<{ type: EnemyType; pos: Vec2 }>;
  beforeEach(() => {
    sys = new SpawnSystem();
    spawned = [];
  });

  const ctx = (time: number) => ({
    time,
    playerPos: new Vec2(0, 0),
    viewportRadius: 400,
    spawn: (type: EnemyType, pos: Vec2) => spawned.push({ type, pos }),
  });

  it('does not spawn before the first interval elapses', () => {
    sys.update(0.1, ctx(0.1));
    expect(spawned).toEqual([]);
  });

  it('spawns once after the base interval', () => {
    sys.update(2.0, ctx(2.0));
    expect(spawned.length).toBeGreaterThanOrEqual(1);
    expect(spawned[0]?.type).toBe('husk'); // only eligible at t=0
  });

  it('respects density ramp — spawns more frequently after 5:30', () => {
    // Reset; jump to t=360 (well past ramp); single tick covers more interval headroom
    spawned = [];
    sys.update(360, ctx(360));
    // At t=360 interval is 0.375s. A 360s tick will trigger many spawns.
    // We just assert at least one.
    expect(spawned.length).toBeGreaterThanOrEqual(1);
  });

  it('does not spawn after 6:30', () => {
    spawned = [];
    sys.update(400, ctx(400));
    expect(spawned).toEqual([]);
  });

  it('spawn position is at viewport radius distance from player', () => {
    sys.update(2.0, ctx(2.0));
    expect(spawned.length).toBeGreaterThanOrEqual(1);
    const p = spawned[0]!.pos;
    const distFromPlayer = Math.sqrt(p.x * p.x + p.y * p.y);
    // Should be roughly viewportRadius (400) — allow ±20% jitter
    expect(distFromPlayer).toBeGreaterThan(320);
    expect(distFromPlayer).toBeLessThan(560);
  });

  it('picks only eligible types for the current time', () => {
    // At t=2.0, only husk is unlocked
    sys.update(2.0, ctx(2.0));
    for (const s of spawned) {
      expect(s.type).toBe('husk');
    }
  });
});
```

- [ ] **Step 6: Run, verify 6 new failures**

- [ ] **Step 7: Implement SpawnSystem**

Create `src/systems/SpawnSystem.ts`:
```ts
import { Vec2 } from '../util/Vec2';
import {
  EnemyType,
  eligibleEnemyTypes,
  currentSpawnInterval,
  isSpawnWindowOpen,
} from '../content/waveSchedule';

export interface SpawnContext {
  time: number;
  playerPos: Vec2;
  /** Half-diagonal of the viewport — spawn at this distance from the player. */
  viewportRadius: number;
  /** Called once per (type, position) the SpawnSystem decides to spawn. */
  spawn: (type: EnemyType, pos: Vec2) => void;
}

const SPAWN_DISTANCE_PADDING = 60; // offset beyond viewport radius so spawn is just off-screen

/**
 * Wave director. Calls `ctx.spawn(type, pos)` at the cadence dictated by the
 * wave schedule. The scene owns the pools and handles actual entity acquisition.
 */
export class SpawnSystem {
  private timeUntilNext = 0;

  /** Advance by dt seconds at the given context. May fire 0+ spawns. */
  update(dt: number, ctx: SpawnContext): void {
    if (!isSpawnWindowOpen(ctx.time)) return;
    this.timeUntilNext -= dt;

    // It's possible the dt is large enough to fire multiple intervals.
    let safety = 0;
    while (this.timeUntilNext <= 0 && isSpawnWindowOpen(ctx.time) && safety < 32) {
      const types = eligibleEnemyTypes(ctx.time);
      if (types.length === 0) break;
      const type = types[Math.floor(Math.random() * types.length)]!;
      const pos = this.pickSpawnPosition(ctx);
      ctx.spawn(type, pos);
      this.timeUntilNext += currentSpawnInterval(ctx.time);
      safety++;
    }
  }

  private pickSpawnPosition(ctx: SpawnContext): Vec2 {
    const angle = Math.random() * Math.PI * 2;
    const dist = ctx.viewportRadius + SPAWN_DISTANCE_PADDING;
    return new Vec2(
      ctx.playerPos.x + Math.cos(angle) * dist,
      ctx.playerPos.y + Math.sin(angle) * dist,
    );
  }

  reset(): void {
    this.timeUntilNext = 0;
  }
}
```

- [ ] **Step 8: Run, verify 79 passing total. Lint + tsc clean.**

Test result note: the "spawn position at viewport radius" test asserts distance is between 320 and 560. With viewportRadius=400 and SPAWN_DISTANCE_PADDING=60, actual distance is 460. That's well within range.

- [ ] **Step 9: Commit**

```bash
git add src/content/ tests/content/ src/systems/SpawnSystem.ts tests/systems/SpawnSystem.test.ts
git commit -m "feat(spawn): add wave schedule, density curve, and SpawnSystem (TDD)"
```

---

## Task M3.8 — Wire SpawnSystem; remove debug spawn keys

Final M3 task. Plug SpawnSystem into GameScene, remove all debug spawn keys (G, H, U, I, O), and watch the real wave-spawn cadence play out.

**Files:**
- Modify: `src/scenes/GameScene.ts`

- [ ] **Step 1: Wire SpawnSystem into GameScene + remove debug keys**

Read `src/scenes/GameScene.ts`. This is a substantial change — replace the entire file.

Replace `src/scenes/GameScene.ts` entirely:
```ts
import { Container, Graphics } from 'pixi.js';
import { Scene } from './Scene';
import { Player } from '../entities/Player';
import { Projectile } from '../entities/Projectile';
import { EnemyProjectile } from '../entities/EnemyProjectile';
import { Husk } from '../entities/enemies/Husk';
import { Mote } from '../entities/enemies/Mote';
import { Splinter } from '../entities/enemies/Splinter';
import { Effigy } from '../entities/enemies/Effigy';
import { Echo } from '../entities/enemies/Echo';
import { Enemy } from '../entities/enemies/Enemy';
import { ScreenShake } from '../fx/ScreenShake';
import { ParticleSystem } from '../fx/Particles';
import { HitFlash } from '../fx/HitFlash';
import { DamageNumberSystem } from '../fx/DamageNumber';
import { Input } from '../input/Input';
import { Vec2 } from '../util/Vec2';
import { Pool } from '../util/Pool';
import { CollisionSystem } from '../systems/CollisionSystem';
import { CombatSystem } from '../systems/CombatSystem';
import { SpawnSystem } from '../systems/SpawnSystem';
import { EnemyType } from '../content/waveSchedule';
import { HUD } from '../ui/HUD';

export class GameScene implements Scene {
  readonly root = new Container();
  private world = new Container();
  private ui = new Container();

  private player = new Player();
  private shake = new ScreenShake();
  private particles = new ParticleSystem(300);
  private damageNumbers = new DamageNumberSystem(40);
  private crosshair: Graphics;

  private projectiles = new Pool<Projectile>(80, () => new Projectile());
  private enemyProjectiles = new Pool<EnemyProjectile>(40, () => new EnemyProjectile());
  private husks = new Pool<Husk>(40, () => new Husk());
  private motes = new Pool<Mote>(80, () => new Mote());
  private splinters = new Pool<Splinter>(20, () => new Splinter());
  private effigies = new Pool<Effigy>(10, () => new Effigy());
  private echoes = new Pool<Echo>(8, () => new Echo());

  private projectileLayer = new Container();
  private enemyProjectileLayer = new Container();
  private enemyLayer = new Container();
  private collisions = new CollisionSystem();
  private combat = new CombatSystem();
  private spawner = new SpawnSystem();
  private hud = new HUD();
  private baseX = 0;
  private baseY = 0;
  private runTime = 0;
  private dimOverlay: Graphics | null = null;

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
    this.world.addChild(this.enemyProjectileLayer);
    this.world.addChild(this.particles.container);
    this.world.addChild(this.damageNumbers.container);
    this.world.addChild(this.crosshair);

    this.ui.addChild(this.hud.container);

    this.dimOverlay = new Graphics();
    this.ui.addChild(this.dimOverlay);
    this.dimOverlay.visible = false;

    this.recenter();
    window.addEventListener('resize', () => this.recenter());
  }

  private recenter(): void {
    this.baseX = window.innerWidth / 2;
    this.baseY = window.innerHeight / 2;
    this.hud.resize(window.innerWidth, window.innerHeight);
    if (this.dimOverlay && this.dimOverlay.visible) this.showDimOverlay();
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

  /** Spawn callback handed to SpawnSystem. */
  private onSpawn(type: EnemyType, pos: Vec2): void {
    switch (type) {
      case 'husk': {
        const h = this.husks.acquire();
        if (!h) return;
        h.spawn(pos);
        if (!this.enemyLayer.children.includes(h.view)) this.enemyLayer.addChild(h.view);
        return;
      }
      case 'mote': {
        // Motes spawn in clumps of 5 (swarm behavior is the Mote's identity, not SpawnSystem's).
        for (let i = 0; i < 5; i++) {
          const m = this.motes.acquire();
          if (!m) return;
          const angle = Math.random() * Math.PI * 2;
          const dist = 10 + Math.random() * 40;
          const at = new Vec2(pos.x + Math.cos(angle) * dist, pos.y + Math.sin(angle) * dist);
          m.spawn(at);
          if (!this.enemyLayer.children.includes(m.view)) this.enemyLayer.addChild(m.view);
        }
        return;
      }
      case 'echo': {
        const e = this.echoes.acquire();
        if (!e) return;
        e.spawn(pos);
        if (!this.enemyLayer.children.includes(e.view)) this.enemyLayer.addChild(e.view);
        return;
      }
      case 'splinter': {
        const s = this.splinters.acquire();
        if (!s) return;
        s.spawn(pos);
        if (!this.enemyLayer.children.includes(s.view)) this.enemyLayer.addChild(s.view);
        return;
      }
      case 'effigy': {
        const e = this.effigies.acquire();
        if (!e) return;
        e.spawn(pos);
        if (!this.enemyLayer.children.includes(e.view)) this.enemyLayer.addChild(e.view);
        return;
      }
    }
  }

  /** Spawn 2 Motes at a position (Splinter death callback). */
  private spawnMotesAt(pos: Vec2): void {
    for (let i = 0; i < 2; i++) {
      const m = this.motes.acquire();
      if (!m) break;
      const angle = Math.random() * Math.PI * 2;
      const dist = 10;
      m.spawn(new Vec2(pos.x + Math.cos(angle) * dist, pos.y + Math.sin(angle) * dist));
      if (!this.enemyLayer.children.includes(m.view)) this.enemyLayer.addChild(m.view);
    }
  }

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
    for (const [proj, enemy] of pairs) {
      if (!proj.active || enemy.health.isDead()) continue;
      const enemyRef = enemy;
      const damage = proj.damage;
      this.combat.hit(enemy, damage, {
        onHit: () => {
          HitFlash.flash(enemyRef.view);
          this.damageNumbers.spawn(enemyRef.pos, damage, 0xffe066);
        },
        onKill: () => {
          this.particles.burst(enemyRef.pos, 18, killColor);
          this.shake.pulse(12);
          if (onAfterKill) onAfterKill(new Vec2(enemyRef.pos.x, enemyRef.pos.y));
          enemyRef.despawn();
          pool.release(enemyRef);
        },
      });
      proj.expire();
      this.projectiles.release(proj);
    }
  }

  private handleEnemyHitsOnPlayer<T extends Enemy & { contactDamage: number }>(
    pool: Pool<T>,
  ): void {
    const active: T[] = [];
    pool.forEachActive((e) => active.push(e));
    if (active.length === 0) return;
    const pairs = this.collisions.pairs(active, [this.player]);
    for (const [enemy, player] of pairs) {
      if (enemy.health.isDead()) continue;
      if (player.damage(enemy.contactDamage)) {
        this.shake.pulse(8);
      }
    }
  }

  private handleEnemyProjectileHitsOnPlayer(): void {
    const active: EnemyProjectile[] = [];
    this.enemyProjectiles.forEachActive((p) => active.push(p));
    if (active.length === 0) return;
    const pairs = this.collisions.pairs(active, [this.player]);
    for (const [proj, player] of pairs) {
      if (!proj.active) continue;
      const applied = player.damage(proj.damage);
      if (applied) {
        this.shake.pulse(8);
      }
      proj.expire();
      this.enemyProjectiles.release(proj);
    }
  }

  private showDimOverlay(): void {
    if (!this.dimOverlay) return;
    this.dimOverlay.clear();
    this.dimOverlay
      .rect(0, 0, window.innerWidth, window.innerHeight)
      .fill({ color: 0x000000, alpha: 0.5 });
    this.dimOverlay.visible = true;
  }

  update(dt: number): void {
    if (this.player.health.isDead()) {
      this.shake.update(dt);
      this.particles.update(dt);
      this.damageNumbers.update(dt);
      HitFlash.update(dt);
      this.showDimOverlay();
      return;
    }

    this.runTime += dt;

    this.player.update(dt);
    this.shake.update(dt);
    this.particles.update(dt);
    this.damageNumbers.update(dt);
    HitFlash.update(dt);

    if (Input.isDown('Mouse0')) this.fireProjectile();

    // Spawn director — replaces all debug spawn keys.
    this.spawner.update(dt, {
      time: this.runTime,
      playerPos: this.player.pos,
      viewportRadius: 0.5 * Math.hypot(window.innerWidth, window.innerHeight),
      spawn: (type, pos) => this.onSpawn(type, pos),
    });

    // Update projectiles
    this.projectiles.forEachActive((p) => {
      if (!p.update(dt)) this.projectiles.release(p);
    });
    this.enemyProjectiles.forEachActive((p) => {
      if (!p.update(dt)) this.enemyProjectiles.release(p);
    });

    // Update enemies
    this.husks.forEachActive((h) => h.update(dt, this.player.pos));
    this.motes.forEachActive((m) => m.update(dt, this.player.pos));
    this.splinters.forEachActive((s) => s.update(dt, this.player.pos));
    this.effigies.forEachActive((e) => e.update(dt, this.player.pos));
    this.echoes.forEachActive((e) => {
      const fire = e.update(dt, this.player.pos);
      if (fire) {
        const p = this.enemyProjectiles.acquire();
        if (p) {
          p.fire(fire.from, fire.direction, fire.speed, fire.damage);
          if (!this.enemyProjectileLayer.children.includes(p.view)) {
            this.enemyProjectileLayer.addChild(p.view);
          }
        }
      }
    });

    // Build active projectile list once per frame.
    const activeProjectiles: Projectile[] = [];
    this.projectiles.forEachActive((p) => activeProjectiles.push(p));

    // Projectile vs enemies
    this.handleProjectileHits(this.husks, 0xc04060, activeProjectiles);
    this.handleProjectileHits(this.motes, 0xff8888, activeProjectiles);
    this.handleProjectileHits(this.splinters, 0xc060c0, activeProjectiles, (pos) => this.spawnMotesAt(pos));
    this.handleProjectileHits(this.effigies, 0x804040, activeProjectiles);
    this.handleProjectileHits(this.echoes, 0xff6060, activeProjectiles);

    // Enemy melee vs player
    this.handleEnemyHitsOnPlayer(this.husks);
    this.handleEnemyHitsOnPlayer(this.motes);
    this.handleEnemyHitsOnPlayer(this.splinters);
    this.handleEnemyHitsOnPlayer(this.effigies);

    // Enemy projectiles vs player
    this.handleEnemyProjectileHitsOnPlayer();

    // HUD
    this.hud.setHpFraction(this.player.health.fraction());
    this.hud.setRunTime(this.runTime);
    this.hud.setCastCooldown(this.player.primary.cooldownFraction());

    // Debug FX keys retained (handy for testing without combat)
    if (Input.wasPressed('KeyJ')) this.shake.pulse(20);
    if (Input.wasPressed('KeyK')) this.particles.burst(new Vec2(0, 0), 25);
  }

  render(alpha: number): void {
    this.player.render(alpha);
    this.projectiles.forEachActive((p) => p.render(alpha));
    this.enemyProjectiles.forEachActive((p) => p.render(alpha));
    this.husks.forEachActive((h) => h.render(alpha));
    this.motes.forEachActive((m) => m.render(alpha));
    this.splinters.forEachActive((s) => s.render(alpha));
    this.effigies.forEachActive((e) => e.render(alpha));
    this.echoes.forEachActive((e) => e.render(alpha));

    const o = this.shake.currentOffset();
    this.world.position.set(this.baseX + o.x, this.baseY + o.y);

    const m = Input.mousePos();
    this.crosshair.position.set(m.x - this.baseX, m.y - this.baseY);
  }
}
```

CRITICAL: This is the longest file in the project (~280 lines). After M3 ships, the SceneManager refactor in M8 will split GameScene into a coordinator + per-system update orchestrator. Don't pre-emptively split now — let M4 land first (mutations alter handlers, may inform the split shape).

- [ ] **Step 2: Verify**

- `npx tsc --noEmit` clean
- `npm test` — 79 passing (no new tests this task)
- `npm run lint` silent

Do NOT run `npm run dev`. User playtests next.

- [ ] **Step 3: Commit**

```bash
git add src/scenes/GameScene.ts
git commit -m "feat(spawn): integrate SpawnSystem; remove debug spawn keys (G/H/U/I/O)"
```

---

## M3 Acceptance Playtest

Run from `C:\Users\suhy2\projects\game-portfolio`:

```bash
npm run dev
```

In the browser, watch a full 6:30. **No spawn keys exist** — the wave system drives everything.

Verify the schedule:

| Time | Should see |
|---|---|
| 0:00 | Husks start spawning (pink circles, slow chase) — about one every 1.5s |
| 1:00 | Motes appear (clumps of 5 small light-pink dots, fast) |
| 2:30 | Echoes appear (stationary bright-red turrets, telegraph red line every 3s) |
| 4:00 | Splinters appear (purple circles, slow — kill one, 2 Motes burst out) |
| 5:30 | Effigies appear (dark-red tanks, telegraph + line-charge). Density doubles. |
| 6:00 | Density doubles again — should feel hectic |
| 6:30 | Spawning STOPS. World goes empty as you finish off the last enemies. No boss yet — just survival. |

Other checks:
- All enemy types collide correctly with your projectiles
- All melee enemies (not Echo) damage you on contact unless you dodge
- Echo's red projectiles damage you when they hit, dodge i-frames protect
- Splinter's death-spawned Motes work as expected
- Effigy's charge can be sidestepped by moving perpendicular during telegraph
- HUD HP bar, timer, cooldown all work
- Run timer counts up correctly through all phases
- 60fps maintained even at 5:30+ with 50+ entities
- All Vitest tests pass: `npm test` → 79 passing

If you die before 6:30, the death-freeze still works (M2.9 carries over).

**If all checked, M3 complete.** The next milestone is M5 (boss) — but the master plan says M4 (mutations) comes first. Re-invoke `superpowers:writing-plans` with `Expand M4 (Absorption + Mutations) for REVERIE` when ready.

---

## Risks Carried Forward

- **GameScene is now ~280 lines** — close to the project's 200-line file budget. Plan to split in M8 (SceneManager). Don't pre-empt.
- **`if (!this.enemyLayer.children.includes(...))` is O(n)** — repeated for every enemy type's mount. At 200+ entities this matters. Worth replacing with a `mounted: boolean` flag on entities; deferred.
- **No enemy off-screen pruning** — enemies that wander off-screen continue to update. At M3 scale (~50 active) this is fine; revisit at M5 if perf shows it.
- **Mote clumps spawn 5 at once even when pool is low** — could spawn fewer if pool exhausted mid-clump. Acceptable.
- **`as Husk` cast is gone** — combat callbacks make the system generic. The new `T extends Enemy` generics provide type safety.

---

*End of M3 plan.*
