# REVERIE Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship REVERIE V1 — an 8-minute single-run browser-playable twin-stick action roguelike with absorption mutation hook, deployed to Cloudflare Pages and itch.io, meeting all polish targets in spec §6.

**Architecture:** PixiJS 8 renders; we own game logic in plain TypeScript classes (composition, not ECS). Fixed-timestep deterministic simulation at 60Hz with variable-rate interpolated rendering. Scene system with hard transitions. In-memory state only — no persistence.

**Tech Stack:** PixiJS 8 (WebGL2), TypeScript 5 (strict), Vite, Howler.js, Vitest (testing), TexturePacker (sprite atlasing).

---

## Plan Structure

This is a **master plan** organized into milestones. Each milestone produces working, playable software the user can run and evaluate. M0 and M1 are fully detailed below as TDD task breakdowns. **M2 through M9 are outlined with file paths, components, and acceptance criteria but not yet expanded into step-by-step tasks** — we'll re-invoke `superpowers:writing-plans` at the start of each milestone to expand its detail with current context.

| # | Milestone | What you can demo when done | Detailed below? |
|---|---|---|---|
| M0 | Foundation | Empty PixiJS canvas, hot-reload dev server, project skeleton, CI/lint | ✅ Yes |
| M1 | Player feel | Move + dodge a colored shape; screen shake, particles, hit-flash work in isolation | ✅ Yes |
| M2 | Combat core (1 enemy) | Player can cast at and kill Husks; damage numbers, death, HP bar | Outlined |
| M3 | All 5 enemies + waves | Full 8-min combat loop with all enemies on the spec's wave schedule | Outlined |
| M4 | Absorption + mutations | Essences drop, are absorbed, mutation offerings appear, abilities mutate | Outlined |
| M5 | Boss + win condition | The Stillness sequence and three-phase Sleeper fight; runs complete | Outlined |
| M6 | Audio + remaining polish | Music, SFX, time-slow, chromatic aberration, controller support | Outlined |
| M7 | AI-gen art pipeline + integration | All 25 final sprites generated, atlased, integrated; placeholders gone | Outlined |
| M8 | Menus, scenes, responsive | Main menu, pause, game-over, restart-under-1s, responsive layouts | Outlined |
| M9 | Deployment | Cloudflare Pages live, itch.io published, README + trailer | Outlined |

**Estimated effort:** M0+M1 ≈ 1 session each. M2–M5 ≈ 2–3 sessions each. M6–M9 ≈ 1–2 sessions each. Realistic total: 15–25 working sessions depending on iteration on game feel.

---

## TDD Approach For A Game

Games have limited TDD-able surface area. The plan uses this honest split:

**Unit-tested with Vitest:**
- Pure logic: damage math, mutation resolution, wave schedule lookup, collision math
- Data integrity: enemy/mutation/ability definitions load and validate
- Deterministic systems: RNG seeding, time scaling, state transitions
- Pure helpers: Vec2 math, easing functions, object pool behavior

**Playtest-verified (not unit-tested) with documented checklists:**
- Game feel (dodge i-frames, hit-flash timing, screen shake weight)
- AI behavior in motion
- Visual polish (particles, chromatic aberration, vignette)
- Audio mix
- Performance under load

Each milestone ends with a **playtest checklist** the user can run in the browser to verify the milestone is actually done — not just "tests pass."

---

## Repo Convention

- **Commits:** Small, frequent, conventional commits (`feat:`, `fix:`, `chore:`, `test:`, `refactor:`).
- **Branches:** Work on `main` for V1 (single-developer pace). If a milestone needs experimental work, branch from `main` and rebase.
- **TypeScript:** `strict: true`. No `any` without an inline reason comment.
- **File size:** Aim for under 200 lines per file. If a file grows past that, split it.

---

## M0 — Foundation

**Goal:** A running Vite dev server with PixiJS rendering a blank dark-purple canvas, TypeScript strict mode, Vitest configured and passing one trivial test, and a clean folder skeleton.

**Acceptance criteria:**
- `npm run dev` opens the game in a browser, shows a blank canvas filling the viewport
- `npm test` runs Vitest and passes
- `npm run build` produces a `dist/` folder under 200KB (no game code yet, just bootstrap)
- All folders from spec §5.6 exist (empty placeholder `index.ts` files okay)

### M0.1 — Vite + TypeScript bootstrap

**Files:**
- Create: `package.json`
- Create: `tsconfig.json`
- Create: `vite.config.ts`
- Create: `index.html`
- Create: `src/main.ts`

- [ ] **Step 1: Initialize package.json**

Run from project root (`C:\Users\suhy2\projects\game-portfolio`):
```bash
npm init -y
```

Then edit `package.json` to match:
```json
{
  "name": "reverie",
  "private": true,
  "version": "0.0.1",
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "tsc -b && vite build",
    "preview": "vite preview",
    "test": "vitest run",
    "test:watch": "vitest",
    "lint": "eslint src --ext .ts"
  }
}
```

- [ ] **Step 2: Install dependencies**

```bash
npm install pixi.js@^8 howler@^2
npm install -D typescript@^5 vite@^5 vitest@^1 @types/howler eslint @typescript-eslint/parser @typescript-eslint/eslint-plugin
```

Expected: `node_modules/` appears, `package-lock.json` created.

- [ ] **Step 3: Create tsconfig.json**

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "useDefineForClassFields": true,
    "module": "ESNext",
    "lib": ["ES2022", "DOM", "DOM.Iterable"],
    "skipLibCheck": true,
    "moduleResolution": "bundler",
    "allowImportingTsExtensions": false,
    "resolveJsonModule": true,
    "isolatedModules": true,
    "noEmit": true,
    "strict": true,
    "noUnusedLocals": true,
    "noUnusedParameters": true,
    "noFallthroughCasesInSwitch": true,
    "noUncheckedIndexedAccess": true
  },
  "include": ["src", "vite.config.ts"]
}
```

- [ ] **Step 4: Create vite.config.ts**

```ts
import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  build: {
    target: 'es2022',
    sourcemap: true,
  },
  server: {
    port: 5173,
    open: true,
  },
});
```

- [ ] **Step 5: Create index.html**

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, user-scalable=no" />
    <title>REVERIE</title>
    <style>
      html, body { margin: 0; padding: 0; overflow: hidden; background: #0a0612; height: 100%; }
      #app { width: 100vw; height: 100vh; display: block; }
      canvas { display: block; }
    </style>
  </head>
  <body>
    <div id="app"></div>
    <script type="module" src="/src/main.ts"></script>
  </body>
</html>
```

- [ ] **Step 6: Create src/main.ts (minimal — just blank canvas)**

```ts
import { Application } from 'pixi.js';

async function start() {
  const app = new Application();
  await app.init({
    background: '#0a0612',
    resizeTo: window,
    antialias: true,
    autoDensity: true,
    resolution: window.devicePixelRatio || 1,
  });

  const host = document.getElementById('app');
  if (!host) throw new Error('#app element missing');
  host.appendChild(app.canvas);
}

start();
```

