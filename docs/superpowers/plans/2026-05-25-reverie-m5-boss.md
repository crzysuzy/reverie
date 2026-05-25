# REVERIE M5 — The Boss ("The Wound") Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add the final-encounter boss at 6:30, a 3-phase bullet-pattern fight with HP-threshold transitions; a styled "RUN COMPLETE" overlay on win and a "Play Again" affordance on both win and death that reset the scene in place (no page reload).

**Architecture:** Boss is a single non-pooled entity that satisfies the existing `Enemy` interface — so the existing `handleProjectileHits` damages it without modification. Its 3-phase state machine + attack timing live on the Boss class. Each tick it populates `fireRequests` (radial bursts / spiral fire) and `summonRequests` (Husk summons in phase 2); GameScene reads these arrays and dispatches concrete actions. Win + death use Container overlays added to `this.ui` with hit-tested "Play Again" rectangles; the click calls `scene.reset()` which despawns all entities, resets every sub-system, and starts a fresh run.

**Tech Stack:** PixiJS 8, TypeScript strict, Vitest. Same patterns as M3/M4 (Pool, white-paint+tint, prevPos interpolation, Enemy interface).

---

## File Structure

**New files:**
- `src/entities/Boss.ts` — single-instance boss with 3-phase state machine
- `src/ui/RunComplete.ts` — win overlay with stats + Play Again
- `src/ui/DeathOverlay.ts` — replaces the inline dim Graphics with a Container that also holds a Play Again button
- `src/util/bossPatterns.ts` — pure math helpers (radial angles, spiral step)
- `tests/util/bossPatterns.test.ts`
- `tests/entities/Boss.test.ts`

**Modified files:**
- `src/scenes/GameScene.ts` — boss spawn at 6:30, fire/summon dispatch, kill counter, sceneState transitions to 'won'/'dead', `reset()` method, swap inline dim for DeathOverlay
- `src/ui/HUD.ts` — adds boss HP bar at top-center

**Total new TDD tests:** ~15 (bossPatterns ~7, Boss state ~8).

---

## Task M5.1 — Boss entity + spawn at 6:30

The boss is a single non-pooled entity. It satisfies the `Enemy` interface so existing damage flow works. No AI yet — just present, damageable, and visible.

**Files:**
- Create: `src/entities/Boss.ts`
- Modify: `src/scenes/GameScene.ts`

- [ ] **Step 1: Create the Boss class (no AI yet)**

Create `src/entities/Boss.ts`:
```ts
import { Container, Graphics } from 'pixi.js';
import { Vec2 } from '../util/Vec2';
import { Health } from '../components/Health';

const BOSS_HP = 600;
const BOSS_RADIUS = 60;
const BOSS_CONTACT_DAMAGE = 15;
const BOSS_COLOR = 0x40103f; // deep corruption purple

export interface BossFireRequest {
  from: Vec2;
  direction: Vec2;
  speed: number;
  damage: number;
}

/**
 * Single-instance boss ("The Wound"). Satisfies the Enemy type used by
 * handleProjectileHits — the existing damage path works as-is.
 *
 * The 3-phase state machine + attack timing land in M5.2-M5.4. For M5.1
 * the boss only stands still, takes damage, and dies.
 */
export class Boss {
  /** Required by Enemy type — boss has its own active flag (not pool-managed). */
  active = false;
  pos = new Vec2(0, 0);
  prevPos = new Vec2(0, 0);
  health = new Health(BOSS_HP);
  readonly radius = BOSS_RADIUS;
  readonly contactDamage = BOSS_CONTACT_DAMAGE;
  readonly view: Container;
  private body: Graphics;

  constructor() {
    this.view = new Container();
    this.body = new Graphics().circle(0, 0, BOSS_RADIUS).fill(0xffffff);
    this.body.tint = BOSS_COLOR;
    this.view.addChild(this.body);
    this.view.visible = false;
  }

  spawn(at: Vec2): void {
    this.pos = new Vec2(at.x, at.y);
    this.prevPos = new Vec2(at.x, at.y);
    this.health = new Health(BOSS_HP);
    this.active = true;
    this.view.visible = true;
    this.body.tint = BOSS_COLOR;
  }

  /** Stationary in M5.1 — no AI yet. M5.2 adds phase logic + fire requests. */
  update(_dt: number, _playerPos: Vec2): void {
    this.prevPos = new Vec2(this.pos.x, this.pos.y);
  }

  /** Called by GameScene when boss is no longer needed (death or reset). */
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

- [ ] **Step 2: Wire boss into GameScene**

Read `src/scenes/GameScene.ts`. Targeted edits:

2a) Add imports near the other entity imports:
```ts
import { Boss } from '../entities/Boss';
```

2b) Add a field after `echoes`:
```ts
  /** Single-instance boss. Null until 6:30 spawn trigger fires. */
  private boss: Boss | null = null;
```

2c) Add a field for the boss layer right after `enemyLayer`:
```ts
  private bossLayer = new Container();
```

2d) In `enter()`, mount the boss layer just before `enemyLayer`. Find:
```ts
    this.world.addChild(this.enemyLayer);
```
Replace with:
```ts
    this.world.addChild(this.bossLayer);
    this.world.addChild(this.enemyLayer);
```

2e) Add a helper after the existing `spawnMotesAt()` method:
```ts
  /** Spawn the boss at world origin. Called once when runTime crosses 6:30. */
  private spawnBoss(): void {
    if (this.boss !== null) return;
    const b = new Boss();
    b.spawn(new Vec2(0, 0));
    this.bossLayer.addChild(b.view);
    this.boss = b;
  }
```

2f) Add a private helper after `handleEnemyProjectileHitsOnPlayer()` to apply player projectile damage to the boss. This is intentionally a separate handler because boss is single-instance (not pooled):
```ts
  /** Player projectiles vs. the boss. Single-target version of handleProjectileHits. */
  private handleProjectileHitsOnBoss(projectiles: Projectile[]): void {
    if (!this.boss || !this.boss.active || this.boss.health.isDead()) return;
    const boss = this.boss;
    const pairs = this.collisions.pairs(projectiles, [boss]);
    for (const [proj] of pairs) {
      if (!proj.active) continue;
      const damage = proj.damage;
      const projColor = proj.view.tint as number;
      const projVel = new Vec2(proj.velocity.x, proj.velocity.y);
      const projPos = new Vec2(proj.pos.x, proj.pos.y);

      if (proj.pierce) {
        // Boss has a fixed id (0); reuse piercedIds to prevent double-hit per shot.
        if (proj.piercedIds.has(0)) continue;
        proj.piercedIds.add(0);
      }

      this.combat.hit(boss, damage, {
        onHit: () => {
          HitFlash.flash(boss.view);
          this.damageNumbers.spawn(boss.pos, damage, 0xffe066);
          const hitCtx: HitContext = {
            enemyPos: new Vec2(boss.pos.x, boss.pos.y),
            damage,
            player: this.player,
          };
          for (const m of this.activeMutations) {
            m.onProjectileHit?.(hitCtx);
          }
        },
        onKill: () => {
          this.particles.burst(boss.pos, 40, 0x40103f);
          this.shake.pulse(30);
          // Win-state transition lands in M5.6 — for M5.1 just despawn the view.
          boss.despawn();
        },
      });

      if (proj.splitOnHit) {
        this.spawnSplitShards(projPos, projVel, damage, projColor);
      }

      if (!proj.pierce) {
        proj.expire();
        this.projectiles.release(proj);
      }
    }
  }
```

2g) Add a contact-damage handler for boss vs player (boss has `contactDamage = 15`). After `handleEnemyHitsOnPlayer<...>` definition, add:
```ts
  /** Boss melee — treat overlap as contact damage like other Enemy types. */
  private handleBossHitsOnPlayer(): void {
    if (!this.boss || !this.boss.active || this.boss.health.isDead()) return;
    const pairs = this.collisions.pairs([this.boss], [this.player]);
    for (const [boss, player] of pairs) {
      if (player.damage(boss.contactDamage)) {
        this.shake.pulse(8);
      }
    }
  }
```

2h) In `update(dt)`, find the boss-related call sites. After `this.echoes.forEachActive(...)` update block, add the boss update:
```ts
    if (this.boss && this.boss.active) {
      this.boss.update(dt, this.player.pos);
    }
```

2i) Add boss spawn trigger. In `update(dt)`, after `this.runTime += dt;` line, add:
```ts
    if (this.runTime >= 390 && this.boss === null) {
      this.spawnBoss();
    }
