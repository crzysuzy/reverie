# REVERIE M6 — Audio + Remaining Polish Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Close out the polish targets in spec §6 — items 2 (real hit-flash shader), 4 (time-slow on boss phase transitions and player death), 5 (chromatic aberration + vignette tied to HP), 6 (gamepad input), and 7 (positional audio + music + ducking). Ship one music loop, ~20 SFX, a `TimeScale` system, two new screen-space FX, a gamepad input layer, and an acceptance-tuning pass.

**Architecture:** Audio uses Howler.js as the sound engine; a thin `AudioManager` exposes `play(soundId, opts)` and lazy-loads files; a separate `PositionalSFX` helper computes pan from world-x position. A pure `Mixer` module owns the volume-curve and ducking-envelope math (TDD'd). A pure `TimeScale` module owns pulse-window arithmetic (TDD'd) and is queried by `main.ts` between `Time.advance(realDt)` and `loop.tick(scaledDt)`. The chromatic-aberration filter applies to the `world` Container only (so the HUD stays legible); a Graphics-based vignette overlays the `ui` Container. The hit-flash upgrade replaces the tint-based hack with a `ColorReplaceFilter` while preserving the existing `HitFlash.flash(view) / HitFlash.update(dt)` API so call sites don't change. Gamepad input is a separate `Gamepad` polling module that `Input` queries each frame and blends with mouse/keyboard.

**Tech Stack:** PixiJS 8, TypeScript strict, Vitest, Howler.js 2.2.4 (already installed), `pixi-filters` (new — added in M6.5).

**Producer notes (read once, applies throughout):**
- Audio context unlock is automatic via Howler on first user gesture — no special handling needed.
- All sounds are loaded async via Howler; the very first play of a given sound may miss until its file finishes loading. That's acceptable for M6.
- Assets ship at `assets/audio/music/` and `assets/audio/sfx/` (Vite static folder). Imports use the `?url` suffix to get a stable URL string at runtime.
- A curated Freesound URL list is being prepared in parallel — asset acquisition is **out of scope for this plan**. Hook the calls; the user will drop files into `assets/audio/` once the curation finishes.
- `TimeScale` applies dt at the top level (`main.ts`), so every system — cooldowns, particles, projectiles in-flight, the death-overlay open delay — slows together. That's the desired behavior.
- The new `'dying'` sceneState is the bridge between health=0 and the death overlay: it lets the world keep simulating for 250ms in slow-mo before freezing. Without it the time-slow has nothing to play out over.
- `ChromaticAberrationFilter` applies to `world` only. Filters on root or `ui` would break HUD readability and cost more.
- Vignette is a Graphics overlay on `ui` — lighter than a filter and gives finer control over the curve.
- `ColorReplaceFilter` for hit-flash: replaces the entity's body fill color with pure white for 80ms — preserves the existing `HitFlash.trigger/update` API so call sites stay identical.
- Gamepad polls each `update()` call (not `render()`); browsers update gamepad state per RAF, and update() runs per-frame at our fixed-timestep cadence.
- Stretch task M6.8 (gamepad glyph swap) is acceptable to skip — it's the pre-committed cut per spec §9 item #8.

---

## File Structure

**New files:**
- `src/audio/Mixer.ts` — pure volume + ducking-envelope math (TDD)
- `src/audio/AudioManager.ts` — Howler-backed sound registry with `play()` API
- `src/audio/PositionalSFX.ts` — stereo-pan helper (TDD on the pan math)
- `src/util/TimeScale.ts` — pure pulse-window arithmetic (TDD)
- `src/fx/Vignette.ts` — Graphics-based radial dim overlay
- `src/fx/HpToIntensity.ts` — pure HP-to-filter-intensity curve (TDD)
- `src/input/Gamepad.ts` — gamepad polling + axis math
- `tests/audio/Mixer.test.ts`
- `tests/audio/PositionalSFX.test.ts`
- `tests/util/TimeScale.test.ts`
- `tests/fx/HpToIntensity.test.ts`
- `tests/input/Gamepad.test.ts`

**Modified files:**
- `src/main.ts` — multiply dt by `TimeScale.factor()` between `Time.advance` and `loop.tick`
- `src/fx/HitFlash.ts` — replace tint approach with `ColorReplaceFilter`
- `src/input/Input.ts` — add `aimVector()` + blend stick into `movement()`
- `src/entities/Boss.ts` — emit a phase-change signal so GameScene can pulse TimeScale + play SFX
- `src/scenes/GameScene.ts` — audio call sites, filter wiring, vignette, `'dying'` state, gamepad-aware aim
- `src/ui/HUD.ts` — show gamepad-glyph variants if M6.8 ships
- `package.json` — adds `pixi-filters` dependency in M6.5

**Total new TDD tests:** ~22 (Mixer ~6, PositionalSFX ~5, TimeScale ~6, HpToIntensity ~5, Gamepad ~6). Final suite ~178 tests.

---

## Task M6.1 — AudioManager + Mixer scaffolding

Create the audio plumbing first: a pure `Mixer` module (TDD), an `AudioManager` that wraps Howler and exposes `play(soundId, opts)`, and a small global volume API. No call sites change yet — that's M6.2.

**Files:**
- Create: `src/audio/Mixer.ts`
- Create: `tests/audio/Mixer.test.ts`
- Create: `src/audio/AudioManager.ts`

- [ ] **Step 1: Add failing Mixer tests**

Create `tests/audio/Mixer.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { linearToGain, applyDuckingEnvelope, masterMix } from '../../src/audio/Mixer';

describe('linearToGain', () => {
  it('returns 0 at slider=0', () => {
    expect(linearToGain(0)).toBe(0);
  });
  it('returns 1 at slider=1', () => {
    expect(linearToGain(1)).toBeCloseTo(1);
  });
  it('is monotonic increasing in [0,1]', () => {
    const a = linearToGain(0.25);
    const b = linearToGain(0.5);
    const c = linearToGain(0.75);
    expect(b).toBeGreaterThan(a);
    expect(c).toBeGreaterThan(b);
  });
  it('clamps below 0 to 0 and above 1 to 1', () => {
    expect(linearToGain(-0.5)).toBe(0);
    expect(linearToGain(2)).toBeCloseTo(1);
  });
});

describe('applyDuckingEnvelope', () => {
  it('returns 1.0 (no duck) outside the duck window', () => {
    expect(applyDuckingEnvelope(0, 0.2, 0.4)).toBeCloseTo(1);
    expect(applyDuckingEnvelope(1.0, 0.2, 0.4)).toBeCloseTo(1);
  });
  it('returns the duck floor (e.g. 0.4) at midpoint of the duck window', () => {
    expect(applyDuckingEnvelope(0.1, 0.2, 0.4)).toBeCloseTo(0.4, 1);
  });
  it('ramps back to 1 as the window expires', () => {
    const start = applyDuckingEnvelope(0.0, 0.2, 0.4);
    const mid = applyDuckingEnvelope(0.1, 0.2, 0.4);
    const end = applyDuckingEnvelope(0.19, 0.2, 0.4);
    expect(start).toBeCloseTo(0.4, 1);
    expect(mid).toBeCloseTo(0.4, 1);
    expect(end).toBeGreaterThan(mid);
  });
});

describe('masterMix', () => {
  it('multiplies master × channel × per-sound', () => {
    expect(masterMix(1.0, 1.0, 1.0)).toBeCloseTo(1);
    expect(masterMix(0.5, 0.5, 1.0)).toBeCloseTo(0.25);
    expect(masterMix(0.8, 0.5, 0.5)).toBeCloseTo(0.2);
  });
  it('clamps the result to [0,1]', () => {
    expect(masterMix(2, 2, 2)).toBe(1);
    expect(masterMix(-1, 1, 1)).toBe(0);
  });
});
```

- [ ] **Step 2: Run, verify ~13 new failures**

Run: `npx vitest run tests/audio/Mixer.test.ts`
Expected: ~13 failures (module not found).

- [ ] **Step 3: Implement Mixer**

Create `src/audio/Mixer.ts`:
```ts
/**
 * Pure audio mixing math. No Howler/Audio dependency — purely numeric.
 * Tested in tests/audio/Mixer.test.ts.
 */

/** Linear 0..1 slider → gain factor. We treat slider as gain directly (squareless),
 * clamped. A future perceptual curve (e.g. equal-power) can land here without
 * changing call sites. */
export function linearToGain(slider: number): number {
  if (slider <= 0) return 0;
  if (slider >= 1) return 1;
  return slider;
}

/**
 * Returns a 0..1 gain envelope for a "duck" — momentary volume drop after an impact.
 * `elapsed` is seconds since the duck started; `duration` is the duck window in seconds;
 * `floor` is the volume at the trough (e.g. 0.4 = duck to 40% volume).
 *
 * Envelope shape: instant drop to `floor`, then linear ramp back to 1.0 over `duration`.
 * After `duration`, returns 1.0.
 */
export function applyDuckingEnvelope(
  elapsed: number,
  duration: number,
  floor: number,
): number {
  if (elapsed < 0 || elapsed >= duration) return 1;
  // Linear ramp from floor (at t=0) back to 1 (at t=duration).
  const t = elapsed / duration;
  return floor + (1 - floor) * t;
}

/** master × channel × per-sound, clamped to [0,1]. */
export function masterMix(master: number, channel: number, perSound: number): number {
  const product = master * channel * perSound;
  if (product <= 0) return 0;
  if (product >= 1) return 1;
  return product;
}
```

- [ ] **Step 4: Run Mixer tests, full suite**

Run: `npx vitest run tests/audio/Mixer.test.ts`
Expected: 13 passing.

Run: `npm test`
Expected: 169 passing (156 + 13).

- [ ] **Step 5: Implement AudioManager**

Create `src/audio/AudioManager.ts`:
```ts
import { Howl } from 'howler';
import { masterMix } from './Mixer';

export type Channel = 'sfx' | 'music';

export interface PlayOptions {
  /** Per-sound volume multiplier in [0,1]. Defaults to 1. */
  volume?: number;
  /** Stereo pan in [-1, +1]. Defaults to 0 (center). */
  pan?: number;
  /** Loop the sound. Defaults to false. */
  loop?: boolean;
}

interface Registered {
  url: string;
  channel: Channel;
  howl: Howl;
}

/**
 * Thin Howler wrapper. Sounds are registered once at startup (`register`)
 * and triggered by id (`play`). Lazy-loaded — Howler streams files on first play,
 * so the first play of any given sound may miss until the file is in cache.
 *
 * No global singletons here aside from the export. Tests do not exercise this
 * class directly — Howler isn't easily testable in jsdom — but the math it
 * delegates to (`Mixer`) is TDD'd separately.
 */
export class AudioManager {
  private sounds = new Map<string, Registered>();
  /** Active long-lived Howl instances we may need to control later (e.g. music). */
  private active = new Map<string, number>();
  master = 1.0;
  sfxVolume = 1.0;
  musicVolume = 0.6;
  /** Set by the ducking system; multiplied into music volume only. */
  duckFactor = 1.0;

  register(id: string, url: string, channel: Channel): void {
    if (this.sounds.has(id)) return;
    const howl = new Howl({ src: [url], html5: false, preload: true });
    this.sounds.set(id, { url, channel, howl });
  }

  /** Returns the Howler sound-instance id for chaining (e.g. for music). */
  play(id: string, opts: PlayOptions = {}): number | null {
    const reg = this.sounds.get(id);
    if (!reg) {
      // Quietly skip unknown sounds in production; surface in dev only.
      if (import.meta.env?.DEV) {
        console.warn(`[AudioManager] Unknown sound id: ${id}`);
      }
      return null;
    }
    const channelVol = reg.channel === 'music' ? this.musicVolume * this.duckFactor : this.sfxVolume;
    const vol = masterMix(this.master, channelVol, opts.volume ?? 1);
    const soundId = reg.howl.play();
    reg.howl.volume(vol, soundId);
    if (opts.pan !== undefined) {
      reg.howl.stereo(opts.pan, soundId);
    }
    if (opts.loop) {
      reg.howl.loop(true, soundId);
    }
    this.active.set(id, soundId);
    return soundId;
  }

  /** Stop a sound (or the most recent instance of it). */
  stop(id: string): void {
    const reg = this.sounds.get(id);
    if (!reg) return;
    const soundId = this.active.get(id);
    if (soundId !== undefined) reg.howl.stop(soundId);
    else reg.howl.stop();
    this.active.delete(id);
  }

  /** Set the duck factor (multiplied into music volume each tick). Called by AudioManager owner. */
  setDuckFactor(f: number): void {
    this.duckFactor = f;
    // Re-apply to any currently-playing music instances.
    for (const [id, reg] of this.sounds.entries()) {
      if (reg.channel !== 'music') continue;
      const soundId = this.active.get(id);
      if (soundId === undefined) continue;
      const vol = masterMix(this.master, this.musicVolume * this.duckFactor, 1);
      reg.howl.volume(vol, soundId);
    }
  }
}

/** Process-wide singleton. */
export const Audio = new AudioManager();
```

