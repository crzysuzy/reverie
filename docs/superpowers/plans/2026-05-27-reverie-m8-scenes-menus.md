# REVERIE M8 — Scene Manager, Title Screen, Pause

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship the framing layer around the existing GameScene — a title screen, a pause overlay, and clean fade transitions between scenes. Cold-start to playable in under 2s.

**Architecture:** A new `SceneManager` owns the current scene and handles transition (cleanup + new scene enter + fade). `main.ts` is refactored to drive the manager instead of holding a hardcoded GameScene reference. The pause overlay lives inside GameScene (not a separate scene) so the world stays mounted and resumes in-place. Audio singleton state persists across scenes — music keeps playing on cold start through title and into gameplay.

**Tech Stack:** PixiJS 8 (Container, Sprite, Graphics, Text, Texture), TypeScript strict, Vitest. Reuses existing Audio singleton, TimeScale singleton, Input system, GameScene.reset(), and player.png / essence.png / bg-paper.png sprites.

**What M0–M7 delivered:**
- Full vertical slice: 6:30 of waves → boss → win/lose → Play Again, with audio, FX, gamepad, and AI-generated sprites for all 14 entities + paper-grain backdrop
- 188 tests passing
- `Scene` interface exists at `src/scenes/Scene.ts` (root/enter/exit/update/render)
- GameScene already has `reset()` for in-place restart
- main.ts wires Input + GameLoop + ticker; scene is hardcoded

**What M8 adds:**
- `SceneManager` to switch between TitleScene ↔ GameScene
- `TitleScene` — REVERIE title, tagline ("a wound that dreams"), hooded silhouette centerpiece, drifting essence particles, BEGIN button
- Pause overlay in GameScene (Esc toggle, Resume/Restart/Quit-to-Title buttons, audio duck)
- Fade transitions (200ms cross-fade via overlay)

---

## File Structure

**Create:**
- `src/scenes/SceneManager.ts` — owns current scene, handles `transition(newScene)`, drives fade overlay
- `src/scenes/TitleScene.ts` — title screen, drifting essences, BEGIN button
- `src/ui/TitleBackground.ts` — animated drifting-essence field for title scene
- `src/ui/PauseOverlay.ts` — dim + 3 buttons + label
- `src/ui/FadeOverlay.ts` — full-screen black rect that fades alpha for scene transitions
- `tests/scenes/SceneManager.test.ts` — transition state machine tests
- `tests/ui/TitleBackground.test.ts` — drifting-essence motion tests (pure logic)
- `tests/ui/PauseOverlay.test.ts` — button hit-test logic

**Modify:**
- `src/main.ts` — start in TitleScene via SceneManager; drive update/render through manager
- `src/scenes/Scene.ts` — add optional `onResize?(w, h): void` to interface for resize broadcasting
- `src/scenes/GameScene.ts` — add `paused` state + Esc toggle + PauseOverlay + accept `onQuitToTitle` callback from manager

---

## Producer Calls (Locked)

These are decisions I'm making as producer — do not relitigate without strong reason.

1. **Pause overlay lives inside GameScene, not as a separate scene.** Keeps the world mounted (resumes in-place), avoids re-entering GameScene which would interfere with the run timer. PauseScene would be over-engineering for a 6-min game.

2. **Audio singleton state persists across scenes.** Music starts on cold-load and plays continuously through title → game → game-over → back to title. No music swap. Already aligns with how `Audio` is built (process-wide singleton).

3. **Title centerpiece reuses player.png.** No new sprite generation — the existing hooded figure IS the visual language. Position it large + centered + low alpha (~0.5) so the title text reads on top.

4. **Tagline: "a wound that dreams"** — locked, user approved. Italic, bone color, beneath the title.

5. **Drifting essence field.** ~30 essence sprites at random positions, slow downward drift (10–20 px/s), wrap to top when leaving viewport. Pure decoration, no interaction. Renders behind the title text.

6. **Fade duration: 200ms each direction.** 200ms fade-out → swap scene → 200ms fade-in. Total 400ms transition feels deliberate without dragging.

7. **TimeScale.factor() to freeze on pause.** Set `TimeScale.pulse(0, 999)` to freeze; reset on resume. Cleanly reuses existing infrastructure. Audio ducks via `setDuckFactor(0.25)` while paused.

8. **Esc semantics on title screen: ignored.** Esc only pauses in GameScene. On title, Esc does nothing (no parent scene to escape to).

9. **Scope cuts** (from master plan):
   - ✂️ "How to Play" sub-screen — controls live in HUD
   - ✂️ "Credits" sub-screen — moves to M9
   - ✂️ Ultrawide/iPad portrait — canvas already resizes via `resizeTo: window`; verify don't break, no new layout code

10. **TDD coverage:**
    - SceneManager transition state machine (TDD)
    - Drifting essence wrap math (TDD)
    - Pause button hit-test (TDD)
    - Visuals + audio continuity playtest-verified

---

### Task M8.1: SceneManager + main.ts refactor

**Files:**
- Create: `src/scenes/SceneManager.ts`
- Create: `tests/scenes/SceneManager.test.ts`
- Modify: `src/scenes/Scene.ts`
- Modify: `src/main.ts`

- [ ] **Step 1: Tighten the Scene interface (add optional onResize)**

Edit `src/scenes/Scene.ts`:

```ts
import { Container } from 'pixi.js';

export interface Scene {
  readonly root: Container;
  enter(): void | Promise<void>;
  exit(): void;
  update(dt: number): void;
  render(alpha: number): void;
  /** Optional viewport resize hook — manager broadcasts on window resize. */
  onResize?(width: number, height: number): void;
}
```

- [ ] **Step 2: Write failing SceneManager tests**