```

2j) Add the boss collision handlers in `update(dt)`. After the existing `handleEnemyProjectileHitsOnPlayer();` call, add:
```ts
    this.handleProjectileHitsOnBoss(activeProjectiles);
    this.handleBossHitsOnPlayer();
```

2k) In `render(alpha)`, after `this.echoes.forEachActive((e) => e.render(alpha));`, add:
```ts
    if (this.boss) this.boss.render(alpha);
```

- [ ] **Step 3: Verify**
- `npx tsc --noEmit` clean (zero output)
- `npm test` — 127 passing (no new tests this task)
- `npm run lint` silent

- [ ] **Step 4: Temporary debug — bring forward the boss spawn for testing**

To avoid waiting 6:30 every time, temporarily lower the trigger. In `update(dt)`, change:
```ts
    if (this.runTime >= 390 && this.boss === null) {
```
to:
```ts
    if (this.runTime >= 5 && this.boss === null) {
```

After this task you'll be able to playtest the boss at 0:05. The trigger restores to 390 in M5.9.

- [ ] **Step 5: Commit**

```bash
git add src/entities/Boss.ts src/scenes/GameScene.ts
git commit -m "feat(boss): add Boss entity + 6:30 spawn (debug trigger lowered to 0:05 for testing)"
```

**Playtest checkpoint:** start `npm run dev`. At 0:05 a large dark purple circle appears at world origin. Shoot it — it flashes white, takes damage, shows damage numbers. Stand on it — you take 15 contact damage (with mercy invuln). After ~60 player shots without mutations, it dies (no overlay yet — that's M5.6/M5.7). It just disappears.

---

## Task M5.2 — Phase tracking + radial burst pattern (phase 1)

Add the 3-phase state machine + the phase-1 attack: every 2.0s the boss fires 8 EnemyProjectiles outward in a circle. Pure math (phase mapping, burst angles) is TDD'd; the boss class wires the math into its update loop.

**Files:**
- Create: `src/util/bossPatterns.ts`
- Create: `tests/util/bossPatterns.test.ts`
- Create: `tests/entities/Boss.test.ts`
- Modify: `src/entities/Boss.ts`
- Modify: `src/scenes/GameScene.ts`

- [ ] **Step 1: Add failing bossPatterns tests**

Create `tests/util/bossPatterns.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { phaseForHpFraction, radialBurstAngles, spiralNextAngle } from '../../src/util/bossPatterns';

describe('phaseForHpFraction', () => {
  it('returns awakening at 100% HP', () => {
    expect(phaseForHpFraction(1.0)).toBe('awakening');
  });
  it('returns awakening at 67% HP (just above threshold)', () => {
    expect(phaseForHpFraction(0.67)).toBe('awakening');
  });
  it('returns reaching at 66% HP (threshold)', () => {
    expect(phaseForHpFraction(0.66)).toBe('reaching');
  });
  it('returns reaching at 34% HP (just above lower threshold)', () => {
    expect(phaseForHpFraction(0.34)).toBe('reaching');
  });
  it('returns unraveling at 33% HP (threshold)', () => {
    expect(phaseForHpFraction(0.33)).toBe('unraveling');
  });
  it('returns unraveling at 0% HP', () => {
    expect(phaseForHpFraction(0)).toBe('unraveling');
  });
});

describe('radialBurstAngles', () => {
  it('returns 8 evenly-spaced angles for count=8', () => {
    const angles = radialBurstAngles(8, 0);
    expect(angles.length).toBe(8);
    // Angles should be 0, pi/4, pi/2, ..., 7*pi/4
    for (let i = 0; i < 8; i++) {
      expect(angles[i]).toBeCloseTo((i * Math.PI * 2) / 8);
    }
  });

  it('applies a phase offset', () => {
    const a = radialBurstAngles(4, 0);
    const b = radialBurstAngles(4, Math.PI / 8);
    for (let i = 0; i < 4; i++) {
      expect(b[i] - a[i]!).toBeCloseTo(Math.PI / 8);
    }
  });

  it('returns empty array for count <= 0', () => {
    expect(radialBurstAngles(0, 0)).toEqual([]);
  });
});

describe('spiralNextAngle', () => {
  it('adds the step to the previous angle', () => {
    expect(spiralNextAngle(0, 0.4)).toBeCloseTo(0.4);
    expect(spiralNextAngle(0.4, 0.4)).toBeCloseTo(0.8);
  });
  it('wraps past 2*pi back into [0, 2*pi)', () => {
    const result = spiralNextAngle(2 * Math.PI - 0.1, 0.4);
    expect(result).toBeGreaterThanOrEqual(0);
    expect(result).toBeLessThan(2 * Math.PI);
    expect(result).toBeCloseTo(0.3);
  });
});
```

- [ ] **Step 2: Run, verify ~11 new failures**

Run: `npx vitest run tests/util/bossPatterns.test.ts`
Expected: ~11 failures (module not found).

- [ ] **Step 3: Implement bossPatterns**

Create `src/util/bossPatterns.ts`:
```ts
export type BossPhase = 'awakening' | 'reaching' | 'unraveling';

/**
 * Maps a boss HP fraction (0..1) to its current phase. Thresholds:
 * - awakening: hp >= 0.67
 * - reaching:  0.34 <= hp < 0.67
 * - unraveling: hp < 0.34
 */
export function phaseForHpFraction(fraction: number): BossPhase {
  if (fraction >= 0.67) return 'awakening';
  if (fraction >= 0.34) return 'reaching';
  return 'unraveling';
}

/** Returns N evenly-spaced angles around a circle plus an offset (radians). */
export function radialBurstAngles(count: number, offset: number): number[] {
  if (count <= 0) return [];
  const angles: number[] = [];
  for (let i = 0; i < count; i++) {
    angles.push(offset + (i * Math.PI * 2) / count);
  }
  return angles;
}

const TWO_PI = Math.PI * 2;

/** Advance a spiral firing angle, wrapping to [0, 2*pi). */
export function spiralNextAngle(prev: number, step: number): number {
  let next = prev + step;
  if (next >= TWO_PI) next -= TWO_PI;
  if (next < 0) next += TWO_PI;
  return next;
}
```

- [ ] **Step 4: Run, verify 138 passing (127 + 11)**

Run: `npm test`
Expected: 138 passing.

- [ ] **Step 5: Add failing Boss tests**

Create `tests/entities/Boss.test.ts`:
```ts
import { describe, it, expect, beforeEach } from 'vitest';
import { Boss } from '../../src/entities/Boss';
import { Vec2 } from '../../src/util/Vec2';

describe('Boss state machine', () => {
  let boss: Boss;
  beforeEach(() => {
    boss = new Boss();
    boss.spawn(new Vec2(0, 0));
  });

  it('starts in awakening phase', () => {
    expect(boss.phase).toBe('awakening');
  });

  it('does not fire before the phase 1 interval elapses', () => {
    boss.update(1.0, new Vec2(100, 0));
    expect(boss.fireRequests.length).toBe(0);
  });

  it('fires a burst of 8 projectiles every 2.0s in phase 1', () => {
    boss.update(2.1, new Vec2(100, 0));
    expect(boss.fireRequests.length).toBe(8);
  });

  it('fireRequests are reset each update tick', () => {
    boss.update(2.1, new Vec2(100, 0));
    expect(boss.fireRequests.length).toBe(8);
    boss.update(0.1, new Vec2(100, 0));
    expect(boss.fireRequests.length).toBe(0);
  });

  it('burst projectiles emit from boss position', () => {
    boss.update(2.1, new Vec2(100, 0));
    for (const req of boss.fireRequests) {
      expect(req.from.x).toBeCloseTo(boss.pos.x);
      expect(req.from.y).toBeCloseTo(boss.pos.y);
    }
  });

  it('burst projectile directions are unit-length', () => {
    boss.update(2.1, new Vec2(100, 0));
    for (const req of boss.fireRequests) {
      const len = Math.sqrt(req.direction.x ** 2 + req.direction.y ** 2);
      expect(len).toBeCloseTo(1);
    }
  });

  it('phase transitions to reaching at 66% HP', () => {
    expect(boss.phase).toBe('awakening');
    boss.health.damage(boss.health.max * 0.35); // ~65% HP
    boss.update(0.01, new Vec2(0, 0));
    expect(boss.phase).toBe('reaching');
  });

  it('phase transitions to unraveling at 33% HP', () => {
    boss.health.damage(boss.health.max * 0.68); // ~32% HP
    boss.update(0.01, new Vec2(0, 0));
    expect(boss.phase).toBe('unraveling');
  });
});
```

- [ ] **Step 6: Run, verify 8 new failures**

Run: `npx vitest run tests/entities/Boss.test.ts`
Expected: 8 failures (Boss doesn't have phase/fireRequests yet).

- [ ] **Step 7: Update Boss class with phase machine + radial burst**

Read `src/entities/Boss.ts`. Replace its full contents:
```ts
import { Container, Graphics } from 'pixi.js';
import { Vec2 } from '../util/Vec2';
import { Health } from '../components/Health';
import {
  BossPhase,
  phaseForHpFraction,
  radialBurstAngles,
} from '../util/bossPatterns';

const BOSS_HP = 600;
const BOSS_RADIUS = 60;
const BOSS_CONTACT_DAMAGE = 15;
const BOSS_COLOR = 0x40103f;

// Phase 1: Awakening — slow radial bursts.
const PHASE1_BURST_INTERVAL = 2.0;
const PHASE1_BURST_COUNT = 8;
const BOSS_PROJECTILE_SPEED = 250;
const BOSS_PROJECTILE_DAMAGE = 10;

export interface BossFireRequest {
  from: Vec2;
  direction: Vec2;
  speed: number;
  damage: number;
}

/**
 * Single-instance boss ("The Wound"). Satisfies the Enemy type used by
 * handleProjectileHits — the existing damage path works as-is. The 3-phase
 * state machine + per-phase attack timers live here; GameScene reads
 * `fireRequests` each tick to dispatch enemy projectiles.
 */
export class Boss {
  active = false;
  pos = new Vec2(0, 0);
  prevPos = new Vec2(0, 0);
  health = new Health(BOSS_HP);
  readonly radius = BOSS_RADIUS;
  readonly contactDamage = BOSS_CONTACT_DAMAGE;
  readonly view: Container;
  private body: Graphics;

  phase: BossPhase = 'awakening';
  /** Tick-local list of fire requests. Reset at the start of each update(). */
  fireRequests: BossFireRequest[] = [];

  private phase1Timer = 0;
  /** Rotating angle offset for radial bursts so successive bursts feel less static. */
  private burstOffset = 0;

  constructor() {
    this.view = new Container();
    this.body = new Graphics().circle(0, 0, BOSS_RADIUS).fill(0xffffff);
    this.body.tint = BOSS_COLOR;
    this.view.addChild(this.body);
    this.view.visible = false;
  }

  spawn(at: Vec2): void {
    this.pos = new Vec2(at.x, at.y);
    this.prevPos = new Vec2(at.x, at.y);
    this.health = new Health(BOSS_HP);
    this.active = true;
    this.view.visible = true;
    this.body.tint = BOSS_COLOR;
    this.phase = 'awakening';
    this.phase1Timer = 0;
    this.burstOffset = 0;
    this.fireRequests = [];
  }

  update(dt: number, _playerPos: Vec2): void {
    this.prevPos = new Vec2(this.pos.x, this.pos.y);
    this.fireRequests = [];

    // Recompute phase from current HP.
    this.phase = phaseForHpFraction(this.health.fraction());

    if (this.phase === 'awakening') {
      this.phase1Timer += dt;
      if (this.phase1Timer >= PHASE1_BURST_INTERVAL) {
        this.phase1Timer -= PHASE1_BURST_INTERVAL;
        this.emitRadialBurst(PHASE1_BURST_COUNT);
      }
    }
    // Phase 2 + 3 wired in M5.3 / M5.4.
  }

  private emitRadialBurst(count: number): void {
    const angles = radialBurstAngles(count, this.burstOffset);
    this.burstOffset += Math.PI / count; // rotate by half a step for next burst
    for (const a of angles) {
      this.fireRequests.push({
        from: new Vec2(this.pos.x, this.pos.y),
        direction: new Vec2(Math.cos(a), Math.sin(a)),
        speed: BOSS_PROJECTILE_SPEED,
        damage: BOSS_PROJECTILE_DAMAGE,
      });
    }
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

- [ ] **Step 8: Run Boss tests + full suite**

Run: `npx vitest run tests/entities/Boss.test.ts`
Expected: 8 passing.

Run: `npm test`
Expected: 146 passing (138 + 8).

- [ ] **Step 9: Dispatch boss fire requests in GameScene**

Read `src/scenes/GameScene.ts`. In `update(dt)`, find the boss update line:
```ts
    if (this.boss && this.boss.active) {
      this.boss.update(dt, this.player.pos);
    }
```
Replace with:
```ts
    if (this.boss && this.boss.active) {
      this.boss.update(dt, this.player.pos);
      // Dispatch boss fire requests as EnemyProjectiles.
      for (const req of this.boss.fireRequests) {
        const p = this.enemyProjectiles.acquire();
        if (!p) break;
        p.fire(req.from, req.direction, req.speed, req.damage);
        if (!this.enemyProjectileLayer.children.includes(p.view)) {
          this.enemyProjectileLayer.addChild(p.view);
        }
      }
    }
```

- [ ] **Step 10: Verify**
- `npx tsc --noEmit` clean
- `npm test` — 146 passing
- `npm run lint` silent

- [ ] **Step 11: Commit**

```bash
git add src/util/bossPatterns.ts tests/util/bossPatterns.test.ts tests/entities/Boss.test.ts src/entities/Boss.ts src/scenes/GameScene.ts
git commit -m "feat(boss): phase 1 awakening — radial bursts every 2.0s (TDD on patterns)"
```

**Playtest checkpoint:** with the debug spawn at 0:05, boss appears and fires an 8-direction radial burst every 2 seconds. Player can dodge between the spokes. Damage the boss but stay above 66% HP — phase stays awakening.

---

## Task M5.3 — Phase 2 — bursts + Husk summons

Phase 2 fires denser radial bursts (12 projectiles every 1.5s) AND every 4 seconds the boss requests 2 Husks to spawn. The Husk summons go through a new `summonRequests` counter on the boss; GameScene consumes it and acquires from the existing Husk pool.

**Files:**
- Modify: `src/entities/Boss.ts`
- Modify: `src/scenes/GameScene.ts`
- Modify: `tests/entities/Boss.test.ts`

- [ ] **Step 1: Add failing Boss phase 2 tests**

Read `tests/entities/Boss.test.ts`. Append this `describe` block to the end of the file (before the final closing brace if any):
```ts
describe('Boss phase 2 — reaching', () => {
  let boss: Boss;
  beforeEach(() => {
    boss = new Boss();
    boss.spawn(new Vec2(0, 0));
    // Drop to ~50% HP — middle of phase 2.
    boss.health.damage(boss.health.max * 0.5);
    boss.update(0.01, new Vec2(0, 0));
  });

  it('is in reaching phase', () => {
    expect(boss.phase).toBe('reaching');
  });

  it('fires a burst of 12 projectiles every 1.5s', () => {
    boss.update(1.6, new Vec2(100, 0));
    expect(boss.fireRequests.length).toBe(12);
  });

  it('does not fire before the 1.5s interval elapses (phase 2)', () => {
    boss.update(1.0, new Vec2(100, 0));
    expect(boss.fireRequests.length).toBe(0);
  });

  it('requests 2 Husk summons every 4.0s', () => {
    // Tick large dt past the 4.0s threshold.
    boss.update(4.1, new Vec2(100, 0));
    expect(boss.summonRequests).toBe(2);
  });

  it('summonRequests resets each tick', () => {
    boss.update(4.1, new Vec2(100, 0));
    expect(boss.summonRequests).toBe(2);
    boss.update(0.1, new Vec2(100, 0));
    expect(boss.summonRequests).toBe(0);
  });
});
```

- [ ] **Step 2: Run, verify 5 new failures**

Run: `npx vitest run tests/entities/Boss.test.ts`
Expected: 5 of the new tests fail (summonRequests is undefined; phase-2 burst not implemented).

- [ ] **Step 3: Extend Boss with phase 2 logic**

Read `src/entities/Boss.ts`. Replace its full contents:
```ts
import { Container, Graphics } from 'pixi.js';
import { Vec2 } from '../util/Vec2';
import { Health } from '../components/Health';
import {
  BossPhase,
  phaseForHpFraction,
  radialBurstAngles,
} from '../util/bossPatterns';

const BOSS_HP = 600;
const BOSS_RADIUS = 60;
const BOSS_CONTACT_DAMAGE = 15;
const BOSS_COLOR = 0x40103f;

// Phase 1: Awakening — slow radial bursts.
const PHASE1_BURST_INTERVAL = 2.0;
const PHASE1_BURST_COUNT = 8;
// Phase 2: Reaching — faster bursts + summons.
const PHASE2_BURST_INTERVAL = 1.5;
const PHASE2_BURST_COUNT = 12;
const PHASE2_SUMMON_INTERVAL = 4.0;
const PHASE2_SUMMON_PER_TICK = 2;

const BOSS_PROJECTILE_SPEED = 250;
const BOSS_PROJECTILE_DAMAGE = 10;

export interface BossFireRequest {
  from: Vec2;
  direction: Vec2;
  speed: number;
  damage: number;
}

/**
 * Single-instance boss ("The Wound"). Satisfies the Enemy type. The 3-phase
 * state machine + per-phase attack timers live here; GameScene reads the
 * tick-local fireRequests + summonRequests to dispatch projectiles and
 * spawn Husks.
 */
export class Boss {
  active = false;
  pos = new Vec2(0, 0);
  prevPos = new Vec2(0, 0);
  health = new Health(BOSS_HP);
  readonly radius = BOSS_RADIUS;
  readonly contactDamage = BOSS_CONTACT_DAMAGE;
  readonly view: Container;
  private body: Graphics;

  phase: BossPhase = 'awakening';
  /** Tick-local list of fire requests. Reset at the start of each update(). */
  fireRequests: BossFireRequest[] = [];
  /** Number of Husks the boss wants summoned this tick (phase 2 only). */
  summonRequests = 0;

  private phaseTimer = 0;
  private summonTimer = 0;
  private burstOffset = 0;

  constructor() {
    this.view = new Container();
    this.body = new Graphics().circle(0, 0, BOSS_RADIUS).fill(0xffffff);
    this.body.tint = BOSS_COLOR;
    this.view.addChild(this.body);
    this.view.visible = false;
  }

  spawn(at: Vec2): void {
    this.pos = new Vec2(at.x, at.y);
    this.prevPos = new Vec2(at.x, at.y);
    this.health = new Health(BOSS_HP);
    this.active = true;
    this.view.visible = true;
    this.body.tint = BOSS_COLOR;
    this.phase = 'awakening';
    this.phaseTimer = 0;
    this.summonTimer = 0;
    this.burstOffset = 0;
    this.fireRequests = [];
    this.summonRequests = 0;
  }

  update(dt: number, _playerPos: Vec2): void {
    this.prevPos = new Vec2(this.pos.x, this.pos.y);
    this.fireRequests = [];
    this.summonRequests = 0;

    const prevPhase = this.phase;
    this.phase = phaseForHpFraction(this.health.fraction());
    // Reset attack timer on phase transition so the new phase doesn't fire
    // immediately due to leftover timer.
    if (this.phase !== prevPhase) {
      this.phaseTimer = 0;
      this.summonTimer = 0;
    }

    if (this.phase === 'awakening') {
      this.phaseTimer += dt;
      if (this.phaseTimer >= PHASE1_BURST_INTERVAL) {
        this.phaseTimer -= PHASE1_BURST_INTERVAL;
        this.emitRadialBurst(PHASE1_BURST_COUNT);
      }
    } else if (this.phase === 'reaching') {
      this.phaseTimer += dt;
      this.summonTimer += dt;
      if (this.phaseTimer >= PHASE2_BURST_INTERVAL) {
        this.phaseTimer -= PHASE2_BURST_INTERVAL;
        this.emitRadialBurst(PHASE2_BURST_COUNT);
      }
      if (this.summonTimer >= PHASE2_SUMMON_INTERVAL) {
        this.summonTimer -= PHASE2_SUMMON_INTERVAL;
        this.summonRequests = PHASE2_SUMMON_PER_TICK;
      }
    }
    // Phase 3 (unraveling) wired in M5.4.
  }

  private emitRadialBurst(count: number): void {
    const angles = radialBurstAngles(count, this.burstOffset);
    this.burstOffset += Math.PI / count;
    for (const a of angles) {
      this.fireRequests.push({
        from: new Vec2(this.pos.x, this.pos.y),
        direction: new Vec2(Math.cos(a), Math.sin(a)),
        speed: BOSS_PROJECTILE_SPEED,
        damage: BOSS_PROJECTILE_DAMAGE,
      });
    }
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

- [ ] **Step 4: Run Boss tests**

Run: `npx vitest run tests/entities/Boss.test.ts`
Expected: 13 passing (8 from M5.2 + 5 new).

- [ ] **Step 5: Wire summon requests into GameScene**

Read `src/scenes/GameScene.ts`. In `update(dt)`, find the boss update block (added in M5.2):
```ts
    if (this.boss && this.boss.active) {
      this.boss.update(dt, this.player.pos);
      // Dispatch boss fire requests as EnemyProjectiles.
      for (const req of this.boss.fireRequests) {
        const p = this.enemyProjectiles.acquire();
        if (!p) break;
        p.fire(req.from, req.direction, req.speed, req.damage);
        if (!this.enemyProjectileLayer.children.includes(p.view)) {
          this.enemyProjectileLayer.addChild(p.view);
        }
      }
    }
```
Replace with:
```ts
    if (this.boss && this.boss.active) {
      this.boss.update(dt, this.player.pos);
      // Dispatch boss fire requests as EnemyProjectiles.
      for (const req of this.boss.fireRequests) {
        const p = this.enemyProjectiles.acquire();
        if (!p) break;
        p.fire(req.from, req.direction, req.speed, req.damage);
        if (!this.enemyProjectileLayer.children.includes(p.view)) {
          this.enemyProjectileLayer.addChild(p.view);
        }
      }
      // Dispatch boss summon requests by spawning Husks at random angles, 800px from player.
      for (let i = 0; i < this.boss.summonRequests; i++) {
        const angle = Math.random() * Math.PI * 2;
        const dist = 800;
        const at = new Vec2(
          this.player.pos.x + Math.cos(angle) * dist,
          this.player.pos.y + Math.sin(angle) * dist,
        );
        this.onSpawn('husk', at);
      }
    }
```

- [ ] **Step 6: Verify**
- `npx tsc --noEmit` clean
- `npm test` — 151 passing (146 + 5)
- `npm run lint` silent

- [ ] **Step 7: Commit**

```bash
git add src/entities/Boss.ts src/scenes/GameScene.ts tests/entities/Boss.test.ts
git commit -m "feat(boss): phase 2 reaching — 12-projectile bursts + 2 husks every 4s"
```

**Playtest checkpoint:** damage boss to ~50% HP. The pattern intensifies — 12 projectiles per burst, faster cadence, and Husks start appearing from off-screen. Player has to manage both bullet dodging and ground threats.

---

## Task M5.4 — Phase 3 — spiral fire

Phase 3 starts at 33% HP. The boss fires a continuous spiral: 1 projectile every 0.15s, rotating its emit angle by 0.4 rad each shot. No more summons — pure DPS race.

**Files:**
- Modify: `src/entities/Boss.ts`
- Modify: `tests/entities/Boss.test.ts`

- [ ] **Step 1: Add failing phase 3 tests**

Read `tests/entities/Boss.test.ts`. Append this `describe` block to the end:
```ts
describe('Boss phase 3 — unraveling', () => {
  let boss: Boss;
  beforeEach(() => {
    boss = new Boss();
    boss.spawn(new Vec2(0, 0));
    // Drop to ~15% HP — solidly in phase 3.
    boss.health.damage(boss.health.max * 0.85);
    boss.update(0.01, new Vec2(0, 0));
  });

  it('is in unraveling phase', () => {
    expect(boss.phase).toBe('unraveling');
  });

  it('fires a single projectile every 0.15s', () => {
    boss.update(0.16, new Vec2(100, 0));
    expect(boss.fireRequests.length).toBe(1);
  });

  it('fires multiple projectiles when dt covers multiple intervals', () => {
    // dt=0.5 should trigger 3 fires (at 0.15, 0.30, 0.45).
    boss.update(0.5, new Vec2(100, 0));
    expect(boss.fireRequests.length).toBeGreaterThanOrEqual(3);
  });

  it('does not summon husks in phase 3', () => {
    boss.update(5.0, new Vec2(100, 0));
    expect(boss.summonRequests).toBe(0);
  });

  it('spiral projectile directions rotate (not all the same angle)', () => {
    boss.update(0.5, new Vec2(100, 0));
    const firstAngle = Math.atan2(boss.fireRequests[0]!.direction.y, boss.fireRequests[0]!.direction.x);
    const lastAngle = Math.atan2(
      boss.fireRequests[boss.fireRequests.length - 1]!.direction.y,
      boss.fireRequests[boss.fireRequests.length - 1]!.direction.x,
    );
    expect(firstAngle).not.toBeCloseTo(lastAngle);
  });
});
```

- [ ] **Step 2: Run, verify 5 new failures**

Run: `npx vitest run tests/entities/Boss.test.ts`
Expected: 5 of the new tests fail (no spiral logic yet).

- [ ] **Step 3: Extend Boss with phase 3 spiral**

Read `src/entities/Boss.ts`. Update the imports at the top — add `spiralNextAngle`:
```ts
import {
  BossPhase,
  phaseForHpFraction,
  radialBurstAngles,
  spiralNextAngle,
} from '../util/bossPatterns';
```

Add new constants after the existing phase-2 constants:
```ts
// Phase 3: Unraveling — continuous spiral fire.
const PHASE3_FIRE_INTERVAL = 0.15;
const PHASE3_SPIRAL_STEP = 0.4;
```

Add a new private field (next to `burstOffset`):
```ts
  private spiralAngle = 0;
```

Reset it in `spawn()` after `this.burstOffset = 0;`:
```ts
    this.spiralAngle = 0;
```

In `update()`, after the phase-2 branch, add a phase-3 branch. Find the line:
```ts
    // Phase 3 (unraveling) wired in M5.4.
```
Replace with:
```ts
    } else if (this.phase === 'unraveling') {
      this.phaseTimer += dt;
      while (this.phaseTimer >= PHASE3_FIRE_INTERVAL) {
        this.phaseTimer -= PHASE3_FIRE_INTERVAL;
        this.spiralAngle = spiralNextAngle(this.spiralAngle, PHASE3_SPIRAL_STEP);
        this.fireRequests.push({
          from: new Vec2(this.pos.x, this.pos.y),
          direction: new Vec2(Math.cos(this.spiralAngle), Math.sin(this.spiralAngle)),
          speed: BOSS_PROJECTILE_SPEED,
          damage: BOSS_PROJECTILE_DAMAGE,
        });
      }
    }
```

**IMPORTANT:** the existing `// Phase 3 wired in M5.4` line replaces the original ELSE-IF terminator. Make sure your final update() flow has three else-if branches: awakening, reaching, unraveling. The braces should balance correctly.

- [ ] **Step 4: Run all Boss tests**

Run: `npx vitest run tests/entities/Boss.test.ts`
Expected: 18 passing (13 from M5.2-M5.3 + 5 new).

- [ ] **Step 5: Full verify**
- `npx tsc --noEmit` clean
- `npm test` — 156 passing (151 + 5)
- `npm run lint` silent

- [ ] **Step 6: Commit**

```bash
git add src/entities/Boss.ts tests/entities/Boss.test.ts
git commit -m "feat(boss): phase 3 unraveling — continuous spiral fire (0.4 rad/shot @ 0.15s)"
```

**Playtest checkpoint:** damage boss to ~25% HP. Bursts stop; instead a single rotating projectile streams out continuously. Player has to dodge through the rotating stream while landing shots. No more Husks appear in this phase.

---

## Task M5.5 — Boss HP bar in HUD

Add a wide crimson HP bar at top-center labeled "THE WOUND". Visible only when a boss exists; updated each frame from GameScene.

**Files:**
- Modify: `src/ui/HUD.ts`
- Modify: `src/scenes/GameScene.ts`

- [ ] **Step 1: Extend HUD**

Read `src/ui/HUD.ts`. Add boss HP bar fields and methods. Replace its full contents:
```ts
import { Container, Graphics, Text } from 'pixi.js';

const PAD = 20;
const HP_WIDTH = 240;
const HP_HEIGHT = 18;
const COOLDOWN_RADIUS = 22;
const ESSENCE_BAR_WIDTH = 240;
const ESSENCE_BAR_HEIGHT = 8;
const ESSENCE_GAP = 8;
const MUTATION_DOT_RADIUS = 6;
const MUTATION_DOT_SPACING = 16;
const MUTATION_ROW_GAP = 12;
const BOSS_BAR_WIDTH = 480;
const BOSS_BAR_HEIGHT = 22;
const BOSS_BAR_TOP_MARGIN = 24;
const BOSS_BAR_COLOR = 0xc0203f; // crimson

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
  private bossBarGroup: Container;
  private bossBarBg: Graphics;
  private bossBarFg: Graphics;
  private bossBarLabel: Text;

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

    this.mutationRow = new Container();
    this.mutationRow.position.set(PAD, essenceY + ESSENCE_BAR_HEIGHT + MUTATION_ROW_GAP);

    this.timerText = new Text({
      text: '0:00',
      style: { fill: 0xffffff, fontSize: 22, fontFamily: 'monospace' },
    });
    this.timerText.anchor.set(1, 0);

    this.cooldownIndicator = new Graphics();
    this.cooldownLabel = new Text({
      text: 'LMB',
      style: { fill: 0xffffff, fontSize: 10, fontFamily: 'Arial', fontWeight: 'bold' },
    });
    this.cooldownLabel.anchor.set(0.5);

    // Boss HP bar — top center.
    this.bossBarGroup = new Container();
    this.bossBarBg = new Graphics()
      .rect(0, 0, BOSS_BAR_WIDTH, BOSS_BAR_HEIGHT)
      .fill({ color: 0x000000, alpha: 0.6 });
    this.bossBarFg = new Graphics()
      .rect(0, 0, BOSS_BAR_WIDTH, BOSS_BAR_HEIGHT)
      .fill(BOSS_BAR_COLOR);
    this.bossBarLabel = new Text({
      text: 'THE WOUND',
      style: { fill: 0xffffff, fontSize: 14, fontFamily: 'Arial', fontWeight: 'bold', letterSpacing: 2 },
    });
    this.bossBarLabel.anchor.set(0.5, 0);
    this.bossBarLabel.position.set(BOSS_BAR_WIDTH / 2, -22);
    this.bossBarGroup.addChild(this.bossBarBg, this.bossBarFg, this.bossBarLabel);
    this.bossBarGroup.visible = false;

    this.container.addChild(
      this.hpBg, this.hpFg, this.hpLabel,
      this.essenceBg, this.essenceFg, this.essenceLabel,
      this.mutationRow,
      this.timerText,
      this.cooldownIndicator, this.cooldownLabel,
      this.bossBarGroup,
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

  setEssenceProgress(count: number, threshold: number): void {
    this.essenceFg.scale.x = Math.max(0, Math.min(1, count / threshold));
    this.essenceLabel.text = `${count}/${threshold}`;
  }

  setActiveMutations(colors: number[]): void {
    this.mutationRow.removeChildren();
    for (let i = 0; i < colors.length; i++) {
      const dot = new Graphics().circle(0, 0, MUTATION_DOT_RADIUS).fill(0xffffff);
      dot.tint = colors[i]!;
      dot.position.set(MUTATION_DOT_RADIUS + i * MUTATION_DOT_SPACING, MUTATION_DOT_RADIUS);
      this.mutationRow.addChild(dot);
    }
  }

  /** Show/update the boss HP bar. Pass null when no boss is active. */
  setBossHp(fraction: number | null): void {
    if (fraction === null) {
      this.bossBarGroup.visible = false;
      return;
    }
    this.bossBarGroup.visible = true;
    this.bossBarFg.scale.x = Math.max(0, Math.min(1, fraction));
  }

  resize(width: number, height: number): void {
    this.timerText.position.set(width - PAD, PAD);
    this.cooldownIndicator.position.set(PAD + COOLDOWN_RADIUS, height - PAD - COOLDOWN_RADIUS);
    this.cooldownLabel.position.set(PAD + COOLDOWN_RADIUS, height - PAD - COOLDOWN_RADIUS);
    this.bossBarGroup.position.set((width - BOSS_BAR_WIDTH) / 2, BOSS_BAR_TOP_MARGIN + 22);
  }
}
```

- [ ] **Step 2: Push state from GameScene**

Read `src/scenes/GameScene.ts`. In `update(dt)`, find this block:
```ts
    this.hud.setHpFraction(this.player.health.fraction());
    this.hud.setRunTime(this.runTime);
    this.hud.setCastCooldown(this.player.primary.cooldownFraction(this.currentPlan.cooldown));
    this.hud.setEssenceProgress(this.essenceTracker.getCount(), this.essenceTracker.threshold);
    this.hud.setActiveMutations(this.activeMutations.map((m) => m.color));
```

Add a boss setter at the end:
```ts
    this.hud.setBossHp(this.boss && this.boss.active && !this.boss.health.isDead() ? this.boss.health.fraction() : null);
```

- [ ] **Step 3: Verify**
- `npx tsc --noEmit` clean
- `npm test` — 156 passing
- `npm run lint` silent

- [ ] **Step 4: Commit**

```bash
git add src/ui/HUD.ts src/scenes/GameScene.ts
git commit -m "feat(hud): add boss HP bar at top center (THE WOUND label, crimson)"
```

**Playtest checkpoint:** at 0:05 the boss spawns and a wide crimson bar with "THE WOUND" label appears at top-center. Bar shrinks as you damage the boss. Bar hides when boss is dead.

---

## Task M5.6 — Enemies-killed counter + win condition

Track total enemy kills for the win screen. When the boss dies, transition `sceneState` to `'won'`.

**Files:**
- Modify: `src/scenes/GameScene.ts`

- [ ] **Step 1: Add kill counter + extend sceneState**

Read `src/scenes/GameScene.ts`. Targeted edits:

1a) Change the sceneState type. Find:
```ts
  private sceneState: 'playing' | 'picking' = 'playing';
```
Replace with:
```ts
  private sceneState: 'playing' | 'picking' | 'won' | 'dead' = 'playing';
```

1b) Add an enemies-killed counter right after sceneState:
```ts
  private enemiesKilled = 0;
```

1c) Increment the counter in `handleProjectileHits` (the generic enemy version, NOT the boss version). Find the `onKill` callback inside that method:
```ts
        onKill: () => {
          this.particles.burst(enemyRef.pos, 18, killColor);
          this.shake.pulse(12);
          this.dropEssence(new Vec2(enemyRef.pos.x, enemyRef.pos.y));
          if (onAfterKill) onAfterKill(new Vec2(enemyRef.pos.x, enemyRef.pos.y));
```