- [ ] **Step 7: Verify dev server runs**

```bash
npm run dev
```

Expected: Browser opens, shows blank dark-purple page. No console errors.

- [ ] **Step 8: Commit**

```bash
git add package.json package-lock.json tsconfig.json vite.config.ts index.html src/main.ts
git commit -m "chore: bootstrap Vite + TypeScript + PixiJS 8 with blank canvas"
```

### M0.2 — Vitest setup

**Files:**
- Create: `vitest.config.ts`
- Create: `src/util/Vec2.ts`
- Create: `tests/util/Vec2.test.ts`

- [ ] **Step 1: Create vitest.config.ts**

```ts
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
  },
});
```

- [ ] **Step 2: Write failing test for Vec2.add**

Create `tests/util/Vec2.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { Vec2 } from '../../src/util/Vec2';

describe('Vec2', () => {
  it('adds two vectors component-wise', () => {
    const a = new Vec2(1, 2);
    const b = new Vec2(3, 4);
    const c = a.add(b);
    expect(c.x).toBe(4);
    expect(c.y).toBe(6);
  });
});
```

- [ ] **Step 3: Run test, verify it fails**

```bash
npm test
```

Expected: FAIL — "Cannot find module '../../src/util/Vec2'".

- [ ] **Step 4: Create src/util/Vec2.ts with minimum to pass**

```ts
export class Vec2 {
  constructor(public x: number, public y: number) {}

  add(other: Vec2): Vec2 {
    return new Vec2(this.x + other.x, this.y + other.y);
  }
}
```

- [ ] **Step 5: Run test, verify it passes**

```bash
npm test
```

Expected: PASS, 1 test.

- [ ] **Step 6: Commit**

```bash
git add vitest.config.ts src/util/Vec2.ts tests/util/Vec2.test.ts
git commit -m "test: add Vitest with Vec2 as smoke test"
```

### M0.3 — Folder skeleton

**Files (all created as empty stubs with single-line exports — placeholder so imports work later):**

- Create: `src/core/.gitkeep`
- Create: `src/scenes/.gitkeep`
- Create: `src/entities/.gitkeep`
- Create: `src/entities/enemies/.gitkeep`
- Create: `src/components/.gitkeep`
- Create: `src/abilities/.gitkeep`
- Create: `src/mutations/.gitkeep`
- Create: `src/systems/.gitkeep`
- Create: `src/ai/.gitkeep`
- Create: `src/fx/.gitkeep`
- Create: `src/audio/.gitkeep`
- Create: `src/input/.gitkeep`
- Create: `src/ui/.gitkeep`
- Create: `src/content/.gitkeep`
- Create: `public/atlas/.gitkeep`
- Create: `public/audio/.gitkeep`

- [ ] **Step 1: Create directory structure**

Run from project root (single command):
```bash
mkdir -p src/core src/scenes src/entities/enemies src/components src/abilities src/mutations src/systems src/ai src/fx src/audio src/input src/ui src/content public/atlas public/audio tests/util tests/systems tests/abilities tests/mutations
```

- [ ] **Step 2: Add .gitkeep so empty folders are committed**

For each empty folder above, create a `.gitkeep` file (empty file).

- [ ] **Step 3: Commit folder skeleton**

```bash
git add src/ public/ tests/
git commit -m "chore: create folder skeleton matching spec §5.6"
```

### M0.4 — ESLint config

**Files:**
- Create: `.eslintrc.json`
- Create: `.eslintignore`

- [ ] **Step 1: Create .eslintrc.json**

```json
{
  "root": true,
  "parser": "@typescript-eslint/parser",
  "plugins": ["@typescript-eslint"],
  "extends": [
    "eslint:recommended",
    "plugin:@typescript-eslint/recommended"
  ],
  "rules": {
    "@typescript-eslint/no-unused-vars": ["error", { "argsIgnorePattern": "^_" }],
    "@typescript-eslint/no-explicit-any": "warn"
  }
}
```

- [ ] **Step 2: Create .eslintignore**

```
node_modules
dist
public
```

- [ ] **Step 3: Run lint, verify clean**

```bash
npm run lint
```

Expected: No errors.

- [ ] **Step 4: Commit**

```bash
git add .eslintrc.json .eslintignore
git commit -m "chore: add ESLint with TypeScript plugin"
```

### M0 Acceptance Playtest

- [ ] Run `npm run dev`. Browser opens. Blank dark-purple viewport-filling canvas. No console errors. Window resizes — canvas resizes with it.
- [ ] Run `npm test`. Vitest passes 1 test.
- [ ] Run `npm run build`. Builds clean. `dist/` < 500KB (with PixiJS bundled).
- [ ] Run `npm run lint`. Clean.
- [ ] `git log --oneline` shows 4 commits since M0 start.

**If all checked, M0 complete. Proceed to M1.**

---

## M1 — Player Feel

**Goal:** A controllable player shape that moves with WASD, dodges with Space (i-frames + dash + ghost trail), and ships with the foundational "juice" infrastructure — screen shake, particle system, hit-flash shader, and a fixed-timestep game loop with interpolation.

**Acceptance criteria:**
- Move with WASD (or arrow keys). Movement feels responsive, not floaty.
- Dodge with Space dashes ~80px in movement direction, with 0.3s i-frames and a ghost trail.
- Pressing a debug key (e.g., `J`) triggers a screen shake of variable intensity.
- Pressing another debug key (e.g., `K`) spawns a particle burst at the cursor.
- Pressing a third debug key (e.g., `L`) flashes a debug enemy white.
- Game runs at consistent 60fps with no console errors.

### M1.1 — Game loop + scene base

**Files:**
- Create: `src/core/GameLoop.ts`
- Create: `src/core/Time.ts`
- Create: `src/scenes/Scene.ts`
- Create: `tests/core/GameLoop.test.ts`
- Modify: `src/main.ts`

- [ ] **Step 1: Write failing test for fixed-timestep accumulator**

Create `tests/core/GameLoop.test.ts`:
```ts
import { describe, it, expect, vi } from 'vitest';
import { GameLoop } from '../../src/core/GameLoop';

describe('GameLoop', () => {
  it('calls update at fixed timestep regardless of frame time', () => {
    const update = vi.fn();
    const render = vi.fn();
    const loop = new GameLoop(update, render, 1 / 60);

    // 0.0334s = just over 2 fixed steps (2 * 1/60 = 0.0333…)
    loop.tick(0.0334);

    expect(update).toHaveBeenCalledTimes(2);
    expect(render).toHaveBeenCalledTimes(1);
  });

  it('passes interpolation alpha to render', () => {
    const update = vi.fn();
    const render = vi.fn();
    const loop = new GameLoop(update, render, 1 / 60);

    // 1.5 fixed steps worth of time → 1 update, alpha = 0.5
    loop.tick(0.025);

    expect(update).toHaveBeenCalledTimes(1);
    expect(render).toHaveBeenCalledTimes(1);
    const alpha = render.mock.calls[0][0];
    expect(alpha).toBeCloseTo(0.5, 1);
  });
});
```