Create `tests/scenes/SceneManager.test.ts`:

```ts
import { describe, it, expect, vi } from 'vitest';
import { Container } from 'pixi.js';
import { SceneManager } from '../../src/scenes/SceneManager';
import { Scene } from '../../src/scenes/Scene';

function makeScene(): Scene & { enterCalled: number; exitCalled: number } {
  let enterCalled = 0;
  let exitCalled = 0;
  return {
    root: new Container(),
    enter() { enterCalled++; },
    exit() { exitCalled++; },
    update() {},
    render() {},
    get enterCalled() { return enterCalled; },
    get exitCalled() { return exitCalled; },
  } as Scene & { enterCalled: number; exitCalled: number };
}

describe('SceneManager', () => {
  it('mounts initial scene on setInitial — calls enter, adds root to host', async () => {
    const host = new Container();
    const mgr = new SceneManager(host);
    const s = makeScene();
    await mgr.setInitial(s);
    expect(host.children.includes(s.root)).toBe(true);
    expect(s.enterCalled).toBe(1);
    expect(mgr.current).toBe(s);
  });

  it('transition exits old scene and enters new scene', async () => {
    const host = new Container();
    const mgr = new SceneManager(host);
    const a = makeScene();
    const b = makeScene();
    await mgr.setInitial(a);
    await mgr.transition(b);
    expect(a.exitCalled).toBe(1);
    expect(b.enterCalled).toBe(1);
    expect(host.children.includes(a.root)).toBe(false);
    expect(host.children.includes(b.root)).toBe(true);
    expect(mgr.current).toBe(b);
  });

  it('update/render delegate to current scene', async () => {
    const host = new Container();
    const mgr = new SceneManager(host);
    const s = makeScene();
    s.update = vi.fn();
    s.render = vi.fn();
    await mgr.setInitial(s);
    mgr.update(0.016);
    mgr.render(0.5);
    expect(s.update).toHaveBeenCalledWith(0.016);
    expect(s.render).toHaveBeenCalledWith(0.5);
  });

  it('onResize broadcasts to current scene if scene implements it', async () => {
    const host = new Container();
    const mgr = new SceneManager(host);
    const s = makeScene();
    s.onResize = vi.fn();
    await mgr.setInitial(s);
    mgr.onResize(800, 600);
    expect(s.onResize).toHaveBeenCalledWith(800, 600);
  });
});
```

- [ ] **Step 3: Run tests — expect failure (file not found)**

Run: `npx vitest run tests/scenes/SceneManager.test.ts`
Expected: FAIL with "Cannot find module"

- [ ] **Step 4: Implement SceneManager**

Create `src/scenes/SceneManager.ts`:

```ts
import { Container } from 'pixi.js';
import { Scene } from './Scene';

/**
 * Owns the active scene. `setInitial` mounts the first scene on cold start;
 * `transition` swaps to a new scene (exit old, enter new). Update/render
 * delegate to the current scene. Fade transitions wired in M8.4.
 */
export class SceneManager {
  current: Scene | null = null;

  constructor(private host: Container) {}

  async setInitial(scene: Scene): Promise<void> {
    this.current = scene;
    this.host.addChild(scene.root);
    await scene.enter();
  }

  async transition(next: Scene): Promise<void> {
    if (this.current) {
      this.current.exit();
      this.host.removeChild(this.current.root);
    }
    this.current = next;
    this.host.addChild(next.root);
    await next.enter();
  }

  update(dt: number): void {
    this.current?.update(dt);
  }

  render(alpha: number): void {
    this.current?.render(alpha);
  }

  onResize(width: number, height: number): void {
    this.current?.onResize?.(width, height);
  }
}
```

- [ ] **Step 5: Run tests — expect pass**

Run: `npx vitest run tests/scenes/SceneManager.test.ts`
Expected: PASS (4 tests)

- [ ] **Step 6: Refactor main.ts**

Edit `src/main.ts`:

```ts
import { Application, Assets, Container } from 'pixi.js';
import { GameLoop } from './core/GameLoop';
import { Time } from './core/Time';
import { Input } from './input/Input';
import { SceneManager } from './scenes/SceneManager';
import { TitleScene } from './scenes/TitleScene';
import { TimeScale } from './util/TimeScale';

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

  // Preload all sprite textures so Sprite.from(url) is synchronous in entity constructors.
  await Assets.load([
    '/assets/art/raw/player.png',
    '/assets/art/raw/husk.png',
    '/assets/art/raw/mote.png',
    '/assets/art/raw/splinter.png',
    '/assets/art/raw/effigy.png',
    '/assets/art/raw/echo.png',
    '/assets/art/raw/boss-awakening.png',
    '/assets/art/raw/boss-reaching.png',
    '/assets/art/raw/boss-unraveling.png',
    '/assets/art/raw/projectile-player.png',
    '/assets/art/raw/projectile-enemy.png',
    '/assets/art/raw/essence.png',
    '/assets/art/raw/mutation-orb.png',
    '/assets/art/raw/bg-paper.png',
  ]);

  const sceneRoot = new Container();
  app.stage.addChild(sceneRoot);

  const manager = new SceneManager(sceneRoot);
  const title = new TitleScene(() => manager.transition(makeGameScene()));
  await manager.setInitial(title);

  // makeGameScene is hoisted via function declaration; lazy-imports GameScene
  // to avoid pulling its full dependency graph on the title screen.
  function makeGameScene() {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { GameScene } = require('./scenes/GameScene');
    return new GameScene(() => manager.transition(new TitleScene(() => manager.transition(makeGameScene()))));
  }

  window.addEventListener('resize', () => {
    manager.onResize(window.innerWidth, window.innerHeight);
  });

  let lastT = performance.now();
  const loop = new GameLoop(
    (dt) => manager.update(dt),
    (alpha) => manager.render(alpha),
  );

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
}

start().catch((err) => {
  console.error(err);
  document.body.textContent = 'Failed to start. See console for details.';
});
```