- [ ] **Step 6: Verify**
- `npx tsc --noEmit` clean (zero output)
- `npm test` — 169 passing
- `npm run lint` silent

- [ ] **Step 7: Commit**

```bash
git add src/audio/Mixer.ts src/audio/AudioManager.ts tests/audio/Mixer.test.ts
git commit -m "feat(audio): AudioManager + pure Mixer math (Howler-backed, TDD on mixer)"
```

**Playtest checkpoint:** no audible change — AudioManager exists but no call sites use it yet. `npm run dev` still runs identically. The next task wires actual play() calls.

---

## Task M6.2 — SFX wiring across the game

Hook `Audio.play(soundId)` calls into every meaningful gameplay event. Each call site is a 1-2 line edit. We pass full sound IDs (`'cast'`, `'hit-light'`, etc.) — actual asset URLs are wired via `Audio.register()` in `enter()`.

This task uses the SFX manifest below. If a file isn't on disk yet, the call still no-ops gracefully (AudioManager warns in dev). The user is curating the Freesound URLs in parallel — when the files arrive, drop them into `assets/audio/sfx/` and the calls light up.

**SFX manifest (20 sounds):**

| id | trigger | volume | channel |
|---|---|---|---|
| `cast` | LMB fires a shot | 0.6 | sfx |
| `hit-light` | player projectile hits an enemy (non-kill) | 0.5 | sfx |
| `hit-heavy` | enemy projectile or boss melee hits the player | 0.8 | sfx |
| `enemy-death` | any enemy dies (Husk/Mote/Splinter/Effigy/Echo) | 0.6 | sfx |
| `player-hurt` | player took damage (not dodged) | 0.7 | sfx |
| `dodge` | Space pressed and Dodge.trigger fired | 0.5 | sfx |
| `essence-absorb` | essence picked up by player | 0.4 | sfx |
| `threshold-chime` | essenceTracker triggers picker open | 0.7 | sfx |
| `mutation-offering-open` | MutationPicker opens | 0.6 | sfx |
| `mutation-pick` | MutationPicker.update returns a picked id | 0.7 | sfx |
| `boss-spawn` | boss spawns | 1.0 | sfx |
| `boss-phase-change` | boss phase transitions awakening→reaching or reaching→unraveling | 1.0 | sfx |
| `boss-death` | boss dies | 1.0 | sfx |
| `win` | RunComplete overlay opens | 0.8 | sfx |
| `lose` | DeathOverlay opens | 0.8 | sfx |
| `ui-hover` | MutationPicker card hover (M6.8 wiring only) | 0.4 | sfx |
| `ui-click` | Play Again clicked, MutationPicker click | 0.5 | sfx |
| `step-1`, `step-2`, `step-3` | footstep variants (post-M6 wiring — register now, no call site this milestone) | 0.3 | sfx |