- [ ] **Step 2: Run test, verify it fails**

```bash
npm test
```

Expected: FAIL — module not found.

- [ ] **Step 3: Implement GameLoop**

Create `src/core/GameLoop.ts`:
```ts
export type UpdateFn = (dt: number) => void;
export type RenderFn = (alpha: number) => void;

export class GameLoop {
  private accumulator = 0;

  constructor(
    private update: UpdateFn,
    private render: RenderFn,
    private fixedDt: number = 1 / 60,
  ) {}

  /** Advance the loop by `frameTime` seconds. Calls update 0+ times, then render once. */
  tick(frameTime: number): void {
    // clamp to avoid spiral of death on tab refocus
    this.accumulator += Math.min(frameTime, 0.25);

    while (this.accumulator >= this.fixedDt) {
      this.update(this.fixedDt);
      this.accumulator -= this.fixedDt;
    }

    const alpha = this.accumulator / this.fixedDt;
    this.render(alpha);
  }
}
```

- [ ] **Step 4: Run tests, verify they pass**

```bash
npm test
```

Expected: PASS.

- [ ] **Step 5: Create Time.ts (global scaled time used for slow-mo)**

Create `src/core/Time.ts`:
```ts
class TimeManager {
  /** Multiplier applied to all gameplay time. 1 = real time, 0.15 = slow-mo. */
  scale = 1;
  /** Real seconds since game start. Unscaled. */
  elapsed = 0;

  advance(realDt: number): number {
    this.elapsed += realDt;
    return realDt * this.scale;
  }
}

export const Time = new TimeManager();
```

- [ ] **Step 6: Create Scene base interface**

Create `src/scenes/Scene.ts`:
```ts
import { Container } from 'pixi.js';

export interface Scene {
  readonly root: Container;
  enter(): void | Promise<void>;
  exit(): void;
  update(dt: number): void;
  render(alpha: number): void;
}
```

- [ ] **Step 7: Wire GameLoop into main.ts**

Replace `src/main.ts`:
```ts
import { Application, Container } from 'pixi.js';
import { GameLoop } from './core/GameLoop';
import { Time } from './core/Time';

async function start() {
  const app = new Application();
  await app.init({
    background: '#0a0612',
    resizeTo: window,
    antialias: true,
    autoDensity: true,
    resolution: window.devicePixelRatio || 1,
  });

  const host = document.getElementById('app');
  if (!host) throw new Error('#app element missing');
  host.appendChild(app.canvas);

  // Single root container for now; scenes will be swapped into here later.
  const sceneRoot = new Container();
  app.stage.addChild(sceneRoot);

  let lastT = performance.now();
  const loop = new GameLoop(
    (dt) => {
      // gameplay update — empty for now
      void dt;
    },
    (_alpha) => {
      // render — PixiJS auto-renders via ticker, nothing to do yet
    },
  );

  app.ticker.add(() => {
    const now = performance.now();
    const realDt = (now - lastT) / 1000;
    lastT = now;
    const scaledDt = Time.advance(realDt);
    loop.tick(scaledDt);
  });
}

start();
```

- [ ] **Step 8: Verify dev server still runs**

```bash
npm run dev
```

Expected: still blank dark canvas, no console errors. Open DevTools → Performance → confirm stable 60fps.

- [ ] **Step 9: Commit**

```bash
git add src/core/ src/scenes/ src/main.ts tests/core/
git commit -m "feat(core): add fixed-timestep GameLoop, Time manager, Scene interface"
```

### M1.2 — Input layer (keyboard only for M1)

**Files:**
- Create: `src/input/Input.ts`
- Create: `tests/input/Input.test.ts`

- [ ] **Step 1: Write failing test**

Create `tests/input/Input.test.ts`:
```ts
import { describe, it, expect, beforeEach } from 'vitest';
import { Input } from '../../src/input/Input';

describe('Input', () => {
  beforeEach(() => Input.reset());

  it('tracks held keys', () => {
    Input._handleKeyDown('KeyW');
    expect(Input.isDown('KeyW')).toBe(true);

    Input._handleKeyUp('KeyW');
    expect(Input.isDown('KeyW')).toBe(false);
  });

  it('returns movement vector from WASD', () => {
    Input._handleKeyDown('KeyW');
    Input._handleKeyDown('KeyD');
    const v = Input.movement();
    expect(v.x).toBeCloseTo(Math.SQRT1_2);
    expect(v.y).toBeCloseTo(-Math.SQRT1_2);
  });

  it('returns zero vector when no movement key held', () => {
    const v = Input.movement();
    expect(v.x).toBe(0);
    expect(v.y).toBe(0);
  });

  it('reports just-pressed for one query only', () => {
    Input._handleKeyDown('Space');
    expect(Input.wasPressed('Space')).toBe(true);
    expect(Input.wasPressed('Space')).toBe(false); // edge consumed
  });
});
```

- [ ] **Step 2: Run, verify fails**

```bash
npm test
```

Expected: FAIL.

- [ ] **Step 3: Implement Input**

Create `src/input/Input.ts`:
```ts
import { Vec2 } from '../util/Vec2';

class InputManager {
  private held = new Set<string>();
  private justPressed = new Set<string>();

  attach(target: Window | HTMLElement = window): void {
    target.addEventListener('keydown', (e) => this._handleKeyDown((e as KeyboardEvent).code));
    target.addEventListener('keyup', (e) => this._handleKeyUp((e as KeyboardEvent).code));
  }

  // Underscore = internal/testing entry points; not part of public surface.
  _handleKeyDown(code: string): void {
    if (!this.held.has(code)) this.justPressed.add(code);
    this.held.add(code);
  }

  _handleKeyUp(code: string): void {
    this.held.delete(code);
  }

  reset(): void {
    this.held.clear();
    this.justPressed.clear();
  }

  isDown(code: string): boolean {
    return this.held.has(code);
  }

  /** Returns true once for each key press; subsequent calls until next press return false. */
  wasPressed(code: string): boolean {
    if (this.justPressed.has(code)) {
      this.justPressed.delete(code);
      return true;
    }
    return false;
  }

  /** Normalized movement vector. Y is negative when up is pressed (screen coords). */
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

- [ ] **Step 4: Run tests, verify pass**

```bash
npm test
```

Expected: PASS.

- [ ] **Step 5: Attach Input in main.ts**

In `src/main.ts`, add `Input.attach()` after `start()` is called, inside the function. Append to imports:
```ts
import { Input } from './input/Input';
```
and inside `start()`, after appending canvas:
```ts
Input.attach();
```

- [ ] **Step 6: Commit**

```bash
git add src/input/ src/main.ts tests/input/
git commit -m "feat(input): add keyboard input manager with held / just-pressed / movement vector"
```

### M1.3 — Vec2 expansion (sub, scale, len, normalize)

**Files:**
- Modify: `src/util/Vec2.ts`
- Modify: `tests/util/Vec2.test.ts`

- [ ] **Step 1: Add failing tests for additional Vec2 operations**

Append to `tests/util/Vec2.test.ts`:
```ts
  it('subtracts component-wise', () => {
    const r = new Vec2(5, 7).sub(new Vec2(2, 3));
    expect(r.x).toBe(3);
    expect(r.y).toBe(4);
  });

  it('scales by scalar', () => {
    const r = new Vec2(2, 3).scale(2);
    expect(r.x).toBe(4);
    expect(r.y).toBe(6);
  });

  it('reports length', () => {
    expect(new Vec2(3, 4).len()).toBe(5);
  });

  it('normalizes (zero vector stays zero)', () => {
    expect(new Vec2(0, 0).normalize().x).toBe(0);
    const n = new Vec2(3, 4).normalize();
    expect(n.x).toBeCloseTo(0.6);
    expect(n.y).toBeCloseTo(0.8);
  });