> **Note on the require() hack:** the lazy require avoids a circular import between TitleScene → SceneManager → GameScene. The simpler/cleaner alternative is to import GameScene at top and pass a factory. **Use top-level static imports** for both TitleScene and GameScene — the implementer should replace the `require` with a normal `import { GameScene } from './scenes/GameScene';` at the top. The relationship is: main.ts owns both, neither knows about the other directly. Re-write so:
>
> ```ts
> const buildGameScene = () => new GameScene(() => manager.transition(buildTitleScene()));
> const buildTitleScene = (): TitleScene => new TitleScene(() => manager.transition(buildGameScene()));
> await manager.setInitial(buildTitleScene());
> ```
>
> `const` arrow functions are not hoisted, so declare `buildGameScene` first; TitleScene takes only an `onBegin` callback so the forward reference to `buildTitleScene` from inside `GameScene`'s quit-callback works because the arrow is invoked LATER, after both are defined.

- [ ] **Step 7: GameScene accepts onQuitToTitle callback (minimal stub for compile)**

Edit `src/scenes/GameScene.ts` constructor — add the callback param. The button wiring comes in M8.3, but the signature change must land here so main.ts type-checks.

```ts
export class GameScene implements Scene {
  // ... existing fields ...
  private onQuitToTitle: () => void;

  constructor(onQuitToTitle: () => void = () => {}) {
    this.onQuitToTitle = onQuitToTitle;
    this.crosshair = new Graphics()
      .moveTo(-8, 0).lineTo(8, 0)
      .moveTo(0, -8).lineTo(0, 8)
      .stroke({ color: 0xffe066, width: 2, alpha: 0.7 });
  }
  // ...
}
```

Default `() => {}` so existing tests that `new GameScene()` without args keep working.

- [ ] **Step 8: Add a placeholder TitleScene stub so main.ts compiles**

Create `src/scenes/TitleScene.ts` (placeholder — fully built out in M8.2):

```ts
import { Container, Graphics, Text } from 'pixi.js';
import { Scene } from './Scene';
import { Input } from '../input/Input';

export class TitleScene implements Scene {
  readonly root = new Container();
  private onBegin: () => void;

  constructor(onBegin: () => void) {
    this.onBegin = onBegin;
  }

  enter(): void {
    // Placeholder: simple "Press any key to start" text until M8.2 fills this in.
    const dim = new Graphics()
      .rect(0, 0, window.innerWidth, window.innerHeight)
      .fill({ color: 0x0a0612 });
    const label = new Text({
      text: 'REVERIE — press LMB to begin',
      style: { fill: 0xf0e8d8, fontSize: 36, fontFamily: 'Arial' },
    });
    label.anchor.set(0.5);
    label.position.set(window.innerWidth / 2, window.innerHeight / 2);
    this.root.addChild(dim, label);
  }

  exit(): void {
    this.root.removeChildren();
  }

  update(): void {
    if (Input.wasPressed('Mouse0')) this.onBegin();
  }

  render(): void {}
}
```

- [ ] **Step 9: Verify type-check + tests pass + dev server runs**

Run: `npx tsc --noEmit`
Expected: 0 errors

Run: `npx vitest run`
Expected: All tests pass (188 + 4 new = 192)

Run: `npm run dev` — open browser. Expected: dark screen with "REVERIE — press LMB to begin". Click → transitions to GameScene (full game starts).

- [ ] **Step 10: Commit**

```bash
git add src/scenes/SceneManager.ts src/scenes/TitleScene.ts src/scenes/Scene.ts src/scenes/GameScene.ts src/main.ts tests/scenes/SceneManager.test.ts
git commit -m "feat(scenes): SceneManager + TitleScene placeholder (M8.1)"
```

---

### Task M8.2: TitleScene full build

**Files:**
- Create: `src/ui/TitleBackground.ts`
- Create: `tests/ui/TitleBackground.test.ts`
- Modify: `src/scenes/TitleScene.ts`

**Goal:** Replace the placeholder TitleScene with the real one: paper-grain bg, hooded silhouette centerpiece, REVERIE title, tagline, drifting essence field, BEGIN button.

- [ ] **Step 1: Write failing TitleBackground tests**

Create `tests/ui/TitleBackground.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { TitleBackground } from '../../src/ui/TitleBackground';

describe('TitleBackground drift math', () => {
  it('essence drifts downward over time', () => {
    const bg = new TitleBackground(800, 600);
    const before = bg.essencePositions().map((p) => ({ x: p.x, y: p.y }));
    bg.update(1.0); // one full second
    const after = bg.essencePositions();
    // At least one essence moved downward (within wrap bounds)
    let movedDown = 0;
    for (let i = 0; i < before.length; i++) {
      // Account for wrap: if "after" suddenly above viewport, it wrapped — treat as moved.
      const b = before[i]!;
      const a = after[i]!;
      if (a.y > b.y || a.y < 0) movedDown++;
    }
    expect(movedDown).toBeGreaterThan(0);
  });

  it('essence wraps to top when leaving bottom of viewport', () => {
    const bg = new TitleBackground(800, 600);
    // Force one essence to bottom edge, then update past it.
    bg.forcePosition(0, 400, 595);
    bg.update(2.0); // 2s at 10-20px/s drift = ~20-40px → past 600
    const p = bg.essencePositions()[0]!;
    expect(p.y).toBeLessThan(0);
  });

  it('essence count matches initial spawn count', () => {
    const bg = new TitleBackground(800, 600);
    expect(bg.essencePositions().length).toBe(30);
  });
});
```