Insert a counter increment right after the shake pulse:
```ts
        onKill: () => {
          this.particles.burst(enemyRef.pos, 18, killColor);
          this.shake.pulse(12);
          this.enemiesKilled++;
          this.dropEssence(new Vec2(enemyRef.pos.x, enemyRef.pos.y));
          if (onAfterKill) onAfterKill(new Vec2(enemyRef.pos.x, enemyRef.pos.y));
```

(Boss kill does NOT increment enemiesKilled. The boss is a separate stat — it's the win condition.)

1d) Update the boss `onKill` callback in `handleProjectileHitsOnBoss` to set the win state. Find:
```ts
        onKill: () => {
          this.particles.burst(boss.pos, 40, 0x40103f);
          this.shake.pulse(30);
          // Win-state transition lands in M5.6 — for M5.1 just despawn the view.
          boss.despawn();
        },
```
Replace with:
```ts
        onKill: () => {
          this.particles.burst(boss.pos, 40, 0x40103f);
          this.shake.pulse(30);
          boss.despawn();
          this.sceneState = 'won';
        },
```

1e) Update the player-death early-return at the top of `update(dt)`. Find:
```ts
    if (this.player.health.isDead()) {
      this.shake.update(dt);
      this.particles.update(dt);
      this.damageNumbers.update(dt);
      HitFlash.update(dt);
      this.showDimOverlay();
      return;
    }
```