```

- [ ] **Step 2: Run, verify fails**

```bash
npm test
```

Expected: 4 new failures.

- [ ] **Step 3: Expand Vec2**

Replace `src/util/Vec2.ts`:
```ts
export class Vec2 {
  constructor(public x: number, public y: number) {}

  add(o: Vec2): Vec2 { return new Vec2(this.x + o.x, this.y + o.y); }
  sub(o: Vec2): Vec2 { return new Vec2(this.x - o.x, this.y - o.y); }
  scale(s: number): Vec2 { return new Vec2(this.x * s, this.y * s); }
  len(): number { return Math.sqrt(this.x * this.x + this.y * this.y); }
  normalize(): Vec2 {
    const l = this.len();
    return l === 0 ? new Vec2(0, 0) : new Vec2(this.x / l, this.y / l);
  }
}
```

- [ ] **Step 4: Run, verify pass**

```bash
npm test
```

- [ ] **Step 5: Commit**

```bash
git add src/util/Vec2.ts tests/util/Vec2.test.ts
git commit -m "feat(util): expand Vec2 with sub, scale, len, normalize"
```

### M1.4 — Player entity with movement

**Files:**
- Create: `src/entities/Player.ts`
- Create: `src/scenes/GameScene.ts`
- Modify: `src/main.ts`

- [ ] **Step 1: Create Player class**

Create `src/entities/Player.ts`:
```ts
import { Graphics, Container } from 'pixi.js';
import { Vec2 } from '../util/Vec2';
import { Input } from '../input/Input';

const PLAYER_SPEED = 240; // px / second
const PLAYER_RADIUS = 14;

export class Player {
  readonly view: Container;
  pos = new Vec2(0, 0);
  prevPos = new Vec2(0, 0);

  constructor() {
    this.view = new Container();
    const g = new Graphics();
    g.circle(0, 0, PLAYER_RADIUS).fill(0xffe066); // sodium yellow placeholder
    this.view.addChild(g);
  }

  update(dt: number): void {
    this.prevPos = new Vec2(this.pos.x, this.pos.y);
    const move = Input.movement().scale(PLAYER_SPEED * dt);
    this.pos = this.pos.add(move);
  }

  render(alpha: number): void {
    // interpolate between prevPos and pos for smooth motion at any refresh rate
    const x = this.prevPos.x + (this.pos.x - this.prevPos.x) * alpha;
    const y = this.prevPos.y + (this.pos.y - this.prevPos.y) * alpha;
    this.view.position.set(x, y);
  }
}
```

- [ ] **Step 2: Create GameScene that owns the Player**

Create `src/scenes/GameScene.ts`:
```ts
import { Container } from 'pixi.js';
import { Scene } from './Scene';
import { Player } from '../entities/Player';

export class GameScene implements Scene {
  readonly root = new Container();
  private player = new Player();

  enter(): void {
    this.root.addChild(this.player.view);
    // center player on screen by translating the root
    this.root.position.set(window.innerWidth / 2, window.innerHeight / 2);
    window.addEventListener('resize', () => {
      this.root.position.set(window.innerWidth / 2, window.innerHeight / 2);
    });
  }

  exit(): void {
    this.root.removeChildren();
  }

  update(dt: number): void {
    this.player.update(dt);
  }

  render(alpha: number): void {
    this.player.render(alpha);
  }
}
```

- [ ] **Step 3: Wire GameScene into main.ts**

Replace the entire contents of `src/main.ts`:
```ts
import { Application, Container } from 'pixi.js';
import { GameLoop } from './core/GameLoop';
import { Time } from './core/Time';
import { Input } from './input/Input';
import { GameScene } from './scenes/GameScene';

async function start() {
  const app = new Application();
  await app.init({
    background: '#0a0612',
    resizeTo: window,
    antialias: true,
    autoDensity: true,
    resolution: window.devicePixelRatio || 1,
  });

  const host = document.getElementById('app');
  if (!host) throw new Error('#app element missing');
  host.appendChild(app.canvas);

  Input.attach();

  const sceneRoot = new Container();
  app.stage.addChild(sceneRoot);

  const scene = new GameScene();
  await scene.enter();
  sceneRoot.addChild(scene.root);

  let lastT = performance.now();
  const loop = new GameLoop(
    (dt) => scene.update(dt),
    (alpha) => scene.render(alpha),
  );

  app.ticker.add(() => {
    const now = performance.now();
    const realDt = (now - lastT) / 1000;
    lastT = now;
    const scaledDt = Time.advance(realDt);
    loop.tick(scaledDt);
  });
}

start();
```

- [ ] **Step 4: Run dev server and verify movement**

```bash
npm run dev
```

Expected: yellow circle visible at center. WASD moves it smoothly. Diagonal speed equals cardinal speed (normalized). No console errors.

- [ ] **Step 5: Commit**

```bash
git add src/entities/ src/scenes/GameScene.ts src/main.ts
git commit -m "feat(player): movable player with WASD and frame interpolation"
```

### M1.5 — Dodge with i-frames + ghost trail

**Files:**
- Create: `src/abilities/Dodge.ts`
- Create: `tests/abilities/Dodge.test.ts`
- Modify: `src/entities/Player.ts`

- [ ] **Step 1: Write failing test for Dodge state machine**

Create `tests/abilities/Dodge.test.ts`:
```ts
import { describe, it, expect, beforeEach } from 'vitest';
import { Dodge } from '../../src/abilities/Dodge';
import { Vec2 } from '../../src/util/Vec2';