**Files:**
- Modify: `src/scenes/GameScene.ts`
- Modify: `src/abilities/PrimaryCast.ts` *(none — we call from GameScene's fireProjectile)*
- Modify: `src/entities/Player.ts` — emit a sound on dodge and on damage

- [ ] **Step 1: Register all SFX in GameScene.enter()**

Read `src/scenes/GameScene.ts`. Add the AudioManager import at the top, near other imports:
```ts
import { Audio } from '../audio/AudioManager';
```

In `enter()`, after `window.addEventListener('resize', ...)`, register every SFX:
```ts
    // Audio registry. Files are lazy-loaded by Howler on first play.
    Audio.register('cast', '/assets/audio/sfx/cast.mp3', 'sfx');
    Audio.register('hit-light', '/assets/audio/sfx/hit-light.mp3', 'sfx');
    Audio.register('hit-heavy', '/assets/audio/sfx/hit-heavy.mp3', 'sfx');
    Audio.register('enemy-death', '/assets/audio/sfx/enemy-death.mp3', 'sfx');
    Audio.register('player-hurt', '/assets/audio/sfx/player-hurt.mp3', 'sfx');
    Audio.register('dodge', '/assets/audio/sfx/dodge.mp3', 'sfx');
    Audio.register('essence-absorb', '/assets/audio/sfx/essence-absorb.mp3', 'sfx');
    Audio.register('threshold-chime', '/assets/audio/sfx/threshold-chime.mp3', 'sfx');
    Audio.register('mutation-offering-open', '/assets/audio/sfx/mutation-offering-open.mp3', 'sfx');
    Audio.register('mutation-pick', '/assets/audio/sfx/mutation-pick.mp3', 'sfx');
    Audio.register('boss-spawn', '/assets/audio/sfx/boss-spawn.mp3', 'sfx');
    Audio.register('boss-phase-change', '/assets/audio/sfx/boss-phase-change.mp3', 'sfx');
    Audio.register('boss-death', '/assets/audio/sfx/boss-death.mp3', 'sfx');
    Audio.register('win', '/assets/audio/sfx/win.mp3', 'sfx');
    Audio.register('lose', '/assets/audio/sfx/lose.mp3', 'sfx');
    Audio.register('ui-hover', '/assets/audio/sfx/ui-hover.mp3', 'sfx');
    Audio.register('ui-click', '/assets/audio/sfx/ui-click.mp3', 'sfx');
    Audio.register('step-1', '/assets/audio/sfx/step-1.mp3', 'sfx');
    Audio.register('step-2', '/assets/audio/sfx/step-2.mp3', 'sfx');
    Audio.register('step-3', '/assets/audio/sfx/step-3.mp3', 'sfx');
```

(Music registration lands in M6.3.)

- [ ] **Step 2: Wire `cast` SFX**

In `src/scenes/GameScene.ts`, find `fireProjectile()`. After `if (!result) return;` (the line that aborts when cast was on cooldown), add a cast SFX:
```ts
    Audio.play('cast', { volume: 0.6 });
```

So the block reads:
```ts
  private fireProjectile(): void {
    const target = this.screenToWorld(Input.mousePos().x, Input.mousePos().y);
    const result = this.player.primary.tryCast(this.player.pos, target, this.currentPlan);
    if (!result) return;
    Audio.play('cast', { volume: 0.6 });
    // ... existing cfg + for-loop unchanged
```

- [ ] **Step 3: Wire `hit-light` + `enemy-death`**

In `handleProjectileHits`, in the `onHit` callback (right after `HitFlash.flash(enemyRef.view);`), add:
```ts
          Audio.play('hit-light', { volume: 0.5 });
```

In the `onKill` callback in the same method, after `this.enemiesKilled++;`, add:
```ts
          Audio.play('enemy-death', { volume: 0.6 });
```

- [ ] **Step 4: Wire `hit-heavy` on player damage + `player-hurt` confirmation**

Read `src/entities/Player.ts`. Add the Audio import at the top:
```ts
import { Audio } from '../audio/AudioManager';
```

In the `damage()` method, after the `this.hitInvulnTimer = HIT_INVULN_TIME;` line, add a hurt SFX call:
```ts
    Audio.play('player-hurt', { volume: 0.7 });
```

The hit-heavy variant is the *projectile/boss* version — fire it at the call site, not in Player. In `src/scenes/GameScene.ts`, in `handleEnemyProjectileHitsOnPlayer()`, inside the `if (applied)` block (which already calls `this.shake.pulse(8)`), add:
```ts
        Audio.play('hit-heavy', { volume: 0.8 });
```

Similarly in `handleBossHitsOnPlayer()`, inside the existing `if (player.damage(boss.contactDamage))` body, add:
```ts
        Audio.play('hit-heavy', { volume: 0.8 });
```

(Husk/Mote/Splinter/Effigy contact damage uses the lighter `player-hurt` from Player.damage() — boss + projectile contact uses both, which is intended for emphasis.)

- [ ] **Step 5: Wire `dodge` SFX**

Read `src/entities/Player.ts`. In `update(dt)`, find:
```ts
    if (Input.wasPressed('Space')) {
      this.dodge.trigger(Input.movement());
    }
```

Before the `this.dodge.trigger(...)` call, check whether the trigger will actually fire (Dodge has a cooldown). Simplest: read `Dodge.canTrigger()` if it exists; otherwise just play whenever the key is pressed. Inspect `src/abilities/Dodge.ts` first — if it has a public `canTrigger()` use it; otherwise just play on key press (worst case: an inaudible click when the dodge is on cooldown — acceptable).

Replace the block with:
```ts
    if (Input.wasPressed('Space')) {
      if (this.dodge.trigger(Input.movement())) {
        Audio.play('dodge', { volume: 0.5 });
      }
    }
```

If `Dodge.trigger()` returns `void`, change it to return `boolean` (true on success, false if on cooldown). Inspect Dodge.ts; if void-returning, edit it minimally:
- Find the line that starts the dash (e.g. `this.cooldownTimer = ...`) and ensure the method returns `true` after, `false` if it bailed due to cooldown.

If editing Dodge feels risky for this milestone, fall back to: always play (cooldown gating is cosmetic at this layer).

- [ ] **Step 6: Wire `essence-absorb` + `threshold-chime`**

In `src/scenes/GameScene.ts`, in `handleEssenceAbsorption()`, inside the `for` loop, after `essence.despawn();` add:
```ts
      Audio.play('essence-absorb', { volume: 0.4 });
```

In the same loop, replace the existing block:
```ts
      if (triggered && !this.mutationDeck.isEmpty()) {
        this.openPicker();
      }
```

with:
```ts
      if (triggered && !this.mutationDeck.isEmpty()) {
        Audio.play('threshold-chime', { volume: 0.7 });
        this.openPicker();
      }
```

- [ ] **Step 7: Wire `mutation-offering-open` + `mutation-pick`**

In `src/scenes/GameScene.ts`, in `openPicker()`, after the existing `this.picker.open(...)` call, add:
```ts
    Audio.play('mutation-offering-open', { volume: 0.6 });
```

In `update(dt)`, find the picker handler:
```ts
    if (this.sceneState === 'picking') {
      const pickedId = this.picker.update();
      if (pickedId) {
        const m = ALL_MUTATIONS.find((x) => x.id === pickedId)!;
        this.applyMutation(m);
        this.picker.close();
        this.sceneState = 'playing';
      }
      return;
    }
```

Insert the SFX right after `this.applyMutation(m);`:
```ts
      if (pickedId) {
        const m = ALL_MUTATIONS.find((x) => x.id === pickedId)!;
        this.applyMutation(m);
        Audio.play('mutation-pick', { volume: 0.7 });
        this.picker.close();
        this.sceneState = 'playing';
      }
```

- [ ] **Step 8: Wire `boss-spawn` + `boss-death`**

In `src/scenes/GameScene.ts`, in `spawnBoss()`, after `this.bossLayer.addChild(b.view);`, add:
```ts
    Audio.play('boss-spawn', { volume: 1.0 });
```

In `handleProjectileHitsOnBoss()`, in the `onKill` callback, after `boss.despawn();` and BEFORE `this.sceneState = 'won';`, add:
```ts
          Audio.play('boss-death', { volume: 1.0 });
```

(`boss-phase-change` is wired in M6.4 alongside the time-slow pulse — they share the same trigger.)

- [ ] **Step 9: Wire `win` + `lose`**

In `src/scenes/GameScene.ts`, in `update(dt)`, find the 'won' branch:
```ts
    if (this.sceneState === 'won') {
      if (!this.runComplete.container.visible) {
        this.runComplete.open(
          this.runTime,
          this.enemiesKilled,
          this.activeMutations.map((m) => m.color),
          window.innerWidth,
          window.innerHeight,
        );
      }
```

Insert the SFX *inside* the `if (!visible)` block (so it fires once on open, not every frame):
```ts
    if (this.sceneState === 'won') {
      if (!this.runComplete.container.visible) {
        this.runComplete.open(
          this.runTime,
          this.enemiesKilled,
          this.activeMutations.map((m) => m.color),
          window.innerWidth,
          window.innerHeight,
        );
        Audio.play('win', { volume: 0.8 });
      }
```

In the player-death block at the top of `update(dt)`, find:
```ts
    if (this.player.health.isDead()) {
      if (this.sceneState !== 'dead') {
        this.sceneState = 'dead';
        this.deathOverlay.open(window.innerWidth, window.innerHeight);
      }
```

Insert the lose SFX inside the `if (sceneState !== 'dead')` block (NOTE: this entire block is going to be refactored in M6.4 to introduce the `'dying'` intermediate state — the `lose` SFX will move to the dying→dead transition then. For now, place it here):
```ts
      if (this.sceneState !== 'dead') {
        this.sceneState = 'dead';
        this.deathOverlay.open(window.innerWidth, window.innerHeight);
        Audio.play('lose', { volume: 0.8 });
      }
```

- [ ] **Step 10: Wire `ui-click` on overlay buttons**

In `src/scenes/GameScene.ts`, find the two Play Again handlers. In `update(dt)`'s 'won' branch:
```ts
      if (this.runComplete.update()) {
        this.reset();
      }
```

Replace with:
```ts
      if (this.runComplete.update()) {
        Audio.play('ui-click', { volume: 0.5 });
        this.reset();
      }
```

In the death-overlay block:
```ts
      if (this.deathOverlay.update()) {
        this.reset();
      }
```

Replace with:
```ts
      if (this.deathOverlay.update()) {
        Audio.play('ui-click', { volume: 0.5 });
        this.reset();
      }
```

(`ui-hover` is intentionally NOT wired here — the MutationPicker UI doesn't currently expose a per-card hover event. If we want it, refactor MutationPicker to emit hover; deferring to M6.8 if there's bandwidth.)

- [ ] **Step 11: Verify**
- `npx tsc --noEmit` clean
- `npm test` — 169 passing (no new tests this task)
- `npm run lint` silent

- [ ] **Step 12: Commit**

```bash
git add src/scenes/GameScene.ts src/entities/Player.ts
git commit -m "feat(audio): wire 17 SFX call sites (silent until assets land — Howler no-ops on missing)"
```

**Playtest checkpoint:** with no audio files on disk, the game behaves identically — Howler logs failures silently (or warnings in dev). Drop a single placeholder MP3 at `public/assets/audio/sfx/cast.mp3` and you'll hear it on every LMB shot. This validates the wiring end-to-end before all 20 files arrive.

---

## Task M6.3 — Positional SFX panning + music loop + ducking

Add stereo pan to combat SFX based on world-x relative to the player; play a music loop on scene enter; duck the music 40% on `hit-heavy` / `boss-phase-change`. Pure pan + ducking math is TDD'd; the wiring is a single edit to combat SFX call sites + new music registration.

**Files:**
- Create: `src/audio/PositionalSFX.ts`
- Create: `tests/audio/PositionalSFX.test.ts`
- Modify: `src/audio/AudioManager.ts` — add a `tickDuck(dt)` method
- Modify: `src/scenes/GameScene.ts` — register music, start loop, duck on impacts, pan combat SFX

- [ ] **Step 1: Add failing PositionalSFX tests**

Create `tests/audio/PositionalSFX.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { panFromOffset } from '../../src/audio/PositionalSFX';

describe('panFromOffset', () => {
  it('returns 0 when worldX equals playerX', () => {
    expect(panFromOffset(100, 100, 400)).toBe(0);
  });
  it('returns -1 when offset is a full half-width to the left', () => {
    expect(panFromOffset(0, 400, 400)).toBeCloseTo(-1);
  });
  it('returns +1 when offset is a full half-width to the right', () => {
    expect(panFromOffset(800, 400, 400)).toBeCloseTo(1);
  });
  it('clamps beyond the half-width range', () => {
    expect(panFromOffset(-1000, 400, 400)).toBe(-1);
    expect(panFromOffset(2000, 400, 400)).toBe(1);
  });
  it('is linear at the half-way point', () => {
    expect(panFromOffset(200, 400, 400)).toBeCloseTo(-0.5);
    expect(panFromOffset(600, 400, 400)).toBeCloseTo(0.5);
  });
});
```

- [ ] **Step 2: Run, verify ~5 new failures**

Run: `npx vitest run tests/audio/PositionalSFX.test.ts`
Expected: 5 failures (module not found).

- [ ] **Step 3: Implement PositionalSFX**

Create `src/audio/PositionalSFX.ts`:
```ts
import { Audio, PlayOptions } from './AudioManager';

/**
 * Stereo pan in [-1, +1] from a horizontal world offset.
 * A worldX exactly `halfWidth` to the right of playerX returns +1 (full right);
 * `halfWidth` to the left returns -1; equal returns 0.
 * Beyond ±halfWidth, clamps.
 */
export function panFromOffset(worldX: number, playerX: number, halfWidth: number): number {
  if (halfWidth <= 0) return 0;
  const delta = worldX - playerX;
  const raw = delta / halfWidth;
  if (raw <= -1) return -1;
  if (raw >= 1) return 1;
  return raw;
}

/**
 * Play a sound panned by its world-x relative to the player.
 * Wraps AudioManager.play(); a thin convenience.
 */
export function playPositional(
  id: string,
  worldX: number,
  playerX: number,
  halfWidth: number,
  opts: PlayOptions = {},
): void {
  Audio.play(id, { ...opts, pan: panFromOffset(worldX, playerX, halfWidth) });
}
```

- [ ] **Step 4: Run PositionalSFX tests + full suite**

Run: `npx vitest run tests/audio/PositionalSFX.test.ts`
Expected: 5 passing.

Run: `npm test`
Expected: 174 passing (169 + 5).

- [ ] **Step 5: Add ducking management to AudioManager**

The ducking factor needs to decay each frame. Add a `tickDuck(dt)` method that walks the envelope. Read `src/audio/AudioManager.ts`. Add two new fields after `duckFactor = 1.0;`:
```ts
  private duckActive = false;
  private duckElapsed = 0;
  private duckDuration = 0.2;
  private duckFloor = 0.4;
```

Add a method (place it after `setDuckFactor`):
```ts
  /** Trigger a duck — momentary music dip. Replaces any in-flight duck. */
  triggerDuck(duration = 0.2, floor = 0.4): void {
    this.duckActive = true;
    this.duckElapsed = 0;
    this.duckDuration = duration;
    this.duckFloor = floor;
  }

  /** Advance the ducking envelope by `dt` seconds. Call once per frame. */
  tickDuck(dt: number): void {
    if (!this.duckActive) return;
    this.duckElapsed += dt;
    if (this.duckElapsed >= this.duckDuration) {
      this.duckActive = false;
      this.setDuckFactor(1);
      return;
    }
    // Linear ramp from floor → 1.0 over duration.
    const t = this.duckElapsed / this.duckDuration;
    const factor = this.duckFloor + (1 - this.duckFloor) * t;
    this.setDuckFactor(factor);
  }
```

NOTE: this duplicates the math from `Mixer.applyDuckingEnvelope` for runtime efficiency (avoids the function-call indirection per frame). Mixer's version remains the canonical reference + TDD anchor. If the curve changes (e.g. exponential instead of linear), update both.

- [ ] **Step 6: Register music + start loop in GameScene.enter()**

In `src/scenes/GameScene.ts`, in `enter()`, after the existing SFX `Audio.register` calls, register the music track:
```ts
    Audio.register('music-main', '/assets/audio/music/main-loop.mp3', 'music');
    Audio.play('music-main', { loop: true, volume: 1.0 });
```

- [ ] **Step 7: Tick ducking each frame**

In `src/scenes/GameScene.ts`, in `update(dt)`, add a single line near the top — right after the player-dead/picking/won early returns and after `this.runTime += dt;`. Place it next to the other `_.update(dt)` calls:
```ts
    Audio.tickDuck(dt);
```

A safe placement is right after `HitFlash.update(dt);` near the top of the body of `update(dt)` (after early-return guards). The duck envelope progresses while gameplay runs and freezes correctly during picker/won/dead states.

- [ ] **Step 8: Trigger duck on hit-heavy + boss-phase-change**

In `handleEnemyProjectileHitsOnPlayer()` and `handleBossHitsOnPlayer()`, beside the existing `Audio.play('hit-heavy', ...)` calls (added in M6.2), add:
```ts
        Audio.triggerDuck(0.2, 0.4);
```

(M6.4 will add the same call beside the boss-phase-change SFX trigger.)

- [ ] **Step 9: Pan combat SFX by world position**

We want enemy-death and hit-light to pan based on the enemy's position; cast (from the player) stays center. Update the calls added in M6.2.

Add an import at the top of `src/scenes/GameScene.ts`:
```ts
import { panFromOffset } from '../audio/PositionalSFX';
```

In `handleProjectileHits`, replace the `onHit` SFX call:
```ts
          Audio.play('hit-light', { volume: 0.5 });
```

with:
```ts
          Audio.play('hit-light', {
            volume: 0.5,
            pan: panFromOffset(enemyRef.pos.x, this.player.pos.x, window.innerWidth / 2),
          });
```

And the `onKill` SFX:
```ts
          Audio.play('enemy-death', { volume: 0.6 });
```

with:
```ts
          Audio.play('enemy-death', {
            volume: 0.6,
            pan: panFromOffset(enemyRef.pos.x, this.player.pos.x, window.innerWidth / 2),
          });
```

`hit-heavy` and `player-hurt` stay center (they happen at the player's location).

- [ ] **Step 10: Verify**
- `npx tsc --noEmit` clean
- `npm test` — 174 passing
- `npm run lint` silent

- [ ] **Step 11: Commit**

```bash
git add src/audio/PositionalSFX.ts tests/audio/PositionalSFX.test.ts src/audio/AudioManager.ts src/scenes/GameScene.ts
git commit -m "feat(audio): positional pan on combat SFX + music loop + impact ducking (40% / 200ms)"
```

**Playtest checkpoint:** with the music file on disk at `public/assets/audio/music/main-loop.mp3`, you hear a continuous loop. Enemies to the left pan their hit/death SFX left; right pans right. Take a heavy hit — music dips 40% for 200ms then ramps back.

---

## Task M6.4 — TimeScale system + `'dying'` intermediate state + boss-phase-transition slow

Add a pure `TimeScale` module that supports `pulse(scale, durationSec)` (start a slow window) and `factor()` (current multiplier). Wire it at the `main.ts` level so all game dt flows through it. Trigger pulses on boss phase change and on player death. Introduce a `'dying'` sceneState that lets the world simulate at 0.3× speed for 250ms before the death overlay opens.

**Files:**
- Create: `src/util/TimeScale.ts`
- Create: `tests/util/TimeScale.test.ts`
- Modify: `src/main.ts`
- Modify: `src/entities/Boss.ts` — expose a `phaseChangedThisTick` flag
- Modify: `src/scenes/GameScene.ts` — detect phase change, trigger pulse + SFX; refactor death flow into `'playing' → 'dying' → 'dead'`

- [ ] **Step 1: Add failing TimeScale tests**

Create `tests/util/TimeScale.test.ts`:
```ts
import { describe, it, expect, beforeEach } from 'vitest';
import { TimeScale } from '../../src/util/TimeScale';

describe('TimeScale', () => {
  beforeEach(() => TimeScale.reset());

  it('returns factor 1.0 with no active pulse', () => {
    expect(TimeScale.factor()).toBeCloseTo(1);
  });

  it('returns pulse scale while active', () => {
    TimeScale.pulse(0.3, 0.25);
    expect(TimeScale.factor()).toBeCloseTo(0.3);
  });

  it('returns 1.0 after the pulse window expires', () => {
    TimeScale.pulse(0.3, 0.25);
    TimeScale.tick(0.3); // advance past the 0.25s window
    expect(TimeScale.factor()).toBeCloseTo(1);
  });

  it('returns 1.0 if asked for factor mid-window after tick advances past', () => {
    TimeScale.pulse(0.3, 0.25);
    TimeScale.tick(0.1); // still in window
    expect(TimeScale.factor()).toBeCloseTo(0.3);
    TimeScale.tick(0.2); // total elapsed 0.3 — past 0.25 window
    expect(TimeScale.factor()).toBeCloseTo(1);
  });

  it('replaces in-flight pulse on a new pulse call', () => {
    TimeScale.pulse(0.5, 0.4);
    TimeScale.tick(0.2);
    // 0.2 elapsed of 0.4 — still active.
    TimeScale.pulse(0.1, 1.0); // new pulse, slower + longer
    expect(TimeScale.factor()).toBeCloseTo(0.1);
    TimeScale.tick(0.5);
    // 0.5 elapsed of new 1.0 — still active.
    expect(TimeScale.factor()).toBeCloseTo(0.1);
  });

  it('reset() clears any pulse', () => {
    TimeScale.pulse(0.3, 0.25);
    TimeScale.reset();
    expect(TimeScale.factor()).toBeCloseTo(1);
  });
});
```

- [ ] **Step 2: Run, verify ~6 new failures**

Run: `npx vitest run tests/util/TimeScale.test.ts`
Expected: 6 failures (module not found).

- [ ] **Step 3: Implement TimeScale**

Create `src/util/TimeScale.ts`:
```ts
/**
 * Pulse-based time scaling. `pulse(scale, durationSec)` starts a slow-mo
 * window; `factor()` returns the current multiplier (defaults to 1.0). The
 * pulse window decays via `tick(dt)`. Multiple in-flight pulses don't stack —
 * a new pulse replaces any active one.
 *
 * Used by main.ts: dt = Time.advance(realDt) * TimeScale.factor();
 * Tested as pure math.
 */
class TimeScaleManager {
  private pulseScale = 1;
  private pulseRemaining = 0;

  /** Begin (or restart) a slow-mo window. */
  pulse(scale: number, durationSec: number): void {
    this.pulseScale = scale;
    this.pulseRemaining = durationSec;
  }

  /** Current multiplier (1 = real time). */
  factor(): number {
    return this.pulseRemaining > 0 ? this.pulseScale : 1;
  }

  /** Advance the pulse window by `dt` seconds. Call once per frame, regardless of pulse. */
  tick(dt: number): void {
    if (this.pulseRemaining <= 0) return;
    this.pulseRemaining -= dt;
    if (this.pulseRemaining <= 0) {
      this.pulseRemaining = 0;
      this.pulseScale = 1;
    }
  }

  /** Cancel any in-flight pulse. Used by tests and by GameScene.reset(). */
  reset(): void {
    this.pulseScale = 1;
    this.pulseRemaining = 0;
  }
}

export const TimeScale = new TimeScaleManager();
```

- [ ] **Step 4: Run TimeScale tests + full suite**

Run: `npx vitest run tests/util/TimeScale.test.ts`
Expected: 6 passing.

Run: `npm test`
Expected: 180 passing (174 + 6).

- [ ] **Step 5: Wire TimeScale into main.ts**

Read `src/main.ts`. Find the ticker block:
```ts
  app.ticker.add(() => {
    const now = performance.now();
    const realDt = (now - lastT) / 1000;
    lastT = now;
    const scaledDt = Time.advance(realDt);
    loop.tick(scaledDt);
  });
```

Replace with:
```ts
  app.ticker.add(() => {
    const now = performance.now();
    const realDt = (now - lastT) / 1000;
    lastT = now;
    const timeScaledDt = Time.advance(realDt);
    // Tick pulse against REAL dt so the pulse window decays even if scale is 0.3
    // (otherwise a tiny scaled dt would leave the window open forever).
    TimeScale.tick(realDt);
    const scaledDt = timeScaledDt * TimeScale.factor();
    loop.tick(scaledDt);
  });
```

Add the import:
```ts
import { TimeScale } from './util/TimeScale';
```

(Time.scale stays in place for the mutation-offering slow-mo — that's a separate, longer-lived scale. TimeScale is for instant gameplay pulses. They compose multiplicatively.)

- [ ] **Step 6: Emit a phase-change flag from Boss**

Read `src/entities/Boss.ts`. The Boss already detects phase transitions in `update()` (the `prevPhase` check). Add a public flag the scene can read:

After `summonRequests = 0;` (line ~58):
```ts
  /** True for one tick when the phase changed this update. Reset every tick. */
  phaseChangedThisTick = false;
```

In `update(dt, _playerPos)`, find:
```ts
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
```

Replace with:
```ts
    this.fireRequests = [];
    this.summonRequests = 0;
    this.phaseChangedThisTick = false;

    const prevPhase = this.phase;
    this.phase = phaseForHpFraction(this.health.fraction());
    // Reset attack timer on phase transition so the new phase doesn't fire
    // immediately due to leftover timer.
    if (this.phase !== prevPhase) {
      this.phaseTimer = 0;
      this.summonTimer = 0;
      this.phaseChangedThisTick = true;
    }
```

In `spawn()`, after `this.summonRequests = 0;`, add:
```ts
    this.phaseChangedThisTick = false;
```

- [ ] **Step 7: Detect phase change in GameScene + trigger pulse + boss-phase-change SFX + duck**

Read `src/scenes/GameScene.ts`. Find the boss update block in `update(dt)`:
```ts
    if (this.boss && this.boss.active) {
      this.boss.update(dt, this.player.pos);
      // Dispatch boss fire requests as EnemyProjectiles.
      for (const req of this.boss.fireRequests) {
        ...
      }
      // Dispatch boss summon requests by spawning Husks at random angles, 800px from player.
      for (let i = 0; i < this.boss.summonRequests; i++) {
        ...
      }
    }
```

Add a phase-change handler at the END of the `if (this.boss && this.boss.active)` body (after the existing summon-dispatch loop):
```ts
      if (this.boss.phaseChangedThisTick) {
        TimeScale.pulse(0.3, 0.25);
        Audio.play('boss-phase-change', { volume: 1.0 });
        Audio.triggerDuck(0.2, 0.4);
        this.shake.pulse(15);
      }
```

Add the TimeScale import at the top of GameScene.ts:
```ts
import { TimeScale } from '../util/TimeScale';
```

- [ ] **Step 8: Refactor death flow into `'playing' → 'dying' → 'dead'`**

This is the bridge that gives the time-slow on death a window to play out. Read `src/scenes/GameScene.ts`.

8a) Extend the sceneState union:
```ts
  private sceneState: 'playing' | 'picking' | 'won' | 'dying' | 'dead' = 'playing';
```

8b) Add a `dyingTimer` field after `enemiesKilled`:
```ts
  /** Counts down during the 'dying' state — when zero, transition to 'dead' + open overlay. */
  private dyingTimer = 0;
```

8c) Refactor the dead-handler at the top of `update(dt)`. Replace the existing block:
```ts
    if (this.player.health.isDead()) {
      if (this.sceneState !== 'dead') {
        this.sceneState = 'dead';
        this.deathOverlay.open(window.innerWidth, window.innerHeight);
        Audio.play('lose', { volume: 0.8 });
      }
      this.shake.update(dt);
      this.particles.update(dt);
      this.damageNumbers.update(dt);
      HitFlash.update(dt);
      if (this.deathOverlay.update()) {
        Audio.play('ui-click', { volume: 0.5 });
        this.reset();
      }
      return;
    }
```