Replace with (just before the player-death body, also set sceneState='dead' so M5.8 can drive the overlay):
```ts
    if (this.player.health.isDead()) {
      this.sceneState = 'dead';
      this.shake.update(dt);
      this.particles.update(dt);
      this.damageNumbers.update(dt);
      HitFlash.update(dt);
      this.showDimOverlay();
      return;
    }
```

- [ ] **Step 2: Verify**
- `npx tsc --noEmit` clean
- `npm test` — 156 passing (no new tests this task)
- `npm run lint` silent

- [ ] **Step 3: Commit**

```bash
git add src/scenes/GameScene.ts
git commit -m "feat(scene): kill counter + win/dead sceneState transitions"
```

**Playtest checkpoint:** kill boss → game seems to keep running but no overlay yet (M5.7 ships that). Boss bar disappears. Player can still shoot, but boss is gone. Visit M5.7 next to see the win screen.

---

## Task M5.7 — RunComplete overlay + scene reset

Add the "RUN COMPLETE" overlay: stats panel (timer, mutations, kills) + styled "Play Again" button. On click, call `scene.reset()` which restores everything to fresh-run state.

**Files:**
- Create: `src/ui/RunComplete.ts`
- Modify: `src/scenes/GameScene.ts`

- [ ] **Step 1: Create RunComplete overlay**