describe('Dodge', () => {
  let dodge: Dodge;
  beforeEach(() => { dodge = new Dodge(); });

  it('starts ready', () => {
    expect(dodge.canTrigger()).toBe(true);
    expect(dodge.isInvulnerable()).toBe(false);
  });

  it('grants invulnerability during dodge window', () => {
    dodge.trigger(new Vec2(1, 0));
    expect(dodge.isInvulnerable()).toBe(true);
    dodge.update(0.2); // mid-dodge
    expect(dodge.isInvulnerable()).toBe(true);
    dodge.update(0.2); // past 0.3s i-frame window
    expect(dodge.isInvulnerable()).toBe(false);
  });

  it('cannot retrigger during cooldown', () => {
    dodge.trigger(new Vec2(1, 0));
    expect(dodge.canTrigger()).toBe(false);
    dodge.update(1.5);
    expect(dodge.canTrigger()).toBe(false);
    dodge.update(0.6); // past 2s cooldown
    expect(dodge.canTrigger()).toBe(true);
  });

  it('returns dash velocity that decays over the burst', () => {
    dodge.trigger(new Vec2(1, 0));
    const v1 = dodge.currentVelocity();
    dodge.update(0.05);
    const v2 = dodge.currentVelocity();
    expect(v2.x).toBeLessThan(v1.x);
    dodge.update(0.5); // past burst
    const v3 = dodge.currentVelocity();
    expect(v3.x).toBe(0);
  });

  it('does nothing when triggered with zero direction', () => {
    dodge.trigger(new Vec2(0, 0));
    expect(dodge.canTrigger()).toBe(true);
  });
});
```

- [ ] **Step 2: Run, verify fail**

```bash
npm test
```

- [ ] **Step 3: Implement Dodge**

Create `src/abilities/Dodge.ts`:
```ts
import { Vec2 } from '../util/Vec2';

const DODGE_COOLDOWN = 2.0;       // seconds
const DODGE_IFRAME = 0.3;         // seconds of invuln
const DODGE_BURST = 0.18;         // seconds the dash impulse is applied
const DODGE_INITIAL_SPEED = 900;  // px/s at t=0
const DODGE_END_SPEED = 0;        // px/s at burst end

export class Dodge {
  private timeSinceTrigger = Infinity;
  private direction = new Vec2(0, 0);

  canTrigger(): boolean {
    return this.timeSinceTrigger >= DODGE_COOLDOWN;
  }

  trigger(dir: Vec2): void {
    if (!this.canTrigger()) return;
    if (dir.x === 0 && dir.y === 0) return;
    this.direction = dir.normalize();
    this.timeSinceTrigger = 0;
  }

  update(dt: number): void {
    this.timeSinceTrigger += dt;
  }

  isInvulnerable(): boolean {
    return this.timeSinceTrigger < DODGE_IFRAME;
  }

  isDashing(): boolean {
    return this.timeSinceTrigger < DODGE_BURST;
  }

  /** Velocity contribution from the dash, in px/s. Returns zero if not dashing. */
  currentVelocity(): Vec2 {
    if (!this.isDashing()) return new Vec2(0, 0);
    const t = this.timeSinceTrigger / DODGE_BURST; // 0..1
    const speed = DODGE_INITIAL_SPEED + (DODGE_END_SPEED - DODGE_INITIAL_SPEED) * t;
    return this.direction.scale(speed);
  }
}
```

- [ ] **Step 4: Run, verify pass**

```bash
npm test
```

- [ ] **Step 5: Integrate Dodge into Player**

Replace `src/entities/Player.ts`:
```ts
import { Graphics, Container } from 'pixi.js';
import { Vec2 } from '../util/Vec2';
import { Input } from '../input/Input';
import { Dodge } from '../abilities/Dodge';

const PLAYER_SPEED = 240;
const PLAYER_RADIUS = 14;

export class Player {
  readonly view: Container;
  pos = new Vec2(0, 0);
  prevPos = new Vec2(0, 0);
  readonly dodge = new Dodge();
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

    const moveInput = Input.movement().scale(PLAYER_SPEED);
    const dash = this.dodge.currentVelocity();
    const total = moveInput.add(dash).scale(dt);
    this.pos = this.pos.add(total);
  }

  render(alpha: number): void {
    const x = this.prevPos.x + (this.pos.x - this.prevPos.x) * alpha;
    const y = this.prevPos.y + (this.pos.y - this.prevPos.y) * alpha;
    this.view.position.set(x, y);

    // visual: tint white during i-frames as placeholder for ghost trail
    this.body.tint = this.dodge.isInvulnerable() ? 0xffffff : 0xffe066;
  }
}
```

- [ ] **Step 6: Verify in browser**

```bash
npm run dev
```

Expected: Pressing Space while moving dashes the player ~80px in movement direction, briefly turning the circle white during i-frames. Holding Space without moving does nothing. Spamming Space honors the 2s cooldown.

- [ ] **Step 7: Commit**

```bash
git add src/abilities/Dodge.ts src/entities/Player.ts tests/abilities/
git commit -m "feat(player): add dodge with i-frames and cooldown"
```

### M1.6 — Screen shake

**Files:**
- Create: `src/fx/ScreenShake.ts`
- Create: `tests/fx/ScreenShake.test.ts`
- Modify: `src/scenes/GameScene.ts`

- [ ] **Step 1: Failing test**

Create `tests/fx/ScreenShake.test.ts`:
```ts
import { describe, it, expect, beforeEach } from 'vitest';
import { ScreenShake } from '../../src/fx/ScreenShake';

describe('ScreenShake', () => {
  let shake: ScreenShake;
  beforeEach(() => { shake = new ScreenShake(); });

  it('starts with zero offset', () => {
    const o = shake.currentOffset();
    expect(o.x).toBe(0);
    expect(o.y).toBe(0);
  });

  it('produces nonzero offset after pulse', () => {
    shake.pulse(20);
    const o = shake.currentOffset();
    expect(Math.abs(o.x) + Math.abs(o.y)).toBeGreaterThan(0);
  });

  it('decays to zero', () => {
    shake.pulse(20);
    for (let i = 0; i < 60; i++) shake.update(1 / 60);
    const o = shake.currentOffset();
    expect(Math.abs(o.x)).toBeLessThan(0.1);
    expect(Math.abs(o.y)).toBeLessThan(0.1);
  });

  it('stacks pulses additively', () => {
    shake.pulse(10);
    const a = shake.intensity();
    shake.pulse(10);
    expect(shake.intensity()).toBeGreaterThan(a);
  });
});
```

- [ ] **Step 2: Run, verify fail; then implement**

Create `src/fx/ScreenShake.ts`:
```ts
import { Vec2 } from '../util/Vec2';

const DECAY_PER_SEC = 6; // higher = snappier decay

export class ScreenShake {
  private value = 0; // current intensity in pixels of max offset

  pulse(intensity: number): void {
    this.value = Math.min(60, this.value + intensity);
  }

  intensity(): number {
    return this.value;
  }

  update(dt: number): void {
    this.value = Math.max(0, this.value - DECAY_PER_SEC * this.value * dt);
    if (this.value < 0.01) this.value = 0;
  }

