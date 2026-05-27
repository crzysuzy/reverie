# REVERIE M9 — Deployment + Portfolio Polish

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship REVERIE publicly. By the end of M9, the game is live at `reverie.pages.dev` (free Cloudflare subdomain) AND mirrored on itch.io, with proper page metadata, a credits modal on the title screen, a polished README on GitHub, and a 30-second trailer clip for the itch page.

**Architecture:** No new gameplay code. M9 is operational + presentation work — git/GitHub setup, Cloudflare Pages config, page meta in `index.html`, one new UI overlay (CreditsModal), favicon and OG image generation, README authoring, itch.io page setup, screen recording. The build artifact (`dist/`) is what we deploy — `npm run build` produces it via Vite's standard config.

**Tech Stack:** Vite production build (existing), Cloudflare Pages (free tier), GitHub (free public repo), itch.io (free indie hosting), OBS Studio (free screen recorder).

**What M0-M8 delivered:**
- Complete vertical slice: title → 6:30 of gameplay → boss → win/lose → Play Again
- 200 tests passing, type-checked clean
- AI-gen art for all 14 entities + paper-grain backdrop
- Full audio, FX, gamepad support
- Scene framing: title screen, pause overlay, fade transitions

**What M9 adds:**
- Repo on GitHub at `github.com/<susan-username>/reverie` (or similar)
- Live URL at `reverie.pages.dev` (auto-deploys on every push to `master`)
- Page metadata: title, favicon, OG image, description
- Credits modal accessible from title screen
- README.md for the repo
- itch.io page with embed of the same build
- 30s gameplay trailer

---

## Producer Calls (Locked)

These are decisions I'm making as producer — do not relitigate without strong reason.

1. **Free hosting tier.** Cloudflare Pages free tier covers our needs entirely — unlimited bandwidth, custom domains, automatic HTTPS, no cold-starts. Susan confirmed `reverie.pages.dev`. No paid infrastructure for V1.

2. **Public GitHub repo.** Portfolio piece — needs to be visible to recruiters/hiring managers. Repo name: `reverie` (short, brandable). Susan owns it under her existing account.

3. **Credits modal scope.** Lists: Susan Suh as creator, tech stack (PixiJS, Howler, TypeScript, Vite), audio sources (Freesound CC0 + 2 CC-BY with attribution per CC-BY license), AI art generated with Gemini (no model attribution required for AI-gen). Single scrollable modal, ESC or click-outside to close. No "Special Thanks" or padding.

4. **Favicon.** Generate from the existing mutation-orb.png — small purple-tinted orb, 32×32 PNG. Reuses art language without new generation.

5. **OG image.** A 1200×630 PNG composed from the title screen at a deliberate moment — title text + hooded silhouette + paper grain. Capture once via OBS at the title screen, crop to 1200×630.

6. **README structure** — short, recruiter-readable, not a 500-line wall:
   - One-line tagline
   - Hero image (OG image)
   - "Play it" link (the deployed URL)
   - Controls
   - Tech stack
   - 1-paragraph design synopsis
   - Credits/license

7. **itch.io scope.** Mirror only — same build, embedded as HTML5. Description borrowed from README. One screenshot + one short GIF. No paid pricing (free download / free play).

8. **Trailer scope.** 30 seconds, no narration, no music edit (game music continues throughout). Three beats: opening (player + early enemies), mid-run (mutations stacked + projectile color blending visible), boss phase 3 (spiral fire + DPS check). Recorded with OBS at 1080p60. Export as MP4 for itch + GIF for README.

9. **No analytics, no auth, no leaderboard.** Stays out of scope (spec § 10). Don't propose them.

10. **Bundle audit decision.** Run `npm run build` once at M9.1, log the dist size. If under 5MB total → ship as-is. Over 5MB → add lazy audio loading or atlas-pack art. **My call: I expect under 3MB given Vite's tree-shaking. Skip optimization unless the actual measurement says otherwise.**

---

## File Structure

**Create:**
- `src/ui/CreditsModal.ts` — credits overlay UI
- `tests/ui/CreditsModal.test.ts` — modal open/close + close-button hit-test
- `public/favicon.png` — 32×32 favicon (generated from mutation-orb.png)
- `public/og-image.png` — 1200×630 social card (captured from title screen)
- `README.md` — repo README (top-level, not docs/)
- `LICENSE` — MIT license (standard portfolio-piece choice)

**Modify:**
- `src/scenes/TitleScene.ts` — add a small "Credits" link/button → opens modal
- `index.html` — `<title>`, favicon link, OG meta tags, description meta
- (none for vite.config.ts — default build config is fine)