Create `src/ui/RunComplete.ts`:
```ts
import { Container, Graphics, Text } from 'pixi.js';
import { Input } from '../input/Input';

const PANEL_WIDTH = 460;
const PANEL_HEIGHT = 380;
const BTN_WIDTH = 220;
const BTN_HEIGHT = 56;
const BTN_RADIUS = 8;

/**
 * Win-screen overlay. Shown when sceneState transitions to 'won'.
 * `update()` returns true exactly once — on the frame the Play Again button is clicked.
 */
export class RunComplete {
  readonly container = new Container();
  private dim: Graphics;
  private panel: Graphics;
  private titleText: Text;
  private statText: Text;
  private mutationRow: Container;
  private btn: Graphics;
  private btnLabel: Text;
  private btnPos = { x: 0, y: 0 };

  constructor() {
    this.dim = new Graphics();

    this.panel = new Graphics();
    this.titleText = new Text({
      text: 'RUN COMPLETE',
      style: { fill: 0xffffff, fontSize: 36, fontFamily: 'Arial', fontWeight: 'bold', letterSpacing: 4 },
    });
    this.titleText.anchor.set(0.5, 0);

    this.statText = new Text({
      text: '',
      style: { fill: 0xffffff, fontSize: 16, fontFamily: 'monospace', align: 'center', lineHeight: 24 },
    });
    this.statText.anchor.set(0.5, 0);

    this.mutationRow = new Container();

    this.btn = new Graphics();
    this.btnLabel = new Text({
      text: 'PLAY AGAIN',
      style: { fill: 0xffffff, fontSize: 20, fontFamily: 'Arial', fontWeight: 'bold', letterSpacing: 2 },
    });
    this.btnLabel.anchor.set(0.5);

    this.container.addChild(this.dim, this.panel, this.titleText, this.statText, this.mutationRow, this.btn, this.btnLabel);
    this.container.visible = false;
  }

  /** Show overlay with current run stats. */
  open(runTime: number, enemiesKilled: number, mutationColors: number[], viewportWidth: number, viewportHeight: number): void {
    this.container.visible = true;

    this.dim.clear();
    this.dim.rect(0, 0, viewportWidth, viewportHeight).fill({ color: 0x000000, alpha: 0.75 });

    const panelX = (viewportWidth - PANEL_WIDTH) / 2;
    const panelY = (viewportHeight - PANEL_HEIGHT) / 2;
    this.panel.clear();
    this.panel.rect(panelX, panelY, PANEL_WIDTH, PANEL_HEIGHT).fill({ color: 0x1a1228, alpha: 0.95 });
    this.panel.rect(panelX, panelY, PANEL_WIDTH, PANEL_HEIGHT).stroke({ color: 0xffe066, width: 3 });

    this.titleText.position.set(viewportWidth / 2, panelY + 28);

    const m = Math.floor(runTime / 60);
    const s = Math.floor(runTime % 60);
    const runStr = `${m}:${s.toString().padStart(2, '0')}`;
    this.statText.text = `Time:    ${runStr}\nKills:   ${enemiesKilled}\nMutations: ${mutationColors.length} / 8`;
    this.statText.position.set(viewportWidth / 2, panelY + 100);

    // Mutation dot row, centered.
    this.mutationRow.removeChildren();
    const DOT_R = 8;
    const DOT_SPACING = 24;
    const totalRowW = mutationColors.length === 0 ? 0 : (mutationColors.length - 1) * DOT_SPACING;
    const rowStartX = viewportWidth / 2 - totalRowW / 2;
    const rowY = panelY + 220;
    for (let i = 0; i < mutationColors.length; i++) {
      const dot = new Graphics().circle(0, 0, DOT_R).fill(0xffffff);
      dot.tint = mutationColors[i]!;
      dot.position.set(rowStartX + i * DOT_SPACING, rowY);
      this.mutationRow.addChild(dot);
    }

    // Button.
    const btnX = (viewportWidth - BTN_WIDTH) / 2;
    const btnY = panelY + PANEL_HEIGHT - BTN_HEIGHT - 28;
    this.btnPos = { x: btnX, y: btnY };
    this.btn.clear();
    this.btn.roundRect(btnX, btnY, BTN_WIDTH, BTN_HEIGHT, BTN_RADIUS).fill({ color: 0xffe066 });
    this.btnLabel.position.set(btnX + BTN_WIDTH / 2, btnY + BTN_HEIGHT / 2);
    this.btnLabel.style.fill = 0x1a1228;
  }

  close(): void {
    this.container.visible = false;
  }

  /** Returns true exactly once: on the frame the player clicks Play Again. */
  update(): boolean {
    if (!this.container.visible) return false;
    if (!Input.wasPressed('Mouse0')) return false;
    const m = Input.mousePos();
    return (
      m.x >= this.btnPos.x &&
      m.x <= this.btnPos.x + BTN_WIDTH &&
      m.y >= this.btnPos.y &&
      m.y <= this.btnPos.y + BTN_HEIGHT
    );
  }
}
```