  currentOffset(): Vec2 {
    if (this.value === 0) return new Vec2(0, 0);
    return new Vec2((Math.random() * 2 - 1) * this.value, (Math.random() * 2 - 1) * this.value);
  }
}
```

- [ ] **Step 3: Run tests, verify pass**

```bash
npm test
```

- [ ] **Step 4: Integrate into GameScene**

Modify `src/scenes/GameScene.ts`:
```ts
import { Container } from 'pixi.js';
import { Scene } from './Scene';
import { Player } from '../entities/Player';
import { ScreenShake } from '../fx/ScreenShake';
import { Input } from '../input/Input';

export class GameScene implements Scene {
  readonly root = new Container();
  private player = new Player();
  private shake = new ScreenShake();
  private baseX = 0;
  private baseY = 0;

  enter(): void {
    this.root.addChild(this.player.view);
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

  update(dt: number): void {
    this.player.update(dt);
    this.shake.update(dt);
    // DEBUG: press J to trigger shake
    if (Input.wasPressed('KeyJ')) this.shake.pulse(20);
  }

  render(alpha: number): void {
    this.player.render(alpha);
    const o = this.shake.currentOffset();
    this.root.position.set(this.baseX + o.x, this.baseY + o.y);
  }
}
```

- [ ] **Step 5: Verify in browser**

`npm run dev`. Press `J` — the whole world should jolt. Tune `pulse(20)` if needed.

- [ ] **Step 6: Commit**

```bash
git add src/fx/ScreenShake.ts tests/fx/ src/scenes/GameScene.ts
git commit -m "feat(fx): add screen shake with decay; debug J key trigger"
```

### M1.7 — Particle system

**Files:**
- Create: `src/fx/Particles.ts`
- Create: `tests/fx/Particles.test.ts`
- Modify: `src/scenes/GameScene.ts`

- [ ] **Step 1: Failing test for particle pool**

Create `tests/fx/Particles.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { ParticleSystem } from '../../src/fx/Particles';
import { Vec2 } from '../../src/util/Vec2';

describe('ParticleSystem', () => {
  it('spawns particles', () => {
    const ps = new ParticleSystem(100);
    ps.burst(new Vec2(0, 0), 10);
    expect(ps.activeCount()).toBe(10);
  });

  it('respects pool cap', () => {
    const ps = new ParticleSystem(5);
    ps.burst(new Vec2(0, 0), 20);
    expect(ps.activeCount()).toBeLessThanOrEqual(5);
  });

  it('expires particles after their life', () => {
    const ps = new ParticleSystem(100);
    ps.burst(new Vec2(0, 0), 5);
    // particles live 0.4s; advance well past
    for (let i = 0; i < 60; i++) ps.update(1 / 60);
    expect(ps.activeCount()).toBe(0);
  });
});
```

- [ ] **Step 2: Run, verify fail**

- [ ] **Step 3: Implement ParticleSystem**

Create `src/fx/Particles.ts`:
```ts
import { Container, Graphics } from 'pixi.js';
import { Vec2 } from '../util/Vec2';

interface Particle {
  x: number; y: number;
  vx: number; vy: number;
  life: number; maxLife: number;
  active: boolean;
  view: Graphics;
}

const PARTICLE_LIFE = 0.4;
const PARTICLE_SPEED = 180;

export class ParticleSystem {
  readonly container = new Container();
  private pool: Particle[] = [];

  constructor(maxParticles: number) {
    for (let i = 0; i < maxParticles; i++) {
      const g = new Graphics().circle(0, 0, 3).fill(0xffe066);
      g.visible = false;
      this.container.addChild(g);
      this.pool.push({
        x: 0, y: 0, vx: 0, vy: 0,
        life: 0, maxLife: PARTICLE_LIFE,
        active: false, view: g,
      });
    }
  }

  burst(at: Vec2, count: number, color = 0xffe066): void {
    let spawned = 0;
    for (const p of this.pool) {
      if (spawned >= count) break;
      if (p.active) continue;
      const angle = Math.random() * Math.PI * 2;
      const speed = PARTICLE_SPEED * (0.5 + Math.random() * 0.5);
      p.x = at.x; p.y = at.y;
      p.vx = Math.cos(angle) * speed;
      p.vy = Math.sin(angle) * speed;
      p.life = 0;
      p.active = true;
      p.view.visible = true;
      p.view.tint = color;
      p.view.alpha = 1;
      spawned++;
    }
  }

  update(dt: number): void {
    for (const p of this.pool) {
      if (!p.active) continue;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        p.view.visible = false;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      // friction
      p.vx *= 0.94;
      p.vy *= 0.94;
      p.view.position.set(p.x, p.y);
      p.view.alpha = 1 - p.life / p.maxLife;
    }
  }

  activeCount(): number {
    return this.pool.filter((p) => p.active).length;
  }
}
```

- [ ] **Step 4: Run, verify pass**

```bash
npm test
```

- [ ] **Step 5: Wire into GameScene (debug K key spawns burst at world center)**

Add to imports in `src/scenes/GameScene.ts`:
```ts
import { ParticleSystem } from '../fx/Particles';
import { Vec2 } from '../util/Vec2';
```

Add field and initialization:
```ts
private particles = new ParticleSystem(300);
```

In `enter()`:
```ts
this.root.addChild(this.particles.container);
```

In `update(dt)`:
```ts
this.particles.update(dt);
if (Input.wasPressed('KeyK')) this.particles.burst(new Vec2(0, 0), 25);
```

- [ ] **Step 6: Verify in browser**

`npm run dev`. Press `K` — yellow particles burst from world origin (which is also player spawn). Watch for performance — should stay 60fps with multiple bursts.

- [ ] **Step 7: Commit**

```bash
git add src/fx/Particles.ts tests/fx/Particles.test.ts src/scenes/GameScene.ts
git commit -m "feat(fx): add pooled particle system; debug K key trigger"
```

### M1.8 — Hit-flash shader (placeholder via tint)

**Files:**
- Create: `src/fx/HitFlash.ts`
- Modify: `src/scenes/GameScene.ts`

NOTE: A proper hit-flash needs a custom shader that replaces all non-transparent pixels with white. For M1 we use a tint placeholder; we'll upgrade to a real shader in M6.

- [ ] **Step 1: Create HitFlash helper**

Create `src/fx/HitFlash.ts`:
```ts
import { Sprite, Graphics } from 'pixi.js';

const FLASH_DURATION = 0.08; // seconds

interface Tracked {
  target: Sprite | Graphics;
  originalTint: number;
  remaining: number;
}

class HitFlashManager {
  private tracked: Tracked[] = [];

  flash(target: Sprite | Graphics): void {
    const existing = this.tracked.find((t) => t.target === target);
    if (existing) {
      existing.remaining = FLASH_DURATION;
      return;
    }
    this.tracked.push({
      target,
      originalTint: target.tint,
      remaining: FLASH_DURATION,
    });
    target.tint = 0xffffff;
  }