**Created externally (not in repo):**
- GitHub repo `reverie` under Susan's account
- Cloudflare Pages project linked to that repo
- itch.io project page
- 30s trailer MP4 + GIF (the source MP4 goes on itch.io, the GIF embeds in README)

---

### Task M9.1: Bundle audit + GitHub push + Cloudflare Pages deploy

**Files:**
- Create: `README.md` (initial stub — full polish in M9.5)
- Create: `LICENSE`
- Create: `.github/workflows/` — NOT NEEDED (Cloudflare Pages auto-builds; no GitHub Actions required)

**Note:** This task requires Susan's manual involvement at two points: creating the GitHub repo via gh CLI or the web UI, and connecting the Cloudflare Pages project. I'll guide her through both.

- [ ] **Step 1: Verify production build works**

Run: `npm run build`
Expected: Vite produces `dist/` with `index.html`, JS bundle(s), CSS, and copied `assets/` + `public/` content. Check the `dist/` size:

```bash
du -sh dist/  # or `ls -la dist/` on Windows
```

If under 5MB total → continue. If over → STOP and report; we may need to lazy-load audio or pack art.

- [ ] **Step 2: Smoke-test the build locally**

Run: `npm run preview` (or `npx vite preview`)
Expected: Game runs identically to dev mode at http://localhost:4173. Click through title → game → pause → quit → title. Confirm music + sfx + sprites all work.

- [ ] **Step 3: Create LICENSE file**

Create `LICENSE` at repo root:

```
MIT License

Copyright (c) 2026 Susan Suh

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

- [ ] **Step 4: Create initial README.md stub**

Create `README.md` at repo root — full version comes in M9.5; this is just enough for the repo not to look empty:

```markdown
# REVERIE

A surreal top-down twin-stick action roguelike for the browser.