- [ ] **Step 2: Run tests — expect failure**

Run: `npx vitest run tests/ui/TitleBackground.test.ts`
Expected: FAIL with "Cannot find module"

- [ ] **Step 3: Implement TitleBackground**

Create `src/ui/TitleBackground.ts`:

```ts
import { Container, Sprite, TilingSprite, Texture } from 'pixi.js';

const ESSENCE_COUNT = 30;
const ESSENCE_DRIFT_MIN = 10; // px/s
const ESSENCE_DRIFT_MAX = 20; // px/s
const ESSENCE_HEIGHT = 18;
const ESSENCE_TINT = 0xc0a0ff;
const ESSENCE_ALPHA = 0.35;
const BG_EXTENT = 10000;

interface EssenceInst {
  sprite: Sprite;
  speed: number;
}

/**
 * Title screen animated background: paper-grain TilingSprite + slowly drifting
 * essence sprites that wrap to top when leaving the bottom.
 */
export class TitleBackground {
  readonly container = new Container();
  private essences: EssenceInst[] = [];
  private viewportHeight: number;

  constructor(width: number, height: number) {
    this.viewportHeight = height;

    const bg = new TilingSprite({
      texture: Texture.from('/assets/art/raw/bg-paper.png'),
      width: BG_EXTENT,
      height: BG_EXTENT,
    });
    bg.position.set(-BG_EXTENT / 2, -BG_EXTENT / 2);
    bg.alpha = 0.4;
    this.container.addChild(bg);

    for (let i = 0; i < ESSENCE_COUNT; i++) {
      const s = Sprite.from('/assets/art/raw/essence.png');
      s.anchor.set(0.5, 0.5);
      s.height = ESSENCE_HEIGHT;
      s.scale.x = s.scale.y;
      s.tint = ESSENCE_TINT;
      s.alpha = ESSENCE_ALPHA;
      s.position.set(Math.random() * width, Math.random() * height);
      const speed = ESSENCE_DRIFT_MIN + Math.random() * (ESSENCE_DRIFT_MAX - ESSENCE_DRIFT_MIN);
      this.essences.push({ sprite: s, speed });
      this.container.addChild(s);
    }
  }

  /** Advance drift positions; wrap essences leaving the bottom to above the top. */
  update(dt: number): void {
    for (const e of this.essences) {
      e.sprite.position.y += e.speed * dt;
      if (e.sprite.position.y > this.viewportHeight + ESSENCE_HEIGHT) {
        e.sprite.position.y = -ESSENCE_HEIGHT;
      }
    }
  }

  resize(width: number, height: number): void {
    this.viewportHeight = height;
    // Re-distribute x positions evenly on resize to keep coverage.
    for (const e of this.essences) {
      e.sprite.position.x = Math.random() * width;
    }
  }

  /** Test helper: read positions. */
  essencePositions(): { x: number; y: number }[] {
    return this.essences.map((e) => ({ x: e.sprite.position.x, y: e.sprite.position.y }));
  }

  /** Test helper: pin one essence to a specific position. */
  forcePosition(index: number, x: number, y: number): void {
    const e = this.essences[index];
    if (e) e.sprite.position.set(x, y);
  }
}
```

- [ ] **Step 4: Run tests — expect pass**

Run: `npx vitest run tests/ui/TitleBackground.test.ts`
Expected: PASS (3 tests)

- [ ] **Step 5: Replace TitleScene placeholder with real build**

Edit `src/scenes/TitleScene.ts`:

```ts
import { Container, Graphics, Sprite, Text } from 'pixi.js';
import { Scene } from './Scene';
import { Input } from '../input/Input';
import { TitleBackground } from '../ui/TitleBackground';

const TITLE_FONT_SIZE = 96;
const TAGLINE_FONT_SIZE = 22;
const BTN_WIDTH = 240;
const BTN_HEIGHT = 64;
const BTN_RADIUS = 8;
const SILHOUETTE_HEIGHT = 360;
const COLOR_BONE = 0xf0e8d8;
const COLOR_PALE_YELLOW = 0xf4d878;
const COLOR_INK = 0x1a0e26;

export class TitleScene implements Scene {
  readonly root = new Container();
  private bg!: TitleBackground;
  private silhouette!: Sprite;
  private titleText!: Text;
  private taglineText!: Text;
  private btn!: Graphics;
  private btnLabel!: Text;
  private btnPos = { x: 0, y: 0, w: BTN_WIDTH, h: BTN_HEIGHT };
  private onBegin: () => void;
  private viewportWidth = window.innerWidth;
  private viewportHeight = window.innerHeight;
  private clicked = false;

  constructor(onBegin: () => void) {
    this.onBegin = onBegin;
  }

  enter(): void {
    this.bg = new TitleBackground(this.viewportWidth, this.viewportHeight);
    this.root.addChild(this.bg.container);

    this.silhouette = Sprite.from('/assets/art/raw/player.png');
    this.silhouette.anchor.set(0.5, 0.5);
    this.silhouette.height = SILHOUETTE_HEIGHT;
    this.silhouette.scale.x = this.silhouette.scale.y;
    this.silhouette.alpha = 0.5;
    this.root.addChild(this.silhouette);

    this.titleText = new Text({
      text: 'REVERIE',
      style: {
        fill: COLOR_BONE,
        fontSize: TITLE_FONT_SIZE,
        fontFamily: 'Arial',
        fontWeight: 'bold',
        letterSpacing: 12,
      },
    });
    this.titleText.anchor.set(0.5);
    this.root.addChild(this.titleText);

    this.taglineText = new Text({
      text: 'a wound that dreams',
      style: {
        fill: COLOR_BONE,
        fontSize: TAGLINE_FONT_SIZE,
        fontFamily: 'Arial',
        fontStyle: 'italic',
        letterSpacing: 3,
      },
    });
    this.taglineText.anchor.set(0.5);
    this.taglineText.alpha = 0.85;
    this.root.addChild(this.taglineText);

    this.btn = new Graphics();
    this.btnLabel = new Text({
      text: 'BEGIN',
      style: {
        fill: COLOR_INK,
        fontSize: 24,
        fontFamily: 'Arial',
        fontWeight: 'bold',
        letterSpacing: 4,
      },
    });
    this.btnLabel.anchor.set(0.5);
    this.root.addChild(this.btn, this.btnLabel);

    this.layout();
  }

  private layout(): void {
    const w = this.viewportWidth;
    const h = this.viewportHeight;
    const cx = w / 2;

    // Vertical layout: title (~25% from top), silhouette behind (centered),
    // tagline below title, button at ~75% from top.
    this.silhouette.position.set(cx, h * 0.5);
    this.titleText.position.set(cx, h * 0.28);
    this.taglineText.position.set(cx, h * 0.28 + TITLE_FONT_SIZE * 0.75);

    const btnX = cx - BTN_WIDTH / 2;
    const btnY = h * 0.78;
    this.btnPos = { x: btnX, y: btnY, w: BTN_WIDTH, h: BTN_HEIGHT };
    this.btn.clear();
    this.btn.roundRect(btnX, btnY, BTN_WIDTH, BTN_HEIGHT, BTN_RADIUS).fill({ color: COLOR_PALE_YELLOW });
    this.btnLabel.position.set(btnX + BTN_WIDTH / 2, btnY + BTN_HEIGHT / 2);
  }

  exit(): void {
    this.root.removeChildren();
  }

  update(dt: number): void {
    this.bg.update(dt);
    if (this.clicked) return;
    if (Input.wasPressed('Mouse0')) {
      const m = Input.mousePos();
      const inside =
        m.x >= this.btnPos.x &&
        m.x <= this.btnPos.x + this.btnPos.w &&
        m.y >= this.btnPos.y &&
        m.y <= this.btnPos.y + this.btnPos.h;
      if (inside) {
        this.clicked = true;
        this.onBegin();
      }
    }
  }

  render(): void {}

  onResize(width: number, height: number): void {
    this.viewportWidth = width;
    this.viewportHeight = height;
    this.bg.resize(width, height);
    this.layout();
  }
}
```

- [ ] **Step 6: Verify type-check + tests + playtest**

Run: `npx tsc --noEmit` → 0 errors
Run: `npx vitest run` → 195 passing (192 + 3 new)
Run: `npm run dev` — open browser. Expected:
- Title screen with REVERIE in bone, "a wound that dreams" italic below
- Faded hooded figure visible behind title
- Drifting essence particles slowly moving downward
- Pale-yellow BEGIN button at lower-center
- Click BEGIN → transitions to gameplay

- [ ] **Step 7: Commit**

```bash
git add src/ui/TitleBackground.ts src/scenes/TitleScene.ts tests/ui/TitleBackground.test.ts
git commit -m "feat(scenes): full TitleScene with drifting essences + BEGIN (M8.2)"
```

---

### Task M8.3: Pause overlay

**Files:**
- Create: `src/ui/PauseOverlay.ts`
- Create: `tests/ui/PauseOverlay.test.ts`
- Modify: `src/scenes/GameScene.ts`

**Goal:** Esc toggles a pause overlay inside GameScene. While paused, game updates are frozen, audio ducks, and three buttons offer Resume / Restart / Quit to Title.

- [ ] **Step 1: Write failing PauseOverlay tests**

Create `tests/ui/PauseOverlay.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { PauseOverlay } from '../../src/ui/PauseOverlay';

describe('PauseOverlay button hit-test', () => {
  it('hitTest returns null when no button is hit', () => {
    const p = new PauseOverlay();
    p.open(800, 600);
    expect(p.hitTest(0, 0)).toBeNull();
  });

  it('hitTest returns "resume" when resume button is clicked', () => {
    const p = new PauseOverlay();
    p.open(800, 600);
    const rect = p.getButtonRect('resume');
    expect(p.hitTest(rect.x + rect.w / 2, rect.y + rect.h / 2)).toBe('resume');
  });

  it('hitTest returns "restart" when restart button is clicked', () => {
    const p = new PauseOverlay();
    p.open(800, 600);
    const rect = p.getButtonRect('restart');
    expect(p.hitTest(rect.x + rect.w / 2, rect.y + rect.h / 2)).toBe('restart');
  });

  it('hitTest returns "quit" when quit button is clicked', () => {
    const p = new PauseOverlay();
    p.open(800, 600);
    const rect = p.getButtonRect('quit');
    expect(p.hitTest(rect.x + rect.w / 2, rect.y + rect.h / 2)).toBe('quit');
  });

  it('hitTest returns null when overlay is closed', () => {
    const p = new PauseOverlay();
    p.open(800, 600);
    p.close();
    const rect = p.getButtonRect('resume');
    expect(p.hitTest(rect.x + rect.w / 2, rect.y + rect.h / 2)).toBeNull();
  });
});
```

- [ ] **Step 2: Run tests — expect failure**

Run: `npx vitest run tests/ui/PauseOverlay.test.ts`
Expected: FAIL with "Cannot find module"

- [ ] **Step 3: Implement PauseOverlay**

Create `src/ui/PauseOverlay.ts`:

```ts
import { Container, Graphics, Text } from 'pixi.js';

const BTN_WIDTH = 240;
const BTN_HEIGHT = 52;
const BTN_GAP = 16;
const BTN_RADIUS = 8;
const TITLE_OFFSET_Y = -160;
const COLOR_BONE = 0xf0e8d8;
const COLOR_PALE_YELLOW = 0xf4d878;
const COLOR_INK = 0x1a0e26;

export type PauseAction = 'resume' | 'restart' | 'quit';

interface ButtonInst {
  key: PauseAction;
  label: string;
  rect: { x: number; y: number; w: number; h: number };
  graphics: Graphics;
  text: Text;
}

/**
 * In-game pause overlay. Dim + title + 3 buttons (Resume / Restart / Quit to Title).
 * Owner (GameScene) drives open/close and reads `hitTest(mouseX, mouseY)` on click.
 */
export class PauseOverlay {
  readonly container = new Container();
  private dim: Graphics;
  private titleText: Text;
  private buttons: ButtonInst[] = [];

  constructor() {
    this.dim = new Graphics();
    this.titleText = new Text({
      text: 'PAUSED',
      style: {
        fill: COLOR_BONE,
        fontSize: 56,
        fontFamily: 'Arial',
        fontWeight: 'bold',
        letterSpacing: 8,
      },
    });
    this.titleText.anchor.set(0.5);

    this.buttons = (['resume', 'restart', 'quit'] as const).map((key) => ({
      key,
      label: key === 'resume' ? 'RESUME' : key === 'restart' ? 'RESTART' : 'QUIT TO TITLE',
      rect: { x: 0, y: 0, w: BTN_WIDTH, h: BTN_HEIGHT },
      graphics: new Graphics(),
      text: new Text({
        text: '',
        style: { fill: COLOR_INK, fontSize: 20, fontFamily: 'Arial', fontWeight: 'bold', letterSpacing: 3 },
      }),
    }));
    for (const b of this.buttons) {
      b.text.text = b.label;
      b.text.anchor.set(0.5);
    }

    this.container.addChild(this.dim, this.titleText);
    for (const b of this.buttons) this.container.addChild(b.graphics, b.text);
    this.container.visible = false;
  }

  open(viewportWidth: number, viewportHeight: number): void {
    this.container.visible = true;

    this.dim.clear();
    this.dim.rect(0, 0, viewportWidth, viewportHeight).fill({ color: 0x000000, alpha: 0.65 });

    const cx = viewportWidth / 2;
    const cy = viewportHeight / 2;
    this.titleText.position.set(cx, cy + TITLE_OFFSET_Y);

    const totalH = BTN_HEIGHT * this.buttons.length + BTN_GAP * (this.buttons.length - 1);
    const startY = cy - totalH / 2 + 40;
    for (let i = 0; i < this.buttons.length; i++) {
      const b = this.buttons[i]!;
      const x = cx - BTN_WIDTH / 2;
      const y = startY + i * (BTN_HEIGHT + BTN_GAP);
      b.rect = { x, y, w: BTN_WIDTH, h: BTN_HEIGHT };
      b.graphics.clear();
      b.graphics.roundRect(x, y, BTN_WIDTH, BTN_HEIGHT, BTN_RADIUS).fill({ color: COLOR_PALE_YELLOW });
      b.text.position.set(x + BTN_WIDTH / 2, y + BTN_HEIGHT / 2);
    }
  }

  close(): void {
    this.container.visible = false;
  }

  isOpen(): boolean {
    return this.container.visible;
  }

  hitTest(mx: number, my: number): PauseAction | null {
    if (!this.container.visible) return null;
    for (const b of this.buttons) {
      const r = b.rect;
      if (mx >= r.x && mx <= r.x + r.w && my >= r.y && my <= r.y + r.h) return b.key;
    }
    return null;
  }

  /** Test helper. */
  getButtonRect(key: PauseAction): { x: number; y: number; w: number; h: number } {
    const b = this.buttons.find((x) => x.key === key)!;
    return b.rect;
  }

  resize(width: number, height: number): void {
    if (!this.container.visible) return;
    this.open(width, height);
  }
}
```

- [ ] **Step 4: Run tests — expect pass**

Run: `npx vitest run tests/ui/PauseOverlay.test.ts`
Expected: PASS (5 tests)

- [ ] **Step 5: Wire pause into GameScene**

Edit `src/scenes/GameScene.ts`:

Add imports at top:
```ts
import { PauseOverlay } from '../ui/PauseOverlay';
```

Add field near other overlays (around line 92):
```ts
private pauseOverlay = new PauseOverlay();
```

Extend sceneState union (around line 85):
```ts
private sceneState: 'playing' | 'paused' | 'picking' | 'won' | 'dying' | 'dead' = 'playing';
```

In `enter()`, add to `this.ui`:
```ts
this.ui.addChild(this.pauseOverlay.container);
```

In `recenter()`, add:
```ts
this.pauseOverlay.resize(window.innerWidth, window.innerHeight);
```

Add a new method `onResize` (matches the Scene interface optional):
```ts
onResize(width: number, height: number): void {
  this.baseX = width / 2;
  this.baseY = height / 2;
  this.hud.resize(width, height);
  this.picker.resize(width, height);
  this.deathOverlay.resize(width, height);
  this.vignette.resize(width, height);
  this.pauseOverlay.resize(width, height);
}
```

(Replace the existing window resize listener registered in enter() to call onResize instead — actually the manager broadcasts onResize now via main.ts, so REMOVE the `window.addEventListener('resize', ...)` line from enter() and let the manager handle it.)

In `update(dt)`, at the very top — handle Esc toggle BEFORE any other state checks. Only allow pause from 'playing':