  update(dt: number): void {
    for (let i = this.tracked.length - 1; i >= 0; i--) {
      const t = this.tracked[i]!;
      t.remaining -= dt;
      if (t.remaining <= 0) {
        t.target.tint = t.originalTint;
        this.tracked.splice(i, 1);
      }
    }
  }
}

export const HitFlash = new HitFlashManager();
```

- [ ] **Step 2: Debug — add a dummy "enemy" graphic in GameScene that can be flashed with L key**

Modify `src/scenes/GameScene.ts`:
```ts
import { Container, Graphics } from 'pixi.js';
import { Scene } from './Scene';
import { Player } from '../entities/Player';
import { ScreenShake } from '../fx/ScreenShake';
import { ParticleSystem } from '../fx/Particles';
import { HitFlash } from '../fx/HitFlash';
import { Input } from '../input/Input';
import { Vec2 } from '../util/Vec2';

export class GameScene implements Scene {
  readonly root = new Container();
  private player = new Player();
  private shake = new ScreenShake();
  private particles = new ParticleSystem(300);
  private debugEnemy: Graphics;
  private baseX = 0;
  private baseY = 0;

  constructor() {
    this.debugEnemy = new Graphics().circle(0, 0, 20).fill(0xc04060);
    this.debugEnemy.position.set(120, 0);
  }