🎮 **[Play it →](https://reverie.pages.dev)**

Built with PixiJS + TypeScript + Vite. Made by Susan Suh.

(Full README + screenshots coming — currently shipping.)
```

- [ ] **Step 5: Author guides Susan through GitHub repo creation**

Susan needs to:
1. Log into GitHub
2. Create a new public repo named `reverie` (no description needed yet, no .gitignore/README — the local repo already has both)
3. Copy the repo URL (looks like `git@github.com:<her-username>/reverie.git` or `https://github.com/<her-username>/reverie.git`)
4. Paste the URL to me

Once URL is known, I run:

```bash
git remote add origin <url>
git push -u origin master
```

Verify: visit the URL in browser, repo should show the full commit history.

- [ ] **Step 6: Author guides Susan through Cloudflare Pages setup**

Susan needs to:
1. Log into Cloudflare (create free account if needed)
2. Navigate to **Workers & Pages** → **Create application** → **Pages** tab → **Connect to Git**
3. Authorize Cloudflare to access her GitHub account
4. Select the `reverie` repo
5. Configure build:
   - **Framework preset:** None (or "Vite" if listed)
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
   - **Root directory:** (leave blank, repo root)
   - **Environment variables:** none
6. Click **Save and Deploy**

Wait ~2-3 minutes for first build. Cloudflare will show a deployment URL like `<random>.reverie.pages.dev` initially, then settle to `reverie.pages.dev` as the production URL (and a per-branch preview URL).

- [ ] **Step 7: Verify deploy**

Visit `https://reverie.pages.dev`. Click through full flow: title → BEGIN → game → pause → quit → title.

If anything is broken (404 on assets, white screen, etc.) — STOP and report. Common gotcha: Vite asset paths. Check that all `/assets/...` paths resolve.

- [ ] **Step 8: Commit + push README/LICENSE**

```bash
git add README.md LICENSE
git commit -m "docs: initial README + MIT LICENSE (M9.1)"
git push
```

Cloudflare auto-deploys on push to master. Verify the new commit appears in the deploy log within ~3 min.

---

### Task M9.2: Page metadata — title, favicon, OG image, description

**Files:**
- Create: `public/favicon.png` (generated from `assets/art/raw/mutation-orb.png`)
- Create: `public/og-image.png` (captured screenshot, cropped to 1200×630)
- Modify: `index.html`

- [ ] **Step 1: Generate favicon from mutation-orb.png**

The mutation-orb is a white silhouette; favicon should be tinted purple-ish so it reads as REVERIE's accent. Use Python (the rembg pipeline is already set up):

```python
from pathlib import Path
from PIL import Image

src = Path('assets/art/raw/mutation-orb.png')
img = Image.open(src).convert('RGBA')

# Resize to 32x32 with high-quality downsampling.
img.thumbnail((128, 128), Image.LANCZOS)  # interim — we want some headroom
img = img.resize((32, 32), Image.LANCZOS)

# Tint to the REVERIE deep purple. Multiply RGB by (0x3a/0xff, 0x1f/0xff, 0x4a/0xff)
# for non-transparent pixels.
r_tint, g_tint, b_tint = 0x3a, 0x1f, 0x4a
pixels = img.load()
for y in range(32):
    for x in range(32):
        r, g, b, a = pixels[x, y]
        if a > 0:
            pixels[x, y] = (
                int(r * r_tint / 255),
                int(g * g_tint / 255),
                int(b * b_tint / 255),
                a,
            )

img.save('public/favicon.png')
```

Save this as a one-off script or run inline. Verify `public/favicon.png` is created at 32×32.

- [ ] **Step 2: Capture OG image**

Susan opens `npm run dev` in browser, navigates to title screen. I instruct her to:
1. Use Windows Snipping Tool (Win+Shift+S) or her preferred screenshot tool
2. Capture the title screen at a moment with essences drifting (any frame is fine)
3. Save as `public/og-image-raw.png`

I then crop + resize via Python to exactly 1200×630:

```python
from PIL import Image
img = Image.open('public/og-image-raw.png').convert('RGB')

# Center-crop to 1200:630 aspect ratio (1.904:1), then resize.
target_w, target_h = 1200, 630
src_w, src_h = img.size
target_aspect = target_w / target_h
src_aspect = src_w / src_h

if src_aspect > target_aspect:
    # Source is wider — crop sides
    new_w = int(src_h * target_aspect)
    left = (src_w - new_w) // 2
    img = img.crop((left, 0, left + new_w, src_h))
else:
    # Source is taller — crop top/bottom
    new_h = int(src_w / target_aspect)
    top = (src_h - new_h) // 2
    img = img.crop((0, top, src_w, top + new_h))

img = img.resize((target_w, target_h), Image.LANCZOS)
img.save('public/og-image.png')
```

Delete the raw file after. Verify `public/og-image.png` is exactly 1200×630.

- [ ] **Step 3: Update index.html with meta tags**

Edit `index.html` (currently has minimal meta). Add inside `<head>`:

```html
<title>REVERIE — a wound that dreams</title>
<meta name="description" content="A surreal top-down twin-stick action roguelike. Survive 6:30 of waves, absorb essences to mutate your spells, and confront The Wound. Made by Susan Suh.">
<link rel="icon" type="image/png" href="/favicon.png">

<!-- Open Graph (Facebook, LinkedIn, Discord) -->
<meta property="og:title" content="REVERIE — a wound that dreams">
<meta property="og:description" content="A surreal top-down twin-stick action roguelike. Survive 6:30 of waves, absorb essences to mutate your spells, and confront The Wound.">
<meta property="og:image" content="https://reverie.pages.dev/og-image.png">
<meta property="og:url" content="https://reverie.pages.dev">
<meta property="og:type" content="website">

<!-- Twitter Card -->
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="REVERIE — a wound that dreams">
<meta name="twitter:description" content="A surreal top-down twin-stick action roguelike.">
<meta name="twitter:image" content="https://reverie.pages.dev/og-image.png">
```

Keep the existing `<meta charset>` and viewport tags.

- [ ] **Step 4: Verify locally**

Run: `npm run dev`. In browser, check the tab title: "REVERIE — a wound that dreams". Right-click → View Page Source → confirm meta tags are present. The favicon should appear in the tab.

- [ ] **Step 5: Build + commit + push**

```bash
npm run build  # verify no breakage
git add public/favicon.png public/og-image.png index.html
git commit -m "feat(meta): page title, favicon, OG image, description (M9.2)"
git push
```

After Cloudflare redeploys, test social preview at https://www.opengraph.xyz/ — paste `https://reverie.pages.dev`, verify the card renders with the OG image.

---

### Task M9.3: Credits modal

**Files:**
- Create: `src/ui/CreditsModal.ts`
- Create: `tests/ui/CreditsModal.test.ts`
- Modify: `src/scenes/TitleScene.ts`

**Goal:** Small "CREDITS" text-link in the corner of the title screen. Click → modal opens with credits content. Click outside or close-X to dismiss.

- [ ] **Step 1: Write failing CreditsModal tests**

Create `tests/ui/CreditsModal.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { CreditsModal } from '../../src/ui/CreditsModal';

describe('CreditsModal', () => {
  it('starts closed', () => {
    const m = new CreditsModal();
    expect(m.isOpen()).toBe(false);
  });

  it('open() makes the container visible', () => {
    const m = new CreditsModal();
    m.open(800, 600);
    expect(m.isOpen()).toBe(true);
    expect(m.container.visible).toBe(true);
  });

  it('close() hides the container', () => {
    const m = new CreditsModal();
    m.open(800, 600);
    m.close();
    expect(m.isOpen()).toBe(false);
  });

  it('hitTestClose returns true when click is on the close X button', () => {
    const m = new CreditsModal();
    m.open(800, 600);
    const r = m.closeButtonRect();
    expect(m.hitTestClose(r.x + r.w / 2, r.y + r.h / 2)).toBe(true);
  });

  it('hitTestClose returns false when click is outside the close button', () => {
    const m = new CreditsModal();
    m.open(800, 600);
    expect(m.hitTestClose(0, 0)).toBe(false);
  });

  it('hitTestPanel returns true when click is inside the modal panel', () => {
    const m = new CreditsModal();
    m.open(800, 600);
    // Center of viewport is always inside the panel (panel is centered).
    expect(m.hitTestPanel(400, 300)).toBe(true);
  });

  it('hitTestPanel returns false when click is outside the panel (dim area)', () => {
    const m = new CreditsModal();
    m.open(800, 600);
    expect(m.hitTestPanel(10, 10)).toBe(false);
  });
});
```

- [ ] **Step 2: Run tests, expect failure**

Run: `npx vitest run tests/ui/CreditsModal.test.ts`
Expected: FAIL — module not found.

- [ ] **Step 3: Implement CreditsModal**

Create `src/ui/CreditsModal.ts`:

```ts
import { Container, Graphics, Text } from 'pixi.js';

const PANEL_WIDTH = 560;
const PANEL_HEIGHT = 520;
const PANEL_RADIUS = 12;
const CLOSE_SIZE = 32;
const COLOR_BONE = 0xf0e8d8;
const COLOR_INK = 0x1a0e26;
const COLOR_PURPLE = 0x3a1f4a;
const COLOR_YELLOW = 0xf4d878;

const CREDITS_TEXT = [
  'REVERIE',
  '',
  'Created by Susan Suh',
  '',
  'TECH',
  'PixiJS · Howler.js · TypeScript · Vite',
  '',
  'ART',
  'AI-generated via Google Gemini',
  'Hand-curated and processed by hand',
  '',
  'AUDIO',
  'Sound effects from Freesound.org',
  '(CC0 + CC-BY 4.0 — see repo for full attribution)',
  'Music composed via Suno AI',
  '',
  'CODE',
  'MIT License',
  'github.com/SusanSuh/reverie',
].join('\n');

/**
 * Credits overlay shown from the title screen. Dim background +
 * centered panel + close X. Owner reads hitTestClose / hitTestPanel
 * to handle clicks (close on X or dim, ignore inside panel).
 */
export class CreditsModal {
  readonly container = new Container();
  private dim: Graphics;
  private panel: Graphics;
  private body: Text;
  private closeBtn: Graphics;
  private closeLabel: Text;
  private panelRect = { x: 0, y: 0, w: PANEL_WIDTH, h: PANEL_HEIGHT };
  private closeRect = { x: 0, y: 0, w: CLOSE_SIZE, h: CLOSE_SIZE };

  constructor() {
    this.dim = new Graphics();
    this.panel = new Graphics();
    this.body = new Text({
      text: CREDITS_TEXT,
      style: {
        fill: COLOR_BONE,
        fontSize: 16,
        fontFamily: 'Arial',
        align: 'center',
        lineHeight: 22,
      },
    });
    this.body.anchor.set(0.5, 0);

    this.closeBtn = new Graphics();
    this.closeLabel = new Text({
      text: '×',
      style: { fill: COLOR_INK, fontSize: 26, fontFamily: 'Arial', fontWeight: 'bold' },
    });
    this.closeLabel.anchor.set(0.5);

    this.container.addChild(this.dim, this.panel, this.body, this.closeBtn, this.closeLabel);
    this.container.visible = false;
  }

  open(viewportWidth: number, viewportHeight: number): void {
    this.container.visible = true;

    this.dim.clear();
    this.dim.rect(0, 0, viewportWidth, viewportHeight).fill({ color: 0x000000, alpha: 0.7 });

    const px = (viewportWidth - PANEL_WIDTH) / 2;
    const py = (viewportHeight - PANEL_HEIGHT) / 2;
    this.panelRect = { x: px, y: py, w: PANEL_WIDTH, h: PANEL_HEIGHT };

    this.panel.clear();
    this.panel
      .roundRect(px, py, PANEL_WIDTH, PANEL_HEIGHT, PANEL_RADIUS)
      .fill({ color: COLOR_PURPLE })
      .stroke({ color: COLOR_BONE, width: 2 });

    this.body.position.set(viewportWidth / 2, py + 40);

    const cx = px + PANEL_WIDTH - CLOSE_SIZE - 12;
    const cy = py + 12;
    this.closeRect = { x: cx, y: cy, w: CLOSE_SIZE, h: CLOSE_SIZE };
    this.closeBtn.clear();
    this.closeBtn.roundRect(cx, cy, CLOSE_SIZE, CLOSE_SIZE, 6).fill({ color: COLOR_YELLOW });
    this.closeLabel.position.set(cx + CLOSE_SIZE / 2, cy + CLOSE_SIZE / 2);
  }

  close(): void {
    this.container.visible = false;
  }

  isOpen(): boolean {
    return this.container.visible;
  }

  hitTestClose(mx: number, my: number): boolean {
    if (!this.container.visible) return false;
    const r = this.closeRect;
    return mx >= r.x && mx <= r.x + r.w && my >= r.y && my <= r.y + r.h;
  }

  hitTestPanel(mx: number, my: number): boolean {
    if (!this.container.visible) return false;
    const r = this.panelRect;
    return mx >= r.x && mx <= r.x + r.w && my >= r.y && my <= r.y + r.h;
  }

  closeButtonRect(): { x: number; y: number; w: number; h: number } {
    return this.closeRect;
  }

  resize(width: number, height: number): void {
    if (!this.container.visible) return;
    this.open(width, height);
  }
}
```

- [ ] **Step 4: Tests pass**

Run: `npx vitest run tests/ui/CreditsModal.test.ts`
Expected: 7 tests PASS

- [ ] **Step 5: Wire into TitleScene**

Edit `src/scenes/TitleScene.ts`:

Add import:
```ts
import { CreditsModal } from '../ui/CreditsModal';
```

Add field:
```ts
private creditsModal = new CreditsModal();
private creditsLink!: Text;
private creditsLinkRect = { x: 0, y: 0, w: 0, h: 0 };
```

In `enter()`, after the BEGIN button setup, add:
```ts
this.creditsLink = new Text({
  text: 'CREDITS',
  style: {
    fill: 0xf0e8d8,
    fontSize: 14,
    fontFamily: 'Arial',
    letterSpacing: 2,
  },
});
this.creditsLink.alpha = 0.7;
this.root.addChild(this.creditsLink);
this.root.addChild(this.creditsModal.container);
```

In `layout()`, position credits link in the bottom-right corner:
```ts
// Credits link at bottom-right corner.
const linkX = w - 80;
const linkY = h - 30;
this.creditsLink.position.set(linkX, linkY);
this.creditsLink.anchor.set(0.5);
const lw = this.creditsLink.width;
const lh = this.creditsLink.height;
this.creditsLinkRect = { x: linkX - lw / 2, y: linkY - lh / 2, w: lw, h: lh };
```

In `update(dt)`, BEFORE the existing BEGIN click handler, add credits handling:

```ts
update(dt: number): void {
  this.bg.update(dt);

  // Credits modal owns clicks while open.
  if (this.creditsModal.isOpen()) {
    if (Input.wasPressed('Mouse0')) {
      const m = Input.mousePos();
      // Click on X button → close. Click on dim (outside panel) → close.
      // Click inside panel → ignore.
      if (this.creditsModal.hitTestClose(m.x, m.y) || !this.creditsModal.hitTestPanel(m.x, m.y)) {
        this.creditsModal.close();
      }
    }
    return; // do not handle BEGIN clicks while modal is open
  }

  if (this.clicked) return;
  if (Input.wasPressed('Mouse0')) {
    const m = Input.mousePos();
    // CREDITS link?
    const cr = this.creditsLinkRect;
    if (m.x >= cr.x && m.x <= cr.x + cr.w && m.y >= cr.y && m.y <= cr.y + cr.h) {
      this.creditsModal.open(this.viewportWidth, this.viewportHeight);
      return;
    }
    // BEGIN button?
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
```

In `onResize(w, h)`, also call `this.creditsModal.resize(w, h)`.

- [ ] **Step 6: Verify**

Run: `npx tsc --noEmit` → 0 errors
Run: `npx vitest run` → 207 passing (200 + 7 new)
Run: `npm run dev`:
- Title screen has a small CREDITS link in the bottom-right
- Click CREDITS → modal opens with full text, close X visible
- Click X → closes
- Click outside the panel (on dim) → closes
- Click inside the panel (on body text) → stays open
- BEGIN still works after closing credits

- [ ] **Step 7: Commit + push**

```bash
git add src/ui/CreditsModal.ts tests/ui/CreditsModal.test.ts src/scenes/TitleScene.ts
git commit -m "feat(ui): credits modal on title screen (M9.3)"
git push
```

---

### Task M9.4: Polished README

**Files:**
- Modify: `README.md` — full version

**Goal:** Replace the M9.1 stub with a recruiter-readable README.

- [ ] **Step 1: Wait for trailer GIF (or skip)**

The trailer/GIF is generated in M9.6. For now, omit the GIF placeholder OR include a static screenshot. I'll write the README assuming the screenshot exists at `docs/screenshots/title.png` and `docs/screenshots/gameplay.png` — and add a step to capture both.

- [ ] **Step 2: Capture screenshots**

Susan opens the deployed game at `https://reverie.pages.dev`. Captures:
1. `docs/screenshots/title.png` — title screen
2. `docs/screenshots/gameplay.png` — mid-game with mutations active (visible essence bar, mutation dots in HUD, projectiles)
3. `docs/screenshots/boss.png` — boss phase 2 or 3 with spiral fire visible

Save all three at native resolution. I'll resize if needed.

- [ ] **Step 3: Write full README.md**

Replace `README.md` contents:

```markdown
# REVERIE

> *a wound that dreams*

A surreal top-down twin-stick action roguelike for the browser. Survive 6:30 of escalating waves, absorb essences from your kills to mutate your spells, and confront The Wound.

🎮 **[Play it →](https://reverie.pages.dev)**

![REVERIE title screen](docs/screenshots/title.png)

## Controls

| Action | Keyboard / Mouse | Gamepad |
|---|---|---|
| Move | WASD | Left stick |
| Aim | Mouse | Right stick |
| Cast | Hold LMB | RT |
| Dodge | Space | A / X |
| Pause | Esc | — |

## Design

You start with one weak spell. As you kill enemies, they drop essences. Absorbing five gives you a choice of three random mutations — multishot, pierce, homing, split, lifesteal, detonate, and more — that compose with each other. A run can stack four or five mutations into something completely different by the boss.

The vertical slice is one 6:30 run against a single arena: five enemy types, escalating waves, then a three-phase boss called The Wound. Win or die, then Play Again.

![Mid-run with mutations](docs/screenshots/gameplay.png)

![The Wound — phase 3](docs/screenshots/boss.png)

## Tech

- **[PixiJS 8](https://pixijs.com/)** — WebGL renderer
- **[Howler.js](https://howlerjs.com/)** — audio
- **TypeScript** — strict mode, with `noUncheckedIndexedAccess`
- **[Vite](https://vitejs.dev/)** — build
- **[Vitest](https://vitest.dev/)** — 207 tests, mostly around pure game logic (mutation composition, wave spawning, collision math, audio mixing)

## Credits

**Created by Susan Suh.**

Audio: SFX from [Freesound.org](https://freesound.org/) (CC0 + 2 CC-BY 4.0 — see [`assets/audio/sfx-sourcing.md`](assets/audio/sfx-sourcing.md) for full attribution). Music composed via Suno AI.

Art: AI-generated via Google Gemini, hand-curated and processed (background removal + cropping) for sprite use.

## License

MIT — see [`LICENSE`](LICENSE).
```

- [ ] **Step 4: Commit + push**

```bash
git add README.md docs/screenshots/
git commit -m "docs: full README with screenshots + tech overview (M9.4)"
git push
```

Verify the README renders correctly on GitHub.

---

### Task M9.5: itch.io mirror

**Files:** None in repo — all itch.io configuration is external.

**Goal:** Mirror the deployed build on itch.io so it appears in their HTML5 game directory and gets indexed by indie-dev search.

- [ ] **Step 1: Create itch.io account**

Susan creates an account at https://itch.io if she doesn't have one. Choose a username (suggest `susansuh` if available, or `susan-suh`).

- [ ] **Step 2: Create the project page**

On itch.io dashboard:
1. Click **Create new project**
2. **Title:** REVERIE
3. **Project URL:** `reverie` (auto-fills)
4. **Short description:** "a wound that dreams"
5. **Classification:** Game
6. **Kind of project:** HTML
7. **Pricing:** $0 (No payments)

- [ ] **Step 3: Prepare the build for itch**

itch.io accepts zip uploads OR can embed an iframe pointing at an external URL. I recommend **zip upload** for two reasons:
- itch's HTML5 sandbox handles fullscreen + mobile better than an iframe
- The game stays available even if Cloudflare has an outage

Build for itch (same dist, just zipped):

```bash
npm run build
# Then zip the contents of dist/ (not the dist folder itself):
cd dist && zip -r ../reverie-itch.zip . && cd ..
```

On Windows PowerShell:
```powershell
npm run build
Compress-Archive -Path dist\* -DestinationPath reverie-itch.zip
```

The zip's root should contain `index.html`, `assets/`, JS bundle, etc. — NOT a `dist/` folder.

- [ ] **Step 4: Upload to itch**

In project page settings:
1. **Uploads** section → drop the `reverie-itch.zip`
2. Check **"This file will be played in the browser"**
3. **Embed options:**
   - **Viewport dimensions:** 1280 × 720
   - **Mobile friendly:** unchecked (M0 scope was desktop browser)
   - **Click to launch in fullscreen:** checked
   - **Enable scrollbars:** unchecked
   - **Fullscreen button:** checked
4. **Save** — itch processes the zip (~30s)

- [ ] **Step 5: Fill out the page**

In the project editor:
- **Cover image:** upload `public/og-image.png` (the title screen capture)
- **Screenshots:** upload all three from `docs/screenshots/`
- **Description:** paste a slimmed-down version of the README — drop the tech section, keep design + credits. itch readers want flavor, not tooling.
- **Tags:** action, roguelike, twin-stick-shooter, html5, browser, surreal
- **Genre:** Action
- **Visibility:** Public (or Draft until you preview it once)

- [ ] **Step 6: Add the Cloudflare URL as a link**

In the project's edit page, under "Links" or "Community", add:
- **Web (other):** https://reverie.pages.dev (label: "Direct play")

This gives indie-dev visitors a fallback if itch is slow.

- [ ] **Step 7: Update README + meta with itch URL**

Once itch URL is known (something like `https://susansuh.itch.io/reverie`), update:

1. README — add a play link near the top:
   ```markdown
   🎮 **[Play it →](https://reverie.pages.dev)** · also on **[itch.io](https://susansuh.itch.io/reverie)**
   ```

2. `index.html` — no change needed; OG image already points at Cloudflare URL.

Commit + push:
```bash
git add README.md
git commit -m "docs: add itch.io mirror link to README (M9.5)"
git push
```

---

### Task M9.6: 30-second trailer

**Files:**
- Create: `docs/trailer/reverie-trailer.mp4` (committed if under 50MB; otherwise hosted external)
- Create: `docs/screenshots/gameplay.gif` (short loop for README)
- Update: README with embedded GIF (replacing one of the static screenshots)

**Goal:** A 30s gameplay clip for the itch.io page and a 5-10s GIF embed for the README.

- [ ] **Step 1: Install OBS Studio (if needed)**

Susan downloads OBS from https://obsproject.com if not already installed. Free, multi-platform, industry standard.

- [ ] **Step 2: Configure OBS for the recording**

In OBS:
1. **Settings → Video:**
   - Base (Canvas) Resolution: 1920×1080
   - Output (Scaled) Resolution: 1920×1080
   - FPS: 60
2. **Settings → Output → Recording:**
   - Format: MP4
   - Encoder: x264 (or hardware if available)
   - Quality: High (around 8000 Kbps)
3. **Sources:** add a Window Capture (or Display Capture) targeting the browser window with REVERIE open. Crop to game-only if HUD/tabs visible.
4. Test record 5 seconds, verify the MP4 plays.

- [ ] **Step 3: Plan the run**

Producer's recommended 30s composition:
- **0:00–0:08** — Title screen for 1 second, then BEGIN, then opening 5 seconds of gameplay (husks chasing, player firing). Establishes vibe.
- **0:08–0:18** — Mid-run: stack at least 2 mutations (multishot + pierce) by collecting essences quickly. Show projectile color blending and lots of enemies dying. The "satisfying" middle.
- **0:18–0:30** — Boss phase 3 spiral fire. Player dodging through the spiral while landing hits. Cut on win screen reveal (or fade out).

If Susan plays it and dies before reaching phase 3, retry. We can splice multiple takes in post if needed (Susan can use Clipchamp on Windows for free).

- [ ] **Step 4: Record + trim**

Susan records ~60s of gameplay (extra padding), then trims to exactly 30s in Clipchamp or any free video editor. Export as MP4, 1080p, target ~10MB.

- [ ] **Step 5: Generate GIF version for README**

The full MP4 is for itch. The GIF is a short loop (5-10s) for the README — pick the most visually striking 5 seconds (probably the mid-run mutation moment with color blending).

Use ffmpeg if available, or an online converter:
```bash
# Extract 5 seconds starting at 10s in, generate a palette, output GIF.
ffmpeg -ss 10 -t 5 -i reverie-trailer.mp4 -vf "fps=15,scale=720:-1:flags=lanczos,palettegen" palette.png
ffmpeg -ss 10 -t 5 -i reverie-trailer.mp4 -i palette.png -filter_complex "fps=15,scale=720:-1:flags=lanczos[x];[x][1:v]paletteuse" docs/screenshots/gameplay.gif
```

If no ffmpeg, use https://ezgif.com/video-to-gif (upload the MP4, set duration 5s, fps 15, width 720).

Target GIF size: under 5MB. If over, lower fps to 12 or width to 600.

- [ ] **Step 6: Add to itch + README**

On itch.io project page → upload `reverie-trailer.mp4` to the **Trailer/Video** field.

In README, replace one of the static screenshots with the GIF:
```markdown
![REVERIE gameplay](docs/screenshots/gameplay.gif)
```

- [ ] **Step 7: Commit**

```bash
git add docs/trailer/ docs/screenshots/gameplay.gif README.md
git commit -m "docs: add gameplay trailer + GIF (M9.6)"
git push
```

If the MP4 is over 50MB, GitHub will warn. Either keep it (still works, just slow clones) OR exclude from git and upload directly to itch only:
```bash
# .gitignore
docs/trailer/*.mp4
```

---

### Task M9.7: Final acceptance + share

**Goal:** Confirm everything is in place. Stand back and verify M9 actually shipped.

- [ ] **Step 1: Public URL works end-to-end**

Open `https://reverie.pages.dev` in an incognito browser window (so no cached state). Walk through:
- Title screen renders (background + drifting essences + title + tagline + BEGIN + CREDITS link)
- Tab title is "REVERIE — a wound that dreams"
- Favicon visible in tab
- Click CREDITS → modal opens, all attributions present, close X works
- Click BEGIN → game plays through normally
- Pause / Restart / Quit to Title all work
- Full run to 6:30 → boss spawns → can win

- [ ] **Step 2: Social preview works**

Paste `https://reverie.pages.dev` into:
- https://www.opengraph.xyz/ — verify card shows title + description + OG image
- A Discord channel (DM to self) — confirm Discord embeds the card
- LinkedIn post composer (don't publish, just check the preview)

- [ ] **Step 3: GitHub repo looks professional**

Visit the repo URL:
- README renders with screenshots / GIF
- LICENSE is recognized (GitHub shows "MIT license" on right sidebar)
- Recent commits show a clean history (M0-M9 progression)
- No broken links

- [ ] **Step 4: itch.io page is live**

Visit `https://susansuh.itch.io/reverie`:
- Embed loads the game (click to start in fullscreen)
- Trailer plays
- Description + screenshots present
- Tags applied

- [ ] **Step 5: Update project memory**

Note in memory that M9 shipped — game is live publicly. REVERIE project is **COMPLETE** at vertical slice scope.

- [ ] **Step 6: Tell the world**

Optional final step — share the URL on:
- LinkedIn (post with the OG card)
- Personal portfolio site (add a project tile)
- Hacker News (Show HN) — only if you want the traffic
- Indie-dev Discord servers
- r/IndieGaming or r/WebGames subreddits

This is the "ship" moment. Susan decides what to do here.

---

## Self-Review

**Spec coverage:**
- ✅ GitHub push + Cloudflare Pages — M9.1
- ✅ Bundle audit (gated on `du -sh dist/`)
- ✅ Page metadata (title, favicon, OG, description) — M9.2
- ✅ Credits modal on title — M9.3
- ✅ Polished README — M9.4
- ✅ itch.io mirror — M9.5
- ✅ Trailer + GIF — M9.6
- ✅ Final acceptance — M9.7

**Placeholder scan:** No TBDs. The favicon code, OG image steps, OBS settings, itch.io configuration, and ffmpeg commands are all concrete.

**Type consistency:** CreditsModal API (`open`/`close`/`isOpen`/`hitTestClose`/`hitTestPanel`/`closeButtonRect`/`resize`) is consistent across the test file, implementation, and TitleScene wiring.

**Known dependencies on Susan:**
- M9.1 Step 5-6: GitHub repo URL + Cloudflare Pages setup (her dashboard work)
- M9.2 Step 2: OG screenshot capture (her snipping tool)
- M9.4 Step 2: Three game screenshots
- M9.5 Step 1-6: itch.io account + uploads
- M9.6 Step 1-5: OBS install + recording + trim

These are the only manual touches — everything else is code I write or commands I run.

---

## Execution Handoff

Plan complete. Two execution options:

1. **Subagent-Driven (recommended)** — fresh subagent per task. M9.1 and M9.5-M9.7 need user-in-the-loop for external service setup, so I drive those directly (no subagent). M9.2, M9.3, M9.4 are pure code and can be subagent-dispatched.
2. **Inline** — all tasks executed in this session.

Subagent-driven for M9.2 and M9.3 (the code tasks). Inline for everything else (the human-in-the-loop tasks where I'm walking Susan through external services).