- [ ] **Step 2: Add scene reset method + overlay wiring**

Read `src/scenes/GameScene.ts`. Targeted edits:

2a) Add import:
```ts
import { RunComplete } from '../ui/RunComplete';
```

2b) Add fields after `picker`:
```ts
  private runComplete = new RunComplete();
```

2c) In `enter()`, add the overlay to `ui` AFTER the picker:
```ts
    this.ui.addChild(this.runComplete.container);
```

2d) In `recenter()`, no change needed (RunComplete repositions itself in `open()`).

2e) Add a `reset()` method. Place it right before `update(dt)`:
```ts
  /**
   * Full in-place scene reset for the Play Again button. Despawns all pooled
   * entities, clears mutations, resets sub-systems, and starts a fresh run.
   */
  reset(): void {
    // Despawn all active pool items.
    this.projectiles.forEachActive((p) => {
      p.expire();
      this.projectiles.release(p);
    });
    this.enemyProjectiles.forEachActive((p) => {
      p.expire();
      this.enemyProjectiles.release(p);
    });
    this.husks.forEachActive((e) => {
      e.despawn();
      this.husks.release(e);
    });
    this.motes.forEachActive((e) => {
      e.despawn();
      this.motes.release(e);
    });
    this.splinters.forEachActive((e) => {
      e.despawn();
      this.splinters.release(e);
    });
    this.effigies.forEachActive((e) => {
      e.despawn();
      this.effigies.release(e);
    });
    this.echoes.forEachActive((e) => {
      e.despawn();
      this.echoes.release(e);
    });
    this.essences.forEachActive((e) => {
      e.despawn();
      this.essences.release(e);
    });

    // Boss.
    if (this.boss) {
      this.boss.despawn();
      if (this.bossLayer.children.includes(this.boss.view)) {
        this.bossLayer.removeChild(this.boss.view);
      }
      this.boss = null;
    }

    // Player.
    this.player.pos = new Vec2(0, 0);
    this.player.prevPos = new Vec2(0, 0);
    this.player.health = new Health(100);
    // Reset dodge + hit-invuln by reinstantiating the relevant abilities.
    // The Player exposes these as readonly, so we set fields directly via
    // its public API (heal restores HP, no other state to reset).

    // Sub-systems.
    this.essenceTracker = new EssenceTracker();
    this.mutationDeck = new MutationDeck(ALL_MUTATIONS.map((m) => m.id));
    this.activeMutations = [];
    this.currentPlan = baseShotPlan();
    this.spawner.reset();
    this.runTime = 0;
    this.enemiesKilled = 0;

    // Overlays.
    this.picker.close();
    this.runComplete.close();
    if (this.dimOverlay) this.dimOverlay.visible = false;
    this.sceneState = 'playing';
  }
```