  enter(): void {
    this.root.addChild(this.debugEnemy);
    this.root.addChild(this.player.view);
    this.root.addChild(this.particles.container);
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

  update(dt: number): void {
    this.player.update(dt);
    this.shake.update(dt);
    this.particles.update(dt);
    HitFlash.update(dt);

    if (Input.wasPressed('KeyJ')) this.shake.pulse(20);
    if (Input.wasPressed('KeyK')) this.particles.burst(new Vec2(0, 0), 25);
    if (Input.wasPressed('KeyL')) HitFlash.flash(this.debugEnemy);
  }

  render(alpha: number): void {
    this.player.render(alpha);
    const o = this.shake.currentOffset();
    this.root.position.set(this.baseX + o.x, this.baseY + o.y);
  }
}
```

- [ ] **Step 3: Verify**

`npm run dev`. Press `L` — the pink debug enemy flashes white for ~80ms.

- [ ] **Step 4: Commit**

```bash
git add src/fx/HitFlash.ts src/scenes/GameScene.ts
git commit -m "feat(fx): add hit-flash via tint placeholder; debug L key trigger"
```

### M1 Acceptance Playtest

- [ ] WASD moves the yellow circle. Diagonals are same speed as cardinals.
- [ ] Movement feels responsive — no input lag, no float.
- [ ] Space dodges in movement direction. Visible flash during i-frames. 2s cooldown enforced.
- [ ] Pressing Space without movement input does nothing.
- [ ] `J` triggers full-screen shake that decays naturally.
- [ ] `K` spawns ~25 yellow particles at world origin that fade and die in <0.5s.
- [ ] `L` flashes the pink debug enemy white for ~80ms.
- [ ] No console errors. Performance stays at 60fps with all FX firing.
- [ ] All Vitest tests pass: `npm test` → green.

**If all checked, M1 complete. Re-invoke `superpowers:writing-plans` with `Expand M2 (Combat core, one enemy) for REVERIE` to detail next milestone.**

---

# Milestones M2–M9 — Outlined

The remaining milestones are scoped here with file lists, key components, and acceptance criteria. Each will be expanded into TDD task steps via a follow-up `writing-plans` invocation **at the start of that milestone**, so the detail reflects what we've actually learned by then.

---

## M2 — Combat Core (one enemy type only)

**Goal:** Player can hold LMB to cast projectiles, projectiles damage enemies, enemies (Husks only) chase the player and deal contact damage, both can die. Damage numbers float up. HP bar visible.

**Files to create:**
- `src/components/Health.ts` — pure data + damage/heal/isDead methods
- `src/components/Collider.ts` — circle collider data
- `src/entities/Projectile.ts` — pooled projectile entity
- `src/entities/enemies/Husk.ts` — slow chaser
- `src/ai/ChaseAI.ts` — simple "move toward target" behavior
- `src/abilities/PrimaryCast.ts` — projectile spawner on cooldown
- `src/systems/CollisionSystem.ts` — broad-phase spatial hash + narrow-phase circle-circle
- `src/systems/CombatSystem.ts` — applies damage, emits death events
- `src/util/Pool.ts` — generic object pool
- `src/util/SpatialHash.ts` — grid hash for broad-phase
- `src/fx/DamageNumber.ts` — floating number with arc + fade
- `src/ui/HUD.ts` — HP bar, run timer, ability cooldown indicators
- `src/input/Input.ts` — extend with mouse position tracking

**Tests to write:**
- `Pool.test.ts`, `SpatialHash.test.ts`, `Health.test.ts`, `ChaseAI.test.ts`, `PrimaryCast.test.ts` (cooldown, direction), `CollisionSystem.test.ts` (basic hit detection), `CombatSystem.test.ts` (damage application + death event)

**Acceptance:**
- Move toward a Husk that spawns 200px away. It chases you.
- Hold LMB to fire projectiles toward cursor at fixed cadence.
- Hitting the Husk produces hit-flash + damage number; killing it produces a particle burst and removes it from the scene.
- Husk touching player applies damage to player (with brief i-frames). Player HP visible. Dying removes player and freezes the scene.
- 60fps with 30 simultaneous Husks and 50 projectiles in flight.

---

## M3 — All Five Enemy Types + Wave Spawning

**Goal:** Every enemy type from spec §3.4 implemented with distinct AI. Wave system spawns them on the schedule from spec §3.1 (Husk at 0:00, Mote at 1:00, Echo at 2:30, Splinter at 4:00, Effigy at 5:30, density-doubling after 5:30). Run timer visible in HUD.

**Files to create:**
- `src/entities/enemies/Mote.ts` (+ `src/ai/SwarmAI.ts`)
- `src/entities/enemies/Echo.ts` (+ `src/ai/TurretAI.ts`) — stationary, ranged, 1s telegraph
- `src/entities/enemies/Splinter.ts` (+ `src/ai/SplitOnDeathAI.ts`)
- `src/entities/enemies/Effigy.ts` (+ `src/ai/ChargerAI.ts`) — telegraphed line charge
- `src/systems/SpawnSystem.ts` — wave schedule + spawn director
- `src/content/enemies.ts` — data definitions (HP, speed, damage, color)
- `src/content/waveSchedule.ts` — schedule + density curve

**Tests:** Each AI behavior tested via state-machine assertions (in chase mode, returns vector toward target; in attack mode, fires). Wave schedule lookup tested for correctness at boundary times.

**Acceptance:**
- Run a full 6:30 — every enemy type appears at its scheduled minute.
- Each type plays distinctly: Mote swarms; Echo telegraphs and shoots; Splinter splits on death; Effigy windups, charges in straight line, can be sidestepped.
- Spawn density doubles every 30s after minute 5:30 (verified by counting on-screen enemies during a playthrough).
- HUD shows run timer counting up.

---

## M4 — Absorption + Mutation System

**Goal:** Enemies drop essences on death, player walks over them to absorb, mutation offerings trigger at 2:00/4:00/6:00 with slow-mo, picked mutations modify the active ability set for the rest of the run.

**Files to create:**
- `src/entities/Essence.ts` — small floating mote, attracted to player within 80px, despawns after 8s
- `src/systems/AbsorptionSystem.ts` — drop on death, pickup, per-type counters
- `src/systems/MutationSystem.ts` — schedule, offering generation (top 3 by count, with weighted randomness), application
- `src/mutations/Mutation.ts` — interface: `apply(abilityState): void`
- `src/mutations/types/*.ts` — one file per mutation (15 total per spec §3.3 table)
- `src/mutations/index.ts` — catalog
- `src/content/mutations.ts` — name, description, source enemy
- `src/ui/MutationOffering.ts` — slow-mo card selection UI
- `src/fx/TimeScale.ts` — global time-scale interpolation

**Tests:**
- AbsorptionSystem: drops correct essence type, attracts within radius, increments counter
- MutationSystem: offering at correct times, candidate selection respects kill counts, applied mutation modifies ability state correctly
- Each mutation tested for its behavior change (Split adds N child projectiles; Ricochet sets bounce-count; etc.)

**Acceptance:**
- Kill enemies → see colored essences drop and drift to you when nearby.
- At 2:00, world enters slow-mo; three cards appear; clicking one picks it.
- Picked mutations visibly affect casts (e.g., Split makes projectiles fork on impact).
- A full run can layer three mutations from different enemy types; the combination is observable.

---

## M5 — Boss Fight + Win/Lose

**Goal:** At 6:30 the Stillness sequence plays (enemies stop, audio drops, environment color shifts). At 7:30 the Sleeper appears for a three-phase fight per spec §3.5. Win and lose states present the GameOver screen with a fast Try Again.

**Files to create:**
- `src/entities/enemies/Sleeper.ts` — boss entity with phase state
- `src/ai/BossAI.ts` — phase machine + attack patterns
- `src/systems/StillnessSequence.ts` — orchestrates the 6:30–7:30 transition
- `src/scenes/GameOverScene.ts` — win or lose screen with stats and Try Again button

**Tests:** Phase transitions (66%/33% HP), attack pattern timings, stillness sequence beats.

**Acceptance:**
- Full run completable: survive to 6:30, watch Stillness, fight Sleeper, win or lose, click Try Again, immediately start over (under 1s restart).
- Boss feels distinct in each phase (verified via playtest checklist).

---

## M6 — Audio + Remaining Polish

**Goal:** All ten polish targets from spec §6 met.

**Files to create:**
- `src/audio/AudioManager.ts`, `src/audio/Mixer.ts`, `src/audio/PositionalSFX.ts`
- `src/fx/ChromaticAberration.ts`, `src/fx/Vignette.ts` — PixiJS filters tied to player HP%
- `src/fx/HitFlash.ts` upgrade — replace tint with real white-replacement shader
- `src/input/Gamepad.ts`, `src/input/GlyphDetect.ts` — Xbox/PS auto-detect

**Asset deliverables:**
- 1 music track (~3-min loop). Source: Suno, Udio, or commissioned.
- ~20 SFX (cast, hit-light, hit-heavy, enemy death, player hurt, dodge, absorption, mutation offering open, mutation pick, boss phase change, win, lose, footstep×3, UI×3).

**Acceptance:** Cross-check every item in spec §6 with the running game.

---

## M7 — AI-Gen Art Pipeline + Integration

**Goal:** All 25 final sprites generated, atlased, integrated. All placeholder shapes gone.

**Steps:**
1. Generate **key art** — single canonical reference image that defines the look
2. Lock prompt template per spec §4
3. Generate sprites in this order: player, the 5 enemy bodies, boss (3 phase forms), 4 environmental props, 10 ability VFX cores
4. Background removal via rembg (or Nano Banana's transparent-bg mode)
5. Atlas via TexturePacker or PixiJS Assets API; output `public/atlas/main.json` + `main.png`
6. Replace each `Graphics`-based placeholder in entity classes with `Sprite.from('alias')`
7. Re-tune positional FX (particle colors, hit-flash) against final sprites

**Acceptance:** Game looks like the spec. No placeholder shapes remain.

---

## M8 — Menus, Scenes, Responsive Layout

**Goal:** Main menu with animated background (essences drift behind title), pause overlay, polished game-over, responsive 16:9 / 16:10 / ultrawide / iPad portrait.

**Files to create/modify:**
- `src/scenes/MenuScene.ts` (new) — title, Play, How To Play, Credits
- `src/scenes/PauseScene.ts` (new) — overlay scene, dim background, Resume/Quit
- `src/ui/MenuBackground.ts` — particle field of essences
- `src/ui/Layout.ts` — responsive scaling helpers (letterboxing if needed)
- `src/main.ts` modified to start in MenuScene, not GameScene

**Acceptance:**
- Cold start lands on main menu. Click Play → fade to GameScene.
- Esc opens pause. Resume or Quit work.
- Resize the browser at any time: layout adapts cleanly without breaking gameplay.
- Cold load to playable: under 3 seconds on residential connection.

---

## M9 — Deployment

**Goal:** Live URL on Cloudflare Pages, published itch.io page, README and trailer.

**Steps:**
1. Run final `npm run build` and verify dist/ size and content
2. Cloudflare Pages: connect Git repo (push to GitHub first) → auto-deploy on push to `main`
3. itch.io: create project, upload web build as zip, configure embed settings (canvas size, fullscreen toggle)
4. Record 30-second trailer with OBS — opening, mid-run combat with mutations, boss phase 3
5. Capture 3 GIFs for README — primary cast, absorption + mutation offer, boss
6. README: overview, design notes pulling from spec, controls, credits, link to itch.io

**Acceptance:** Anyone with the public URL can play a full run end-to-end. itch.io page is live with README, GIFs, trailer.

---

## Risks Carried From Spec

These are tracked from spec §8 and revisited at each milestone end:

- **AI-gen sprite consistency** — first stress point at M7. If key art doesn't lock the style, stop and rebuild.
- **Active-cast feel** — first stress point at M2. If casting doesn't feel good after ~3 days of tuning, fall back to auto-attack hybrid.
- **Boss fight unfun** — first stress point at M5. If phase 2/3 not landing, cut to single-phase boss per cut list §9 item #6.
- **Browser perf** — continuous risk. Each milestone's playtest checklist includes a "200 entities at 60fps" check.

---

*End of master plan.*