with this two-phase variant:
```ts
    // Player just died this frame — transition into 'dying' (250ms of slow-mo,
    // world keeps simulating) before opening the death overlay.
    if (this.player.health.isDead() && this.sceneState !== 'dying' && this.sceneState !== 'dead') {
      this.sceneState = 'dying';
      this.dyingTimer = 0.25;
      TimeScale.pulse(0.3, 0.25);
    }

    if (this.sceneState === 'dying') {
      // World continues to run (so projectiles in-flight visually finish, particles
      // play out at slow-mo), but combat/cast/etc. is intentionally still ticking.
      // After 250ms, freeze + open overlay.
      this.dyingTimer -= dt;
      if (this.dyingTimer <= 0) {
        this.sceneState = 'dead';
        this.deathOverlay.open(window.innerWidth, window.innerHeight);
        Audio.play('lose', { volume: 0.8 });
      }
      // FALL THROUGH — let the rest of update() run during the 'dying' window.
    }

    if (this.sceneState === 'dead') {
      this.shake.update(dt);
      this.particles.update(dt);
      this.damageNumbers.update(dt);
      HitFlash.update(dt);
      if (this.deathOverlay.update()) {
        Audio.play('ui-click', { volume: 0.5 });
        this.reset();
      }
      return;
    }
```

NOTE: during `'dying'`, the code falls through to the rest of update(), which means the spawner, enemy AI, projectile updates, etc. all continue — at the 0.3× dt, so visually slow. The player can't move (their `update()` runs but Input movement is still active — that's fine; if the player happens to press WASD during the 250ms they get a slight drift, which reads as "their final move").