```ts
update(dt: number): void {
  // Esc toggles pause from the playing state. While paused, freeze update entirely.
  if (this.sceneState === 'playing' && Input.wasPressed('Escape')) {
    this.sceneState = 'paused';
    this.pauseOverlay.open(window.innerWidth, window.innerHeight);
    Audio.setDuckFactor(0.25);
    return;
  }
  if (this.sceneState === 'paused') {
    if (Input.wasPressed('Escape')) {
      this.sceneState = 'playing';
      this.pauseOverlay.close();
      Audio.setDuckFactor(1);
      return;
    }
    if (Input.wasPressed('Mouse0')) {
      const m = Input.mousePos();
      const action = this.pauseOverlay.hitTest(m.x, m.y);
      if (action === 'resume') {
        this.sceneState = 'playing';
        this.pauseOverlay.close();
        Audio.setDuckFactor(1);
        Audio.play('ui-click', { volume: 0.5 });
      } else if (action === 'restart') {
        Audio.play('ui-click', { volume: 0.5 });
        Audio.setDuckFactor(1);
        this.reset();
      } else if (action === 'quit') {
        Audio.play('ui-click', { volume: 0.5 });
        Audio.setDuckFactor(1);
        this.onQuitToTitle();
      }
    }
    return; // freeze entire update while paused
  }

  // ... existing 'dying' block, 'dead' block, etc. — unchanged ...
}
```

In `reset()`, also close the pause overlay and restore duck factor:

```ts
// Overlays.
this.picker.close();
this.runComplete.close();
this.deathOverlay.close();
this.pauseOverlay.close();
Audio.setDuckFactor(1);
this.sceneState = 'playing';
```

Verify `Input.wasPressed('Escape')` works — the Input layer uses KeyboardEvent.code, so `'Escape'` is correct.

- [ ] **Step 6: Verify**

Run: `npx tsc --noEmit` → 0 errors
Run: `npx vitest run` → 200 passing (195 + 5 new)
Run: `npm run dev` — open browser, click BEGIN, start playing, press Esc.
- Pause overlay appears with PAUSED title and 3 buttons
- Music ducks audibly while paused
- Game world is frozen — projectiles don't move, enemies don't move, timer stops
- Click RESUME → returns to play, music restores
- Press Esc again instead → same as resume
- Click RESTART → fresh run starts, still in GameScene
- Click QUIT TO TITLE → transitions back to title screen, click BEGIN → fresh run

- [ ] **Step 7: Commit**

```bash
git add src/ui/PauseOverlay.ts tests/ui/PauseOverlay.test.ts src/scenes/GameScene.ts
git commit -m "feat(scenes): pause overlay with Resume/Restart/Quit (M8.3)"
```

---

### Task M8.4: Fade transitions between scenes

**Files:**
- Create: `src/ui/FadeOverlay.ts`
- Modify: `src/scenes/SceneManager.ts`
- Modify: `tests/scenes/SceneManager.test.ts` (extend with fade tests)

**Goal:** SceneManager.transition() does a 200ms fade-out → swap → 200ms fade-in via a black overlay that lives at the host level (above all scene roots).

- [ ] **Step 1: Implement FadeOverlay**

Create `src/ui/FadeOverlay.ts`:

```ts
import { Container, Graphics } from 'pixi.js';

const FADE_DURATION = 0.2; // seconds per direction

/**
 * Full-screen black overlay used by SceneManager for fade transitions.
 * `fadeOut()` and `fadeIn()` return Promises that resolve when the tween completes.
 */
export class FadeOverlay {
  readonly container = new Container();
  private rect: Graphics;
  private width = window.innerWidth;
  private height = window.innerHeight;

  constructor() {
    this.rect = new Graphics();
    this.container.addChild(this.rect);
    this.resize(this.width, this.height);
    this.rect.alpha = 0;
  }

  resize(width: number, height: number): void {
    this.width = width;
    this.height = height;
    this.rect.clear();
    this.rect.rect(0, 0, width, height).fill({ color: 0x000000 });
  }

  /** Fade from alpha 0 → 1 over FADE_DURATION. Resolves at full black. */
  fadeOut(): Promise<void> {
    return this.tween(0, 1);
  }

  /** Fade from alpha 1 → 0 over FADE_DURATION. Resolves at fully transparent. */
  fadeIn(): Promise<void> {
    return this.tween(1, 0);
  }

  private tween(from: number, to: number): Promise<void> {
    return new Promise((resolve) => {
      this.rect.alpha = from;
      const startT = performance.now();
      const step = () => {
        const now = performance.now();
        const t = Math.min(1, (now - startT) / 1000 / FADE_DURATION);
        this.rect.alpha = from + (to - from) * t;
        if (t >= 1) resolve();
        else requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
  }
}
```

- [ ] **Step 2: Add fade to SceneManager.transition**

Edit `src/scenes/SceneManager.ts`:

```ts
import { Container } from 'pixi.js';
import { Scene } from './Scene';
import { FadeOverlay } from '../ui/FadeOverlay';

export class SceneManager {
  current: Scene | null = null;
  private fade: FadeOverlay;
  private transitioning = false;

  constructor(private host: Container) {
    this.fade = new FadeOverlay();
    // Add fade overlay LAST so it renders above all scene roots.
    // (We add it lazily on first transition to avoid forcing it into setInitial.)
  }

  async setInitial(scene: Scene): Promise<void> {
    this.current = scene;
    this.host.addChild(scene.root);
    await scene.enter();
    this.ensureFadeOnTop();
  }

  async transition(next: Scene): Promise<void> {
    if (this.transitioning) return;
    this.transitioning = true;
    this.ensureFadeOnTop();
    await this.fade.fadeOut();
    if (this.current) {
      this.current.exit();
      this.host.removeChild(this.current.root);
    }
    this.current = next;
    this.host.addChild(next.root);
    this.ensureFadeOnTop(); // re-promote above new scene
    await next.enter();
    await this.fade.fadeIn();
    this.transitioning = false;
  }

  private ensureFadeOnTop(): void {
    if (this.host.children.includes(this.fade.container)) {
      this.host.removeChild(this.fade.container);
    }
    this.host.addChild(this.fade.container);
  }

  update(dt: number): void {
    this.current?.update(dt);
  }

  render(alpha: number): void {
    this.current?.render(alpha);
  }

  onResize(width: number, height: number): void {
    this.current?.onResize?.(width, height);
    this.fade.resize(width, height);
  }
}
```