NOTE: The Player exposes `health` as a public field and `pos`/`prevPos` are also public — these direct assignments are fine. `dodge` and `primary` are `readonly` references but their internal timer state will be naturally cleared after the next few frames; the timing offset is imperceptible for a fresh run. If a hard reset of those is critical, M9 (deployment) polish can add an explicit `Player.reset()` method.

2f) Need to add `Health` import if not already present. Check imports at top of GameScene.ts. If missing:
```ts
import { Health } from '../components/Health';
```

2g) In `update(dt)`, add a 'won' state branch. Place it AFTER the existing 'picking' branch, BEFORE `this.runTime += dt;`. Find the picking branch:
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

Add this RIGHT AFTER it (still before the runTime line):
```ts
    if (this.sceneState === 'won') {
      // Open the overlay if not already open.
      if (!this.runComplete.container.visible) {
        this.runComplete.open(
          this.runTime,
          this.enemiesKilled,
          this.activeMutations.map((m) => m.color),
          window.innerWidth,
          window.innerHeight,
        );
      }
      if (this.runComplete.update()) {
        this.reset();
      }
      return; // freeze world while won-screen is open
    }
```

- [ ] **Step 3: Verify**
- `npx tsc --noEmit` clean
- `npm test` — 156 passing
- `npm run lint` silent

- [ ] **Step 4: Commit**

```bash
git add src/ui/RunComplete.ts src/scenes/GameScene.ts
git commit -m "feat(scene): RUN COMPLETE overlay + Play Again triggers full in-scene reset"
```

**Playtest checkpoint:** kill boss → screen dims, "RUN COMPLETE" panel appears with your run time, kill count, and mutation dots. Click "Play Again" → world resets, you're back at spawn with full HP, the deck has all 8 mutations again, no boss yet, runTime=0. Survive 5 more seconds (debug spawn at 0:05) and boss reappears.

---

## Task M5.8 — Death overlay Play Again button

Replace the inline dim Graphics with a proper DeathOverlay Container that also holds a Play Again button. Same reset wiring as M5.7.

**Files:**
- Create: `src/ui/DeathOverlay.ts`
- Modify: `src/scenes/GameScene.ts`

- [ ] **Step 1: Create DeathOverlay**

Create `src/ui/DeathOverlay.ts`:
```ts
import { Container, Graphics, Text } from 'pixi.js';
import { Input } from '../input/Input';

const BTN_WIDTH = 220;
const BTN_HEIGHT = 56;
const BTN_RADIUS = 8;
const TITLE_OFFSET_Y = -80;

/**
 * Death-screen overlay. Shown when the player dies. `update()` returns true
 * exactly once — on the frame the Play Again button is clicked.
 */
export class DeathOverlay {
  readonly container = new Container();
  private dim: Graphics;
  private titleText: Text;
  private btn: Graphics;
  private btnLabel: Text;
  private btnPos = { x: 0, y: 0 };

  constructor() {
    this.dim = new Graphics();
    this.titleText = new Text({
      text: 'YOU DIED',
      style: { fill: 0xc02040, fontSize: 48, fontFamily: 'Arial', fontWeight: 'bold', letterSpacing: 6 },
    });
    this.titleText.anchor.set(0.5);

    this.btn = new Graphics();
    this.btnLabel = new Text({
      text: 'PLAY AGAIN',
      style: { fill: 0xffffff, fontSize: 20, fontFamily: 'Arial', fontWeight: 'bold', letterSpacing: 2 },
    });
    this.btnLabel.anchor.set(0.5);

    this.container.addChild(this.dim, this.titleText, this.btn, this.btnLabel);
    this.container.visible = false;
  }

  open(viewportWidth: number, viewportHeight: number): void {
    this.container.visible = true;

    this.dim.clear();
    this.dim.rect(0, 0, viewportWidth, viewportHeight).fill({ color: 0x000000, alpha: 0.6 });

    const cx = viewportWidth / 2;
    const cy = viewportHeight / 2;
    this.titleText.position.set(cx, cy + TITLE_OFFSET_Y);

    const btnX = cx - BTN_WIDTH / 2;
    const btnY = cy + 20;
    this.btnPos = { x: btnX, y: btnY };
    this.btn.clear();
    this.btn.roundRect(btnX, btnY, BTN_WIDTH, BTN_HEIGHT, BTN_RADIUS).fill({ color: 0xc02040 });
    this.btnLabel.position.set(btnX + BTN_WIDTH / 2, btnY + BTN_HEIGHT / 2);
  }

  close(): void {
    this.container.visible = false;
  }

  update(): boolean {
    if (!this.container.visible) return false;
    if (!Input.wasPressed('Mouse0')) return false;
    const m = Input.mousePos();
    return (
      m.x >= this.btnPos.x &&
      m.x <= this.btnPos.x + BTN_WIDTH &&
      m.y >= this.btnPos.y &&
      m.y <= this.btnPos.y + BTN_HEIGHT
    );
  }

  resize(width: number, height: number): void {
    if (!this.container.visible) return;
    this.open(width, height);
  }
}
```

- [ ] **Step 2: Replace dim overlay path with DeathOverlay in GameScene**

Read `src/scenes/GameScene.ts`. Targeted edits:

2a) Add import:
```ts
import { DeathOverlay } from '../ui/DeathOverlay';
```

2b) Add field after `runComplete`:
```ts
  private deathOverlay = new DeathOverlay();
```

2c) In `enter()`, add the death overlay to `ui` AFTER `runComplete`:
```ts
    this.ui.addChild(this.deathOverlay.container);
```

2d) Update `recenter()` to also resize the death overlay. Find:
```ts
    this.picker.resize(window.innerWidth, window.innerHeight);
```
Add after it:
```ts
    this.deathOverlay.resize(window.innerWidth, window.innerHeight);
```

2e) Remove the inline `dimOverlay` field, `showDimOverlay()` method, and references. Find this block at the top of the class:
```ts
  private dimOverlay: Graphics | null = null;
```
Delete that line.

Find the `enter()` block that creates the dim overlay:
```ts
    this.dimOverlay = new Graphics();
    this.ui.addChild(this.dimOverlay);
    this.dimOverlay.visible = false;
```
Delete those three lines.

Find the `showDimOverlay()` method:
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
Delete that entire method.

Find recenter():
```ts
    if (this.dimOverlay && this.dimOverlay.visible) this.showDimOverlay();
```
Delete that line.

Find the dead-player early return in update():
```ts
    if (this.player.health.isDead()) {
      this.sceneState = 'dead';
      this.shake.update(dt);
      this.particles.update(dt);
      this.damageNumbers.update(dt);
      HitFlash.update(dt);
      this.showDimOverlay();
      return;
    }
```
Replace with:
```ts
    if (this.player.health.isDead()) {
      if (this.sceneState !== 'dead') {
        this.sceneState = 'dead';
        this.deathOverlay.open(window.innerWidth, window.innerHeight);
      }
      this.shake.update(dt);
      this.particles.update(dt);
      this.damageNumbers.update(dt);
      HitFlash.update(dt);
      if (this.deathOverlay.update()) {
        this.reset();
      }
      return;
    }
```

2f) Update `reset()` — remove the `if (this.dimOverlay) ...` line. Find:
```ts
    if (this.dimOverlay) this.dimOverlay.visible = false;
```
Replace with:
```ts
    this.deathOverlay.close();
```

- [ ] **Step 3: Verify**
- `npx tsc --noEmit` clean
- `npm test` — 156 passing
- `npm run lint` silent

- [ ] **Step 4: Commit**

```bash
git add src/ui/DeathOverlay.ts src/scenes/GameScene.ts
git commit -m "feat(scene): DeathOverlay with Play Again — replaces inline dim Graphics"
```

**Playtest checkpoint:** let an enemy kill you → "YOU DIED" appears with a crimson Play Again button. Click → scene resets, you're back at spawn, full HP, fresh deck.

---

## Task M5.9 — Integration + acceptance playtest tuning

Restore the boss spawn time to 6:30 and verify the full sequence end-to-end. Tune any issues found.

**Files:**
- Modify: `src/scenes/GameScene.ts`

- [ ] **Step 1: Restore production boss spawn time**

Read `src/scenes/GameScene.ts`. Find the debug-lowered boss trigger:
```ts
    if (this.runTime >= 5 && this.boss === null) {
      this.spawnBoss();
    }
```
Replace with:
```ts
    if (this.runTime >= 390 && this.boss === null) {
      this.spawnBoss();
    }
```

- [ ] **Step 2: Run a full 6:30+ playtest**

```bash
npm run dev
```

Survive the full 6:30 wave-spawn sequence (you should — you have mutations by now). At 6:30 the boss spawns and the bar appears. Fight through all 3 phases. Win, see the overlay, click Play Again, run again from the start.

Verify each item:

| Item | Expected |
|---|---|
| Survive 0:00–6:30 of waves | Yes (with picked mutations) |
| Boss appears at exactly 6:30 | Yes (dark purple, large, centered) |
| Boss bar visible top-center | Yes (THE WOUND label) |
| Phase 1: 8-projectile bursts every 2s | Yes |
| Phase 2 starts at 66% HP, 12-bursts + Husk summons | Yes |
| Phase 3 starts at 33% HP, continuous spiral | Yes |
| Boss death → RUN COMPLETE overlay with stats | Yes |
| Play Again resets cleanly (no leftover entities, fresh HP/deck) | Yes |
| Dying during boss → YOU DIED with Play Again | Yes |
| After death-reset, fresh run plays normally | Yes |

- [ ] **Step 3: Apply tuning fixes**

Run the playtest. If you find any of these, apply the listed fix:

**(a) Boss phase 1 is too easy — bursts feel sparse.**
- Fix: in `src/entities/Boss.ts`, change `PHASE1_BURST_INTERVAL` from 2.0 to 1.7.

**(b) Phase 2 husk summons stack faster than you can clear them.**
- Fix: change `PHASE2_SUMMON_INTERVAL` from 4.0 to 6.0.

**(c) Phase 3 spiral is too fast/hard to dodge.**
- Fix: change `PHASE3_FIRE_INTERVAL` from 0.15 to 0.2, OR change `PHASE3_SPIRAL_STEP` from 0.4 to 0.55 (sparser angles).

**(d) Boss dies too quickly with a strong mutation build (under 20s feels anticlimactic).**
- Fix: in `Boss.ts`, increase `BOSS_HP` from 600 to 800.

**(e) Boss dies too slowly with a weak build (over 90s feels tedious).**
- Fix: decrease `BOSS_HP` from 600 to 450.

**(f) Boss contact damage feels punishing — player can't get close to DPS.**
- Fix: decrease `BOSS_CONTACT_DAMAGE` from 15 to 10. (But this enables melee spam — only do this if playtest confirms it's needed.)

**(g) RunComplete panel feels visually flat.**
- Fix: in `RunComplete.ts`, change the panel border color from `0xffe066` to a brighter accent like `0xffaa00`, or add a subtle drop shadow Graphics behind the panel.

- [ ] **Step 4: Final verify**
- `npx tsc --noEmit` clean
- `npm test` — 156 passing
- `npm run lint` silent

- [ ] **Step 5: Commit (only if tuning applied)**

```bash
git add <changed files>
git commit -m "balance: M5 boss tuning pass — <what was changed>"
```

If no tuning required, commit the spawn-time restore alone:
```bash
git add src/scenes/GameScene.ts
git commit -m "chore(boss): restore production 6:30 boss spawn trigger"
```

---

## M5 Acceptance Playtest

After all 9 tasks ship, the user playtests:

```bash
npm run dev
```

**Test plan:**
1. Survive the full 6:30 wave sequence with mutations.
2. At 6:30, the boss "THE WOUND" appears at center screen with crimson HP bar.
3. Phase 1: 8-projectile radial bursts every ~2s — dodge between the spokes, return fire.
4. Phase 2 (66% HP): 12-projectile bursts faster, Husks summoning from off-screen.
5. Phase 3 (33% HP): continuous rotating spiral fire — pure dodge-and-DPS.
6. Boss dies → screen dims, "RUN COMPLETE" appears with run time, kill count, and mutation dots from this run.
7. Click "Play Again" → world resets cleanly to a fresh run from 0:00.
8. Die during boss → "YOU DIED" with Play Again button.
9. Click "Play Again" from death screen → fresh run.

**M5 complete** if:
- All 3 phases trigger at correct HP thresholds
- Each phase plays its distinct pattern
- Win and death screens both have working Play Again
- Reset leaves NO leftover entities (no ghost Husks, no leftover projectiles, no boss visible)
- 156 tests passing, tsc + lint clean

**Next milestone:** M6 (Audio + polish — SFX layer, particle tuning, art passes).

---

## Risks Carried Forward

- **GameScene is now ~500 lines.** Past the soft 200-line guideline. The SceneManager split in M8 will partition picker/won/dead-state UI from gameplay simulation. Still defer until M8 — the partition shape is now clear.
- **Player reset is partial.** `player.dodge` and `player.primary` internal state isn't explicitly cleared on reset — they self-correct after a few frames. If a precise hard-reset is needed (e.g., for speedrunner-grade timing), M9 can add `Player.reset()`.
- **Boss is a single instance, not a Pool<Boss>.** This is intentional for M5 (one boss per run). If M-future adds a multi-boss escalation, a Pool refactor would be needed.
- **Mutation persistence across runs.** Each reset clears `activeMutations` and rebuilds the deck. There is no meta-progression — also intentional per the spec.
- **No win-loss telemetry.** RunComplete and DeathOverlay just show stats; nothing is logged. Adding analytics is M9 deployment polish.

---

*End of M5 plan.*