8d) Update `reset()` to also clear `dyingTimer` and reset TimeScale. Find the existing `reset()` method. After `this.runTime = 0;` and `this.enemiesKilled = 0;`, add:
```ts
    this.dyingTimer = 0;
    TimeScale.reset();
```

- [ ] **Step 9: Verify**
- `npx tsc --noEmit` clean
- `npm test` — 180 passing
- `npm run lint` silent

- [ ] **Step 10: Commit**

```bash
git add src/util/TimeScale.ts tests/util/TimeScale.test.ts src/main.ts src/entities/Boss.ts src/scenes/GameScene.ts
git commit -m "feat(timescale): pulse system + 'dying' state + 250ms slow-mo on phase change and death"
```

**Playtest checkpoint:** damage the boss to 66% HP — game briefly slows to 0.3× speed for 250ms, screen shakes, the boss-phase-change SFX fires, music ducks 40%. Same at 33%. Die to anything — for 250ms the world plays out in slow-mo (projectiles still in flight visually finish), then the YOU DIED overlay opens.

---

## Task M6.5 — Chromatic aberration + vignette

Install `pixi-filters`. Apply `ChromaticAberrationFilter` to the `world` Container. Add a Graphics-based vignette overlay on `ui`. Drive both intensities from a pure `hpToIntensity(hpFraction)` curve — zero above 50% HP, linear ramp 0→1 from 50% down to 0%.

**Files:**
- Modify: `package.json` (via `npm install pixi-filters`)
- Create: `src/fx/HpToIntensity.ts`
- Create: `tests/fx/HpToIntensity.test.ts`
- Create: `src/fx/Vignette.ts`
- Modify: `src/scenes/GameScene.ts`

- [ ] **Step 1: Install pixi-filters**

```bash
npm install pixi-filters
```

Verify the package was added — `npx tsc --noEmit` should still be clean (no usage yet).

- [ ] **Step 2: Add failing HpToIntensity tests**

Create `tests/fx/HpToIntensity.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { hpToIntensity } from '../../src/fx/HpToIntensity';

describe('hpToIntensity', () => {
  it('returns 0 at full HP', () => {
    expect(hpToIntensity(1.0)).toBeCloseTo(0);
  });
  it('returns 0 at exactly 50% HP', () => {
    expect(hpToIntensity(0.5)).toBeCloseTo(0);
  });
  it('returns 0 above 50% HP', () => {
    expect(hpToIntensity(0.75)).toBeCloseTo(0);
  });
  it('returns 1 at 0% HP', () => {
    expect(hpToIntensity(0)).toBeCloseTo(1);
  });
  it('ramps linearly 0→1 from 50% down to 0%', () => {
    expect(hpToIntensity(0.25)).toBeCloseTo(0.5);
    expect(hpToIntensity(0.1)).toBeCloseTo(0.8);
    expect(hpToIntensity(0.4)).toBeCloseTo(0.2);
  });
  it('clamps below 0 to 1, above 1 to 0', () => {
    expect(hpToIntensity(-0.5)).toBeCloseTo(1);
    expect(hpToIntensity(2)).toBeCloseTo(0);
  });
});
```

- [ ] **Step 3: Run, verify ~6 new failures**

Run: `npx vitest run tests/fx/HpToIntensity.test.ts`
Expected: 6 failures (module not found).

- [ ] **Step 4: Implement HpToIntensity**

Create `src/fx/HpToIntensity.ts`:
```ts
/**
 * Maps a player HP fraction (0..1) to a filter-intensity value (0..1).
 * - Above 50% HP → 0 (no effect).
 * - At 50% HP → 0 (boundary).
 * - From 50% down to 0% → linear ramp 0 → 1.
 *
 * Pure function; tested separately. Used by both chromatic aberration and vignette.
 */
export function hpToIntensity(hpFraction: number): number {
  const clamped = Math.max(0, Math.min(1, hpFraction));
  if (clamped >= 0.5) return 0;
  // Linear: at hp=0.5, return 0; at hp=0, return 1.
  return (0.5 - clamped) / 0.5;
}
```

- [ ] **Step 5: Run HpToIntensity tests + full suite**

Run: `npx vitest run tests/fx/HpToIntensity.test.ts`
Expected: 6 passing.

Run: `npm test`
Expected: 186 passing (180 + 6).

- [ ] **Step 6: Create the Vignette overlay**

Create `src/fx/Vignette.ts`:
```ts
import { Container, Graphics } from 'pixi.js';

/**
 * Graphics-based radial dim overlay. Cheaper than a full-screen shader filter
 * and gives us pixel-perfect control over the curve. Alpha tracks an external
 * intensity (0..1); see HpToIntensity for the source.
 *
 * Strategy: a screen-sized rectangle of stacked concentric circles (poor-man's
 * radial gradient via discrete rings). PixiJS 8 doesn't expose a native radial
 * gradient on Graphics yet; this approximates it with ~12 rings of decreasing
 * alpha from edge to center. Slight banding is acceptable at this intensity.
 */
const RING_COUNT = 12;
const EDGE_ALPHA_MAX = 0.85; // alpha at the corner when intensity = 1
const COLOR = 0x000000;

export class Vignette {
  readonly container = new Container();
  private gfx = new Graphics();
  private intensity = 0;
  private width = 0;
  private height = 0;

  constructor() {
    this.container.addChild(this.gfx);
  }

  /** Resize to the current viewport. Call from scene recenter. */
  resize(width: number, height: number): void {
    this.width = width;
    this.height = height;
    this.redraw();
  }

  /** Set the intensity 0..1. 0 = fully transparent, 1 = full dim at the edges. */
  setIntensity(intensity: number): void {
    const clamped = Math.max(0, Math.min(1, intensity));
    if (clamped === this.intensity) return;
    this.intensity = clamped;
    this.redraw();
  }

  private redraw(): void {
    this.gfx.clear();
    if (this.intensity <= 0 || this.width <= 0 || this.height <= 0) return;

    const cx = this.width / 2;
    const cy = this.height / 2;
    const maxR = Math.hypot(cx, cy);

    // Each ring covers a band; alpha drops from EDGE_ALPHA_MAX*intensity at outer ring
    // to 0 at the innermost. We draw outer-to-inner, painting on top.
    for (let i = 0; i < RING_COUNT; i++) {
      // Outer ring index 0 → r1 = maxR; index RING_COUNT-1 → small inner circle.
      const tOuter = (RING_COUNT - i) / RING_COUNT;
      const r = maxR * tOuter;
      // Alpha curve — quadratic falloff feels closest to a real radial gradient.
      const bandT = i / (RING_COUNT - 1); // 0 at outer, 1 at inner
      const alpha = EDGE_ALPHA_MAX * this.intensity * (1 - bandT) * (1 - bandT);
      if (alpha <= 0) continue;
      this.gfx.circle(cx, cy, r).fill({ color: COLOR, alpha });
    }
  }
}
```

- [ ] **Step 7: Wire ChromaticAberrationFilter + Vignette into GameScene**

Read `src/scenes/GameScene.ts`. Add imports near the top:
```ts
import { ChromaticAberrationFilter } from 'pixi-filters';
import { Vignette } from '../fx/Vignette';
import { hpToIntensity } from '../fx/HpToIntensity';
```

NOTE: if `pixi-filters` exposes ChromaticAberrationFilter under a different name in your version (e.g. `RGBSplitFilter`), update the import. `ChromaticAberrationFilter` is the most common name; verify against `node_modules/pixi-filters/dist/index.d.ts` if needed.

If `ChromaticAberrationFilter` isn't available (e.g. pixi-filters v5 calls it `RGBSplitFilter`), substitute:
```ts
import { RGBSplitFilter as ChromaticAberrationFilter } from 'pixi-filters';
```

Add fields after `private bossLayer = new Container();`:
```ts
  private chromaFilter = new ChromaticAberrationFilter();
  private vignette = new Vignette();
```

In `enter()`, AFTER `this.root.addChild(this.world); this.root.addChild(this.ui);`, attach the filter to world and add vignette to ui:
```ts
    this.world.filters = [this.chromaFilter];
    this.ui.addChild(this.vignette.container);
```

In `recenter()`, after the existing resize calls, add:
```ts
    this.vignette.resize(window.innerWidth, window.innerHeight);
```

In `update(dt)`, near the existing HUD-update block (right before the existing `this.hud.setHpFraction(...)` line), update the filter and vignette intensity each frame:
```ts
    const fxIntensity = hpToIntensity(this.player.health.fraction());
    // ChromaticAberrationFilter: redOffset and greenOffset are points; map intensity 0..1 → 0..6 px.
    const px = fxIntensity * 6;
    this.chromaFilter.redOffset = { x: px, y: 0 };
    this.chromaFilter.greenOffset = { x: -px * 0.5, y: 0 };
    this.vignette.setIntensity(fxIntensity);
```

NOTE: pixi-filters' `ChromaticAberrationFilter` API may differ slightly. If `redOffset`/`greenOffset` aren't the field names, the common alternatives are `red`/`green`/`blue` (each as `{x, y}` Points) or a single `offset` field. Check the imported type — TypeScript errors will tell you what's available. If the filter is a single-axis `RGBSplitFilter`, the API is `red`, `green`, `blue` as `[x, y]` arrays:
```ts
this.chromaFilter.red = [px, 0];
this.chromaFilter.green = [-px * 0.5, 0];
this.chromaFilter.blue = [0, 0];
```

Use whichever the installed version exposes.

In `reset()`, after `this.dyingTimer = 0;`, add:
```ts
    this.chromaFilter.redOffset = { x: 0, y: 0 };
    this.chromaFilter.greenOffset = { x: 0, y: 0 };
    this.vignette.setIntensity(0);
```

(If using the RGBSplitFilter API instead, mirror those calls.)

- [ ] **Step 8: Verify**
- `npx tsc --noEmit` clean (likely needs a tweak to the filter field names — fix per above)
- `npm test` — 186 passing
- `npm run lint` silent

- [ ] **Step 9: Commit**

```bash
git add package.json package-lock.json src/fx/HpToIntensity.ts src/fx/Vignette.ts tests/fx/HpToIntensity.test.ts src/scenes/GameScene.ts
git commit -m "feat(fx): chromatic aberration on world + vignette on ui, both tied to player HP (50→0%)"
```

**Playtest checkpoint:** at full HP, no effect. Take damage to 40% HP — slight chromatic split and dim edges. Push to 10% HP — heavy split and strong vignette. Heal back above 50% — both disappear cleanly.

---

## Task M6.6 — HitFlash shader upgrade

Replace the existing tint-based hit flash (which has a known limitation: clobbers any non-white tint while flashing) with a `ColorReplaceFilter` from pixi-filters. Preserve the existing `HitFlash.flash(view) / HitFlash.update(dt)` API so call sites don't change.

**Files:**
- Modify: `src/fx/HitFlash.ts`

- [ ] **Step 1: Inspect ColorReplaceFilter API**