- [ ] **Step 3: Run existing tests — verify they still pass**

Run: `npx vitest run tests/scenes/SceneManager.test.ts`
Expected: PASS (the existing 4 tests still pass — transitions complete, just take ~400ms each due to real-time fade. Vitest test environment uses jsdom; `requestAnimationFrame` is polyfilled and timing should resolve normally.)

If tests hang or take too long, the implementer may need to mock FadeOverlay in tests (the existing tests construct SceneManager directly — they don't actually trigger transitions, so the fade overlay is just constructed but never tweened). Re-run to confirm.

- [ ] **Step 4: Playtest**

Run: `npm run dev` — cold start. Expected:
- Brief fade-in at app start (smooth, not jarring)
- Click BEGIN — fade-out 200ms → game starts → fade-in 200ms
- Quit to title from pause — fade-out → title → fade-in
- Lose/win → Play Again — instant reset (Play Again uses reset(), NOT transition; verify this is desired behavior — reset is in-scene and doesn't fade)

- [ ] **Step 5: Commit**

```bash
git add src/ui/FadeOverlay.ts src/scenes/SceneManager.ts
git commit -m "feat(scenes): 200ms fade transitions between scenes (M8.4)"
```

---

### Task M8.5: Acceptance playtest + tuning

**Files:**
- Modify: any from M8.1–M8.4 as needed for tuning

**Goal:** Run the full M8 acceptance checklist with the user. Fix any rough edges before declaring M8 shipped.

- [ ] **Step 1: Run full acceptance**

Cold start: `npm run dev` → browser

**Title screen:**
- [ ] REVERIE title in bone color, large, with letterspacing
- [ ] "a wound that dreams" italic tagline below
- [ ] Hooded silhouette faded behind title (~50% alpha)
- [ ] Drifting essence particles, slow downward motion, wrapping cleanly
- [ ] Paper-grain texture visible
- [ ] BEGIN button in pale yellow, click → fade → game starts
- [ ] Music starts on title (continues into game without re-starting)

**Pause:**
- [ ] Esc opens pause overlay during gameplay
- [ ] Music ducks audibly while paused
- [ ] World is fully frozen — no movement, no timer advance
- [ ] Resume button restores
- [ ] Esc-again equivalent to Resume
- [ ] Restart button resets the run in place
- [ ] Quit to Title fades → returns to title screen
- [ ] Cannot pause during 'picking' (mutation pick), 'dying', 'dead', 'won' states

**Transitions:**
- [ ] Fade-out → fade-in feels smooth, no flicker
- [ ] During fade, no inputs leak through
- [ ] No double-transition if user clicks rapidly

**Regression check (nothing broke from M0-M7):**
- [ ] Player movement, dodge, cast all work
- [ ] All 5 enemy types spawn and behave correctly
- [ ] Boss spawns at 6:30, phase transitions visual + slow-mo
- [ ] Mutation picker, win screen, death screen all work
- [ ] Audio, FX, vignette, chromatic aberration all work
- [ ] Resize browser → all overlays + HUD reposition correctly

- [ ] **Step 2: Address any issues**

If anything in the checklist fails, fix in place — tuning constants, button positions, fade durations.

- [ ] **Step 3: Run tests + final commit**

Run: `npx vitest run` → expect all green
Run: `npx tsc --noEmit` → expect 0 errors

```bash
git add <any tuning files>
git commit -m "tune(m8): acceptance pass — <specific tuning notes>"
```

If no tuning needed, skip the commit.

- [ ] **Step 4: Update project memory**

After acceptance, note in memory that M8 shipped. Next milestone: M9 (deployment + portfolio polish).

---

## Self-Review (done before user execution)

**Spec coverage:**
- ✅ SceneManager + Scene interface — M8.1
- ✅ TitleScene with art + animation + button — M8.2
- ✅ Pause overlay + Esc + 3 buttons + freeze + duck — M8.3
- ✅ Fade transitions — M8.4
- ✅ Playtest + tuning — M8.5
- ✅ Producer-locked scope cuts (How to Play, Credits, responsive layout) called out explicitly

**Placeholder scan:**
- No "TBD" or "implement later"
- M8.1 step 6 had a `require()` hack that I replaced inline with the correct `const buildGameScene = () => ...` pattern — both versions appear in the doc with a note that the second is preferred. Implementer should use the second pattern.

**Type consistency:**
- `Scene.onResize?(w, h): void` — referenced consistently
- `PauseAction = 'resume' | 'restart' | 'quit'` — used in tests + implementation
- `GameScene` constructor signature gains `onQuitToTitle: () => void = () => {}` — default value lets existing tests compile unchanged
- Audio duck during pause uses `Audio.setDuckFactor(0.25)` directly (sticky), NOT `triggerDuck()` which is the time-decaying envelope — these are different methods on AudioManager

**Known wrinkle:**
- Fade tween uses `performance.now()` + `requestAnimationFrame`, so it's wall-clock — independent of TimeScale. Intentional: transitions should not slow during slow-mo pulses.

---

## Execution Handoff

Plan complete. Two execution options:

1. **Subagent-Driven (recommended)** — I dispatch a fresh subagent per task, review between tasks
2. **Inline** — I execute tasks one-by-one in this session

We've been using subagent-driven through M7. Sticking with that unless user requests otherwise.