`pixi-filters` exports `ColorReplaceFilter`. Constructor commonly takes:
- `originalColor`: number or Color (the color to replace — we'll use 0xffffff since our entity bodies are drawn with `.fill(0xffffff)` and tinted on top)
- `newColor`: number (the replacement color — pure white)
- `epsilon`: number (tolerance; 1.0 matches all colors)

For our use: the entity's base body is drawn with `.fill(0xffffff)` then tinted (e.g. `body.tint = 0xc04060`). We want the flash to OVERRIDE that tint and show pure white. The simplest path with ColorReplaceFilter: set `originalColor` to whatever color is currently visible after tinting — but that's dynamic and impractical.

A more robust path: use a `MultiColorReplaceFilter` with the replacement set to white at full epsilon — but that's overkill.

**Cleanest approach:** keep the existing tint-swap behavior (which works), but layer a ColorReplaceFilter on top that replaces 0xffffff (the underlying fill color) with 0xffffff (no-op when off) — and toggle the filter's `enabled` flag for the 80ms window. The visible effect is identical to the current behavior, but using the filter primitive means we can later swap to a more advanced replacement (e.g. additive white) without touching call sites.

For M6, the realistic upgrade is: keep the API; replace the implementation with the filter approach below; verify visually that the flash now reads as a true "flash" against any tinted entity (including post-blend mutation projectiles).

- [ ] **Step 2: Implement the filter-based HitFlash**

Read `src/fx/HitFlash.ts`. Replace its full contents:
```ts
import { Container, Sprite, Graphics } from 'pixi.js';
import { ColorMatrixFilter } from 'pixi.js';

const FLASH_DURATION = 0.08; // seconds — 80ms

// Anything that has the runtime `tint` field. Graphics, Sprite, and Container
// all qualify in PixiJS v8 — the type union mirrors Enemy.view so compound
// enemy views (e.g. Splinter's Container in M3.3) work too.
type Tintable = Container | Sprite | Graphics;

interface Tracked {
  target: Tintable;
  filter: ColorMatrixFilter;
  prevFilters: ReturnType<typeof getFilters>;
  remaining: number;
}

function getFilters(target: Tintable): unknown[] {
  // PixiJS 8: container.filters can be null, a single Filter, or an array.
  if (target.filters == null) return [];
  if (Array.isArray(target.filters)) return [...target.filters];
  return [target.filters];
}

/**
 * Replaces the tint-based flash with a ColorMatrixFilter that ramps to pure white
 * for 80ms then is removed. Uses PixiJS's built-in ColorMatrixFilter (no extra
 * dependency) — its `.brightness(1, false)` + identity tweak gives a true white
 * flash that respects the entity's underlying sprite/graphics.
 *
 * Preserves the existing API (`HitFlash.flash(view)` + `HitFlash.update(dt)`)
 * so all M2-M5 call sites stay unchanged.
 */
class HitFlashManager {
  private tracked: Tracked[] = [];

  flash(target: Tintable): void {
    const existing = this.tracked.find((t) => t.target === target);
    if (existing) {
      existing.remaining = FLASH_DURATION;
      return;
    }
    const filter = new ColorMatrixFilter();
    // Pure white: every pixel → (1, 1, 1, alpha-preserved).
    // ColorMatrix is [r g b a o] per row; this row-set forces R=G=B=1.
    filter.matrix = [
      0, 0, 0, 0, 1,
      0, 0, 0, 0, 1,
      0, 0, 0, 0, 1,
      0, 0, 0, 1, 0,
    ];
    const prevFilters = getFilters(target);
    target.filters = [...prevFilters, filter];
    this.tracked.push({ target, filter, prevFilters, remaining: FLASH_DURATION });
  }

  update(dt: number): void {
    for (let i = this.tracked.length - 1; i >= 0; i--) {
      const t = this.tracked[i]!;
      t.remaining -= dt;
      if (t.remaining <= 0) {
        // Restore previous filter stack exactly.
        t.target.filters = t.prevFilters.length === 0 ? null : (t.prevFilters as never);
        this.tracked.splice(i, 1);
      }
    }
  }
}

export const HitFlash = new HitFlashManager();
```

NOTE: we use PixiJS's built-in `ColorMatrixFilter` (already a peer of `Container`) instead of `pixi-filters` `ColorReplaceFilter` for two reasons:
1. No new dependency surface — `ColorMatrixFilter` ships with pixi.js core.
2. The matrix `[0,0,0,0,1; ...; 0,0,0,1,0]` deterministically produces pure white with preserved alpha — no epsilon tuning, no tint-collision concerns.

If the visual result of the matrix flash doesn't read as "punchy" enough (e.g. too soft against bright sprites), swap to pixi-filters' `ColorReplaceFilter` in a follow-up:
```ts
import { ColorReplaceFilter } from 'pixi-filters';
// const filter = new ColorReplaceFilter(0xffffff, 0xffffff, 1.0);
```

Acceptance for M6.6 is a playtest pass: shoot any enemy, the body flashes pure white for 80ms regardless of its base tint.

- [ ] **Step 3: Verify**
- `npx tsc --noEmit` clean
- `npm test` — 186 passing (HitFlash has no dedicated tests; smoke-tested via playtest)
- `npm run lint` silent

- [ ] **Step 4: Commit**

```bash
git add src/fx/HitFlash.ts
git commit -m "feat(fx): HitFlash uses ColorMatrixFilter instead of tint-swap (preserves API)"
```

**Playtest checkpoint:** shoot Husks, Splinters (which are multi-color), and projectile-blended mutation enemies. Each flashes pure white for 80ms then returns to its original look — no tint clobber, no stuck-white state.

---

## Task M6.7 — Gamepad input (required)

Add `src/input/Gamepad.ts` that polls `navigator.getGamepads()` each frame. Extend `Input` so `Input.movement()` blends WASD + left-stick (last-active wins per axis), and add a new `Input.aimVector()` that returns right-stick direction with a deadzone, falling back to mouse direction when the stick is centered. Map A/cross → Space (dodge); B/circle → also Space (alternative); RT → LMB.

**Files:**
- Create: `src/input/Gamepad.ts`
- Create: `tests/input/Gamepad.test.ts`
- Modify: `src/input/Input.ts`
- Modify: `src/scenes/GameScene.ts` — switch aim to `Input.aimVector()`

- [ ] **Step 1: Add failing Gamepad tests**

Create `tests/input/Gamepad.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { applyDeadzone, blendAxis } from '../../src/input/Gamepad';

describe('applyDeadzone', () => {
  it('returns 0 when |value| < deadzone', () => {
    expect(applyDeadzone(0.1, 0.15)).toBe(0);
    expect(applyDeadzone(-0.1, 0.15)).toBe(0);
    expect(applyDeadzone(0, 0.15)).toBe(0);
  });

  it('returns value at boundary above deadzone', () => {
    // At exactly deadzone, returns 0 (boundary treated as inside).
    expect(applyDeadzone(0.15, 0.15)).toBe(0);
    // Just above — rescaled.
    expect(applyDeadzone(0.16, 0.15)).toBeGreaterThan(0);
    expect(applyDeadzone(0.16, 0.15)).toBeLessThan(0.16);
  });

  it('rescales remaining range to [0,1]', () => {
    // At full input, the result is also full (1).
    expect(applyDeadzone(1, 0.15)).toBeCloseTo(1);
    expect(applyDeadzone(-1, 0.15)).toBeCloseTo(-1);
    // Midpoint between deadzone and 1 should be ~0.5.
    const mid = (0.15 + 1) / 2;
    expect(applyDeadzone(mid, 0.15)).toBeCloseTo(0.5);
  });
});

describe('blendAxis', () => {
  it('returns the keyboard value when stick is zero', () => {
    expect(blendAxis(0.5, 0)).toBe(0.5);
    expect(blendAxis(-1, 0)).toBe(-1);
  });

  it('returns the stick value when keyboard is zero', () => {
    expect(blendAxis(0, 0.7)).toBe(0.7);
    expect(blendAxis(0, -0.5)).toBe(-0.5);
  });

  it('last-active wins when both nonzero (stick wins, treated as more recent)', () => {
    expect(blendAxis(0.5, 0.8)).toBe(0.8);
    expect(blendAxis(-0.5, 0.8)).toBe(0.8);
  });
});
```

- [ ] **Step 2: Run, verify ~9 new failures**

Run: `npx vitest run tests/input/Gamepad.test.ts`
Expected: 9 failures (module not found).

- [ ] **Step 3: Implement Gamepad**

Create `src/input/Gamepad.ts`:
```ts
import { Vec2 } from '../util/Vec2';

const DEADZONE = 0.15;

/**
 * Apply a radial deadzone to a single axis value. Below the deadzone, returns 0.
 * Above, rescales [deadzone, 1] back to [0, 1] (and the negative mirror).
 *
 * Note: the strict-equality boundary at `value === deadzone` returns 0 (inclusive
 * deadzone), so it can never produce a tiny non-zero output at the threshold.
 */
export function applyDeadzone(value: number, deadzone = DEADZONE): number {
  if (Math.abs(value) <= deadzone) return 0;
  const sign = value < 0 ? -1 : 1;
  const scaled = (Math.abs(value) - deadzone) / (1 - deadzone);
  return sign * Math.min(1, scaled);
}

/**
 * Blend keyboard + stick axis values. The non-zero one wins; if both are
 * non-zero, the stick wins (treated as more recent — players who picked up a
 * controller mid-session are now using it).
 */
export function blendAxis(keyboard: number, stick: number): number {
  if (stick !== 0) return stick;
  return keyboard;
}

/** Snapshot of the first connected gamepad's relevant state. */
export interface GamepadSnapshot {
  /** True if a gamepad is currently connected and reporting state. */
  connected: boolean;
  /** Left stick, post-deadzone, in [-1,+1] per axis. y is screen-y (positive = down). */
  leftStick: Vec2;
  /** Right stick, post-deadzone. */
  rightStick: Vec2;
  /** A / cross button (index 0 on standard mapping). */
  buttonA: boolean;
  /** B / circle button (index 1). */
  buttonB: boolean;
  /** Right trigger axis converted to button (index 7, value > 0.5). */
  rightTrigger: boolean;
  /** Start / Options button (index 9). */
  buttonStart: boolean;
  /** Raw id string from the browser — used in M6.8 for glyph detection. */
  id: string;
}

class GamepadManager {
  private snap: GamepadSnapshot = {
    connected: false,
    leftStick: new Vec2(0, 0),
    rightStick: new Vec2(0, 0),
    buttonA: false,
    buttonB: false,
    rightTrigger: false,
    buttonStart: false,
    id: '',
  };

  /** Edge flags — true exactly once per press, cleared on next poll() that observes them released or via wasPressed* methods. */
  private aPressedEdge = false;
  private bPressedEdge = false;
  private startPressedEdge = false;
  private prevA = false;
  private prevB = false;
  private prevStart = false;

  /** Polls the first connected gamepad. Call once per update tick. */
  poll(): void {
    if (typeof navigator === 'undefined' || !navigator.getGamepads) {
      this.snap = { ...this.snap, connected: false };
      return;
    }
    const pads = navigator.getGamepads();
    let active: Gamepad | null = null;
    for (const p of pads) {
      if (p && p.connected) {
        active = p;
        break;
      }
    }
    if (!active) {
      this.snap = { ...this.snap, connected: false };
      this.prevA = this.prevB = this.prevStart = false;
      return;
    }

    const lx = applyDeadzone(active.axes[0] ?? 0);
    const ly = applyDeadzone(active.axes[1] ?? 0);
    const rx = applyDeadzone(active.axes[2] ?? 0);
    const ry = applyDeadzone(active.axes[3] ?? 0);

    const a = active.buttons[0]?.pressed ?? false;
    const b = active.buttons[1]?.pressed ?? false;
    const rt = (active.buttons[7]?.value ?? 0) > 0.5;
    const start = active.buttons[9]?.pressed ?? false;

    // Edge detection — true on press transition.
    if (a && !this.prevA) this.aPressedEdge = true;
    if (b && !this.prevB) this.bPressedEdge = true;
    if (start && !this.prevStart) this.startPressedEdge = true;
    this.prevA = a;
    this.prevB = b;
    this.prevStart = start;

    this.snap = {
      connected: true,
      leftStick: new Vec2(lx, ly),
      rightStick: new Vec2(rx, ry),
      buttonA: a,
      buttonB: b,
      rightTrigger: rt,
      buttonStart: start,
      id: active.id,
    };
  }

  state(): GamepadSnapshot {
    return this.snap;
  }

  /** Consume the A-edge — returns true exactly once per press. */
  wasPressedA(): boolean {
    if (this.aPressedEdge) {
      this.aPressedEdge = false;
      return true;
    }
    return false;
  }

  wasPressedB(): boolean {
    if (this.bPressedEdge) {
      this.bPressedEdge = false;
      return true;
    }
    return false;
  }

  wasPressedStart(): boolean {
    if (this.startPressedEdge) {
      this.startPressedEdge = false;
      return true;
    }
    return false;
  }
}

export const Gamepad = new GamepadManager();
```

- [ ] **Step 4: Run Gamepad tests + full suite**

Run: `npx vitest run tests/input/Gamepad.test.ts`
Expected: 9 passing.

Run: `npm test`
Expected: 195 passing (186 + 9).

- [ ] **Step 5: Integrate Gamepad into Input**

Read `src/input/Input.ts`. Add an import at the top:
```ts
import { Gamepad } from './Gamepad';
import { blendAxis } from './Gamepad';
```

Add a `poll()` method on InputManager (between `reset` and `isDown`):
```ts
  /** Pump per-frame device state. Currently polls gamepad. */
  poll(): void {
    Gamepad.poll();
  }
```

Update `movement()` to blend keyboard + left-stick:
```ts
  movement(): Vec2 {
    let kx = 0;
    let ky = 0;
    if (this.isDown('KeyW') || this.isDown('ArrowUp')) ky -= 1;
    if (this.isDown('KeyS') || this.isDown('ArrowDown')) ky += 1;
    if (this.isDown('KeyA') || this.isDown('ArrowLeft')) kx -= 1;
    if (this.isDown('KeyD') || this.isDown('ArrowRight')) kx += 1;
    // Normalize keyboard direction so diagonals aren't faster.
    if (kx !== 0 || ky !== 0) {
      const len = Math.sqrt(kx * kx + ky * ky);
      kx /= len;
      ky /= len;
    }
    const pad = Gamepad.state();
    const sx = pad.connected ? pad.leftStick.x : 0;
    const sy = pad.connected ? pad.leftStick.y : 0;
    const x = blendAxis(kx, sx);
    const y = blendAxis(ky, sy);
    if (x === 0 && y === 0) return new Vec2(0, 0);
    // Re-normalize the blended vector — stick value is already pre-deadzoned.
    const len = Math.sqrt(x * x + y * y);
    if (len > 1) return new Vec2(x / len, y / len);
    return new Vec2(x, y);
  }
```

Add a new `aimVector(playerScreenPos: Vec2)` method. Returns a normalized direction.
```ts
  /**
   * Returns the player's aim direction as a unit vector.
   * - If right-stick is engaged, returns its direction.
   * - Otherwise, returns the direction from the player's screen position to the mouse.
   *
   * Pass the player's CURRENT screen-space position (camera-follow makes this the screen center).
   */
  aimVector(playerScreenPos: Vec2): Vec2 {
    const pad = Gamepad.state();
    if (pad.connected) {
      const len = Math.hypot(pad.rightStick.x, pad.rightStick.y);
      if (len > 0) {
        return new Vec2(pad.rightStick.x / len, pad.rightStick.y / len);
      }
    }
    // Mouse fallback.
    const m = this.mousePos();
    const dx = m.x - playerScreenPos.x;
    const dy = m.y - playerScreenPos.y;
    const mlen = Math.hypot(dx, dy);
    if (mlen === 0) return new Vec2(1, 0);
    return new Vec2(dx / mlen, dy / mlen);
  }

  /** True if the gamepad is the most-recently-active aim device. Useful for M6.8 glyph swap. */
  gamepadActive(): boolean {
    const pad = Gamepad.state();
    if (!pad.connected) return false;
    return Math.hypot(pad.rightStick.x, pad.rightStick.y) > 0 ||
           Math.hypot(pad.leftStick.x, pad.leftStick.y) > 0 ||
           pad.buttonA || pad.buttonB || pad.rightTrigger;
  }
```

(The InputManager class adds methods; no field changes. Existing call sites that use `Input.movement()` automatically get gamepad blending.)

- [ ] **Step 6: Call Input.poll() from main.ts**

Read `src/main.ts`. Find the ticker block:
```ts
  app.ticker.add(() => {
    const now = performance.now();
    const realDt = (now - lastT) / 1000;
    lastT = now;
    const timeScaledDt = Time.advance(realDt);
    TimeScale.tick(realDt);
    const scaledDt = timeScaledDt * TimeScale.factor();
    loop.tick(scaledDt);
  });
```

Add a poll call at the start of each frame:
```ts
  app.ticker.add(() => {
    Input.poll();
    const now = performance.now();
    const realDt = (now - lastT) / 1000;
    lastT = now;
    const timeScaledDt = Time.advance(realDt);
    TimeScale.tick(realDt);
    const scaledDt = timeScaledDt * TimeScale.factor();
    loop.tick(scaledDt);
  });
```

- [ ] **Step 7: Wire button edges in GameScene and Player**

We want:
- A / cross → equivalent to `Input.wasPressed('Space')` (dodge)
- B / circle → equivalent to `Input.wasPressed('Space')` (dodge, alternate)
- RT → equivalent to `Input.isDown('Mouse0')` (cast)
- Start → equivalent to Esc (pause; pause itself isn't M6 scope, so just register the wasPressed without acting on it for now)

In `src/entities/Player.ts`, find the dodge trigger:
```ts
    if (Input.wasPressed('Space')) {
      if (this.dodge.trigger(Input.movement())) {
        Audio.play('dodge', { volume: 0.5 });
      }
    }
```

Replace with:
```ts
    if (Input.wasPressed('Space') || Gamepad.wasPressedA() || Gamepad.wasPressedB()) {
      if (this.dodge.trigger(Input.movement())) {
        Audio.play('dodge', { volume: 0.5 });
      }
    }
```

Add the Gamepad import at the top of Player.ts:
```ts
import { Gamepad } from '../input/Gamepad';
```

In `src/scenes/GameScene.ts`, find the cast line in `update(dt)`:
```ts
    if (Input.isDown('Mouse0')) this.fireProjectile();
```

Replace with:
```ts
    if (Input.isDown('Mouse0') || Gamepad.state().rightTrigger) this.fireProjectile();
```

Add the import at the top of GameScene.ts:
```ts
import { Gamepad } from '../input/Gamepad';
```

- [ ] **Step 8: Switch fireProjectile aim to Input.aimVector**

Read `src/scenes/GameScene.ts`. Find `fireProjectile()`:
```ts
  private fireProjectile(): void {
    const target = this.screenToWorld(Input.mousePos().x, Input.mousePos().y);
    const result = this.player.primary.tryCast(this.player.pos, target, this.currentPlan);
    if (!result) return;
    Audio.play('cast', { volume: 0.6 });
    ...
```

The challenge: `tryCast` consumes a target world-point. With gamepad aim, we have a direction, not a target — fake a target by adding a large direction vector to the player's position.

Replace the method with:
```ts
  private fireProjectile(): void {
    // Player's screen position (camera-centered, so this is the screen center).
    const playerScreen = new Vec2(this.baseX, this.baseY);
    const aim = Input.aimVector(playerScreen); // unit direction
    // Project the aim out to a synthetic world-target far from the player.
    const target = new Vec2(this.player.pos.x + aim.x * 1000, this.player.pos.y + aim.y * 1000);
    const result = this.player.primary.tryCast(this.player.pos, target, this.currentPlan);
    if (!result) return;
    Audio.play('cast', { volume: 0.6 });
    const cfg: ProjectileConfig = {
      radius: this.currentPlan.projectileRadius,
      color: this.currentPlan.color,
      pierce: this.currentPlan.pierce,
      homing: this.currentPlan.homing,
      splitOnHit: this.currentPlan.splitOnHit,
    };
    const { count, spreadAngle, damage, speed } = this.currentPlan;
    const baseAngle = Math.atan2(result.aim.y, result.aim.x);
    for (let i = 0; i < count; i++) {
      const t = count === 1 ? 0 : i / (count - 1) - 0.5;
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

The crosshair (in `render`) should also reflect gamepad aim when the stick is active. Find in `render(alpha)`:
```ts
    const m = Input.mousePos();
    this.crosshair.position.set(m.x - camX, m.y - camY);
```

Replace with:
```ts
    if (Input.gamepadActive()) {
      // Place crosshair at the projected aim point from screen center.
      const playerScreen = new Vec2(this.baseX, this.baseY);
      const aim = Input.aimVector(playerScreen);
      const CROSSHAIR_DIST = 80;
      this.crosshair.position.set(
        this.baseX + aim.x * CROSSHAIR_DIST - camX,
        this.baseY + aim.y * CROSSHAIR_DIST - camY,
      );
    } else {
      const m = Input.mousePos();
      this.crosshair.position.set(m.x - camX, m.y - camY);
    }
```

- [ ] **Step 9: Verify**
- `npx tsc --noEmit` clean
- `npm test` — 195 passing
- `npm run lint` silent

- [ ] **Step 10: Commit**

```bash
git add src/input/Gamepad.ts tests/input/Gamepad.test.ts src/input/Input.ts src/main.ts src/scenes/GameScene.ts src/entities/Player.ts
git commit -m "feat(input): gamepad support — left-stick movement + right-stick aim + A/B/RT mapped"
```

**Playtest checkpoint:** plug in an Xbox or PS controller. Use left stick to move; right stick to aim (crosshair follows the stick at a fixed 80px from center). RT fires; A or B dodges. Mouse + keyboard still works when stick is centered.

---

## Task M6.8 — Gamepad glyph detection + HUD prompt swap (STRETCH)

Detect Xbox vs PlayStation via the `gamepad.id` string. Swap HUD prompts/labels accordingly (e.g. show "A" on Xbox, "✕" on PS for dodge).

**Per the cut list, execute this task ONLY if M6.7 lands clean and there's session bandwidth.** If skipped, document as a known V2 item — the spec's §9 cut list pre-approves this skip as item #8.

**Files:**
- Modify: `src/input/Gamepad.ts`
- Modify: `src/ui/HUD.ts`

- [ ] **Step 1: Add `controllerType()` to Gamepad**

Read `src/input/Gamepad.ts`. Append a method on `GamepadManager`:
```ts
  /**
   * Best-effort detection from the browser-reported id string.
   * Returns 'xbox' | 'ps' | 'generic' | 'none' (when no gamepad).
   */
  controllerType(): 'xbox' | 'ps' | 'generic' | 'none' {
    if (!this.snap.connected) return 'none';
    const id = this.snap.id.toLowerCase();
    if (id.includes('xbox') || id.includes('xinput')) return 'xbox';
    if (id.includes('playstation') || id.includes('dualshock') || id.includes('dualsense') || id.includes('054c')) return 'ps';
    return 'generic';
  }
```

- [ ] **Step 2: Add a glyph-aware prompt area to HUD**

Read `src/ui/HUD.ts`. The HUD already has a `cooldownLabel: Text` set to `'LMB'`. We want it to display `'LMB'` when keyboard is the most-recent input, `'A'` when Xbox controller is active, `'✕'` when PS controller is active.

Update HUD class fields — no change needed; we'll just expose a method:

After `setActiveMutations`, add:
```ts
  /** Update the cast prompt label. Pass 'LMB', 'A', 'X', or any short string. */
  setCastPrompt(label: string): void {
    if (this.cooldownLabel.text !== label) {
      this.cooldownLabel.text = label;
    }
  }
```

(The font is Arial bold 10px — short strings fit fine.)

- [ ] **Step 3: Drive the cast prompt from GameScene**

Read `src/scenes/GameScene.ts`. In `update(dt)`, near the existing `this.hud.setXxx(...)` calls, add:
```ts
    const controller = Gamepad.controllerType();
    let castPrompt = 'LMB';
    if (controller !== 'none' && Input.gamepadActive()) {
      if (controller === 'xbox') castPrompt = 'A';
      else if (controller === 'ps') castPrompt = 'X'; // approximate cross-button glyph in ASCII
      else castPrompt = 'BTN';
    }
    this.hud.setCastPrompt(castPrompt);
```

(`'X'` is the ASCII placeholder for the PS cross button — a real glyph requires loading a custom font or sprite atlas. For M6.8 stretch, the ASCII approximation is sufficient. Spec §9 cut item #8 explicitly accepts this.)

- [ ] **Step 4: Verify**
- `npx tsc --noEmit` clean
- `npm test` — 195 passing
- `npm run lint` silent

- [ ] **Step 5: Commit**

```bash
git add src/input/Gamepad.ts src/ui/HUD.ts src/scenes/GameScene.ts
git commit -m "feat(input): controller glyph swap (Xbox 'A' / PS 'X' / generic 'BTN' / kb 'LMB')"
```

**Playtest checkpoint:** with no controller plugged in, HUD shows `LMB`. Plug in an Xbox controller and press the A button — HUD switches to `A`. Move the mouse — switches back to `LMB`. Same with a PS controller showing `X`.

**If skipped:** add a one-line entry to the Risks Carried Forward section: "M6.8 controller-glyph swap deferred to V2 — spec §9 cut item #8."

---

## Task M6.9 — Acceptance pass

Cross-check spec §6 items 2/4/5/6/7 by playtest. Apply tuning fixes from the cheat sheet below.

**Files:**
- Modify: any of the M6 files, per tuning cheat sheet

- [ ] **Step 1: Run a full 8-minute playtest**

```bash
npm run dev
```

Survive from 0:00 to win-or-death. Make sure to fight the boss through all three phases.

- [ ] **Step 2: Cross-check the acceptance matrix**

| Spec §6 item | Acceptance check | Pass? |
|---|---|---|
| #2 Hit-flash on every damageable entity | Every enemy + boss flashes pure white for 80ms on hit. Tinted enemies (Splinter, Effigy) flash white, not their tint. Mutation-blended projectiles trigger the flash. | [ ] |
| #4 Time-slow on boss phase transitions | Boss → 66% HP triggers ~250ms slow-mo + screen shake + SFX. Boss → 33% HP same. | [ ] |
| #4 Time-slow on player death | Death triggers 250ms slow-mo; world continues to simulate (projectiles in-flight finish, particles play out) before YOU DIED appears. | [ ] |
| #5 Chromatic aberration intensifies with low HP | At 100% HP no split visible; at ~30% HP visible RGB-split fringes on world entities; HUD stays sharp. | [ ] |
| #5 Vignette intensifies with low HP | At 100% HP no edge dim; at low HP heavy edge-dim drawing eyes inward. | [ ] |
| #6 Gamepad — left stick moves, right stick aims | Both sticks work; crosshair follows right-stick. | [ ] |
| #6 Gamepad — A dodges, RT fires | A/B trigger dodge; RT trigger fires cast. | [ ] |
| #7 Positional SFX panning | Husk dying off-screen-left pans left; mote swarm to right pans right. | [ ] |
| #7 Music loop plays continuously | Background music loops; no audible seam at loop boundary (file-dependent). | [ ] |
| #7 Music ducks on hit-heavy + boss-phase-change | Music volume drops noticeably for ~200ms on impacts; ramps back. | [ ] |

- [ ] **Step 3: Tuning cheat sheet**

Apply only the fixes that match observed issues.

**(a) Time-slow on boss phase change is too short — barely noticeable.**
- In `src/scenes/GameScene.ts`, find `TimeScale.pulse(0.3, 0.25);` in the boss phase-change handler. Change to `TimeScale.pulse(0.3, 0.4);`.

**(b) Time-slow on death feels too long — momentum stalls.**
- In GameScene, find `TimeScale.pulse(0.3, 0.25);` in the dying-transition. Change to `TimeScale.pulse(0.4, 0.2);` (less aggressive, shorter).
- Match `this.dyingTimer = 0.25;` to the new duration: `this.dyingTimer = 0.2;`.

**(c) Chromatic aberration too aggressive at low HP — visually unreadable.**
- In `src/scenes/GameScene.ts`, find the filter intensity calc: `const px = fxIntensity * 6;`. Reduce the magnitude: `const px = fxIntensity * 4;`.

**(d) Chromatic aberration too subtle to read.**
- Same line: increase to `const px = fxIntensity * 9;`.

**(e) Vignette too dark — blocks gameplay visibility.**
- In `src/fx/Vignette.ts`, lower `EDGE_ALPHA_MAX` from 0.85 to 0.65.

**(f) Vignette too subtle to see.**
- Same constant: raise to 1.0 or push the ring-count from 12 to 16.

**(g) HP-to-intensity curve kicks in too early (player at 60% feels stressed already).**
- In `src/fx/HpToIntensity.ts`, change the boundary: replace `0.5` with `0.4` in both spots. New curve: zero above 40% HP, ramp from 40% down to 0%.

**(h) Music ducking too deep — voice/details disappear.**
- In `src/scenes/GameScene.ts`, find `Audio.triggerDuck(0.2, 0.4);`. Raise floor to `0.6` for a softer duck.

**(i) Music ducking too short to feel.**
- Same call: lengthen duration to `0.35`.

**(j) Positional pan too extreme on screen edges (sounds disappear from one ear).**
- In `src/scenes/GameScene.ts`, find both `panFromOffset(..., window.innerWidth / 2)` calls. Replace the halfWidth arg with `window.innerWidth` (full width — pan now reaches ±1 only at twice the screen distance, so realistic on-screen positions pan ±0.5 at most).

**(k) Gamepad aim feels twitchy — drift at center.**
- In `src/input/Gamepad.ts`, raise `DEADZONE` from 0.15 to 0.20.

**(l) Gamepad aim feels mushy — not responsive enough.**
- Lower `DEADZONE` from 0.15 to 0.10.

**(m) Hit-flash too short to read (80ms feels like a frame).**
- In `src/fx/HitFlash.ts`, raise `FLASH_DURATION` from 0.08 to 0.12.

**(n) Hit-flash too long (causes a stuck-white feeling on rapid-fire builds).**
- Keep at 0.08; problem is likely that flash is re-triggered every frame on a piercing projectile. No fix — this is intended behavior.

- [ ] **Step 4: Final verify**
- `npx tsc --noEmit` clean
- `npm test` — 195 passing (no test changes expected during tuning)
- `npm run lint` silent

- [ ] **Step 5: Commit (only if tuning applied)**

```bash
git add <changed files>
git commit -m "balance: M6 polish tuning pass — <what was changed>"
```

If no tuning needed, no commit. M6 is complete after the M6.8 stretch decision.

---

## M6 Acceptance Playtest

After all 9 tasks ship (8 if M6.8 was skipped per cut list), the user playtests:

```bash
npm run dev
```

**Test plan (cross-checked against spec §6):**
1. Start a fresh run. Music begins immediately. SFX fire on cast, on hit, on enemy death, on essence absorption, on threshold chime.
2. Take damage to ~30% HP — chromatic aberration visible on world, vignette darkens edges, HUD remains sharp.
3. Heal above 50% (kill an enemy with Vampire mutation) — chromatic + vignette both disappear cleanly.
4. Survive to 6:30. Boss spawns; boss-spawn SFX fires; boss HP bar appears.
5. Damage boss to 66% HP — 250ms slow-mo, boss-phase-change SFX, music ducks 40% for 200ms, screen shakes.
6. Damage boss to 33% HP — same transition.
7. Boss dies — boss-death SFX, RUN COMPLETE overlay opens with the `win` jingle.
8. Click Play Again — `ui-click` SFX, world resets to fresh state. TimeScale and filters reset.
9. Die at any point during the run — 250ms slow-mo plays before YOU DIED appears; lose SFX fires when overlay opens.
10. Plug in a gamepad — left stick moves the player; right stick aims; A dodges; RT fires.
11. (M6.8 stretch) HUD `LMB` prompt changes to `A` (Xbox) or `X` (PS) when controller becomes the most-recent input device.

**M6 complete** if:
- Every cell in the acceptance matrix above passes.
- 195 tests passing, tsc + lint clean.
- Spec §6 items 2/4/5/6/7 cross-check ticks every box.

**Next milestone:** M7 (AI-gen art pipeline — replaces all Graphics placeholders with sprites).

---

## Risks Carried Forward

- **Audio assets are external dependencies.** Files curated separately; M6 wires call sites only. If the user delays asset delivery, M6 ships silent — that's intentional. AudioManager warns in dev on missing sounds.
- **pixi-filters version drift.** `ChromaticAberrationFilter`'s exact field names (`redOffset` vs `red` vs `offset`) varies by major version. The plan's filter wiring includes both options; verify which is exposed when installing and fix the field-access lines accordingly. If a future pixi-filters bump renames again, the fix is one file (GameScene.ts).
- **Howler is a peer in jsdom.** AudioManager isn't tested directly — Howler can't be reliably stubbed in vitest's jsdom env. Mixer, PositionalSFX, TimeScale, HpToIntensity, and Gamepad are TDD'd. Smoke tests cover the integration.
- **Time and TimeScale composition.** They compose multiplicatively at the main.ts layer. If a future milestone introduces a third scaling axis (e.g. boss-summons slow at picker-open), it needs to fit the same product. Keep all three independent and compose at the top.
- **Vignette is Graphics-based (not a true radial gradient).** PixiJS 8's Graphics doesn't expose a native radial gradient fill; the ring approximation has very mild banding at extreme intensity. If banding becomes a complaint, swap to a pre-rendered radial-gradient Sprite (single texture, alpha-tinted) — that's a one-file change.
- **Gamepad polling uses `navigator.getGamepads()` directly.** Edge cases: rapid plug/unplug mid-frame loses the press-edge; some browsers report `null` slots between connected pads. Both are surface-level — recoverable by replugging. Not a blocker for portfolio shipping.
- **M6.8 may be skipped.** If so, the cut item is documented per spec §9 #8. HUD prompts remain keyboard-style; gamepad input still fully works.
- **`'dying'` state semantics.** During the 250ms dying window, the player can still technically press WASD (Player.update runs). Visible effect is minor (slight drift at 0.3× speed). If a clean freeze is preferred, gate Player input in update(dt) when `sceneState === 'dying'`. Decision deferred to playtest feedback.

---

*End of M6 plan.*
