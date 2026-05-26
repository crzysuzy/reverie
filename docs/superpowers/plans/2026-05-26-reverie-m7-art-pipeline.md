# REVERIE M7 — AI-Gen Art Pipeline + Integration

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. M7 is unusual: most steps are **user-driven asset-generation work** at a web UI, not code. The agent's job is to (a) drive each generation session with clear prompts, (b) make the small code edits that swap Graphics for Sprite, and (c) keep the project green between handoffs.

**Goal:** Close out spec §4 (Art Direction) — replace every `Graphics()`-based placeholder with a generated sprite. Generate 1 key art anchor + 22 in-game sprites via Nano Banana (Google's image model via the Gemini web UI), drop them into a single PixiJS atlas, and refactor every entity class (`Player`, 5 enemies, `Boss`, `Projectile`, `EnemyProjectile`, `Essence`, `MutationCard`) to load from atlas aliases. Re-tune particle burst colors against the final sprite palette. The game should look like the spec when this milestone ships.

**Architecture:** The visual swap is a single mechanical pattern repeated across entity classes: `new Graphics().circle(...).fill(0xffffff)` → `Sprite.from('alias')`, anchor (0.5, 0.5), `width`/`height` set to twice the collision radius so the sprite's visual footprint matches existing hit math. Tinted-white-circle entities (Husk, Mote, Splinter, Effigy, Echo, Player, Boss) lose their per-instance `tint` color assignment — the sprite's painted pixels supply the color, and the only remaining `tint` usage is the all-white HitFlash filter (which `ColorMatrixFilter` from M6.6 supplies anyway, not a tint). Silhouette entities (Projectile, EnemyProjectile, Essence) **keep** the tint pattern — their sprites are intentionally white so `view.tint = cfg.color` composes cleanly at GPU level. The atlas is built externally at free-tex-packer.com and loaded once at app boot via `Assets.load('/atlas/main.json')` in `main.ts`, BEFORE GameScene enter(); after that, any class can call `Sprite.from('alias')` synchronously.

**Tech Stack:** Existing — PixiJS 8 Assets API, TypeScript strict, Vitest. No new npm dependencies. New external tools: Nano Banana (Gemini UI, web), free-tex-packer.com (web, drag-drop atlas pack), optional rembg (Python CLI, install only if Nano Banana transparent-bg cleanup is insufficient).

**Producer notes (read once, applies throughout):**
- **Nano Banana transparent-bg mode** is in the Gemini web UI. After opening the image-gen modal, look for "transparent background" or similar wording under image settings — toggle ON before clicking generate. If you forget, the sprite arrives on a solid background and you have to do background removal manually (rembg, or a re-gen).
- **Save EVERY raw generation** to `assets/art/raw/` — including the rejects. The chosen ones get processed and copied into `public/atlas/raw/` (temporary, during M7.2–M7.6) or directly into the atlas (M7.7). Model drift between sessions is real; if the locked style template stops producing matching outputs in a week, the only recovery path is regenerating from the SAVED prompt against the SAVED raw outputs to find the closest in-style match.
- **One key art image first.** This is the highest-leverage decision in the entire milestone. Devote a full session to it. The locked prompt template's adjectives (palette, mood, technique) all anchor to whatever the key art demonstrates. If you produce key art that's drifty/weak, every sprite downstream will look drifty/weak. Generate 3–5 candidates and pick the strongest.
- **PixiJS 8 Assets API.** `await Assets.load(url)` returns when the file is parsed; once it resolves, `Sprite.from('alias')` is synchronous and works from anywhere. For atlas JSON, the aliases are the keys inside the JSON's `frames` map — those become the strings you pass to `Sprite.from('player')`.
- **HitFlash compatibility.** `src/fx/HitFlash.ts` (post-M6.6) uses `ColorMatrixFilter` to force the sprite to pure white for 80ms. It works on **any** PixiJS displayable — Sprite, Graphics, Container. No rework needed there. Swap entities from Graphics to Sprite and HitFlash keeps working.
- **Existing `view.tint` pattern.** With a tinted sprite, the tint multiplies the painted color at GPU level. On a white silhouette (Projectile, Essence) this composes cleanly: white × purple = purple. On an already-colored sprite (e.g. a green enemy) the tint mutes it: green × red = brown. The Player/enemies/Boss currently set `tint = COLOR` once and only restore it after HitFlash. With sprites carrying their own painted color, **delete** those `view.tint = COLOR` assignments. The Player's invuln-state tint swap (`this.body.tint = isInvulnerable() ? 0xffffff : 0xffe066`) becomes redundant — HitFlash already covers it; remove the swap and rely on HitFlash for the i-frame visual.
- **Color strategy by sprite role.** Player + enemies + Boss: any colors fine in the painted sprite — they don't tint at runtime. Projectile + EnemyProjectile + Essence + MutationCard art: MUST be white/grayscale silhouettes so `tint` composes; add `solid white silhouette, no internal detail, single shape, no color` to the prompt.
- **Cut order (pre-committed).** If session bandwidth runs out, cut in this order: (1) Environmental background texture — keep dark grey background; (2) Mutation card unique art — fall back to Path B (single tinted frame) or even to current colored-dot HUD style; (3) Projectile + EnemyProjectile sprites — keep the Graphics circles, the existing tint works fine; (4) One enemy variant — Splinter (most complex AI, simplest sacrifice). **Never cut:** Player, Boss (all 3 phases), 4 simpler enemies (Husk/Mote/Effigy/Echo), Essence orb, the key art anchor itself.
- **Animation is STRETCH only.** V1 ships static sprites. A 2-frame breathing loop on the Player + Boss is an M8 polish item if time permits — out of scope here.
- **Atlas tool choice.** free-tex-packer.com is browser-based, drag-drop, generates PixiJS-compatible JSON. No install. Alternative is the npm `free-tex-packer-core` if you want command-line repeatability — out of scope for M7 (manual is faster for ~22 sprites done once).
- **Tests are not the gate here.** The 188 existing tests stay passing. M7 adds zero new TDD logic — it's all integration. The gates are: `tsc --noEmit` clean, `npm test` 188 passing, `npm run lint` silent, **and a playtest** at each task showing the swap landed correctly.

---

## File Structure

**New folders (created at task start):**
- `assets/art/raw/` — every raw Nano Banana output, named by subject (e.g. `key-art-v1.png`, `key-art-v2.png`, `player-v3.png`). Pre-cleanup, full-res. Commit these — they are the recovery snapshot for model drift.
- `assets/art/processed/` — background-removed + cropped versions of the chosen raws. Same naming, no version suffix (e.g. `player.png`).
- `public/atlas/raw/` — temporary holding pen during M7.2–M7.6; sprites are loaded directly from this path while the atlas doesn't exist yet. Deleted in M7.7 after the atlas takes over.

**Existing folders (already in repo):**
- `public/atlas/` — currently contains only `.gitkeep`. Destination for the final atlas (`main.json` + `main.png`) in M7.7.
- `assets/audio/` — leave alone (M6 territory).

**New files:**
- `assets/art/STYLE.md` — captures the locked prompt template + every per-sprite subject string used, in one place. Reusable for re-generations.
- `assets/art/raw/*.png` — every raw generation (~25+ images by end of milestone).
- `assets/art/processed/*.png` — chosen + cleaned versions (1 key art + 22 sprites).
- `public/atlas/main.json` — atlas metadata (free-tex-packer output).
- `public/atlas/main.png` — packed atlas texture (free-tex-packer output).

**Modified files (in order of task):**
- `src/entities/Player.ts` — Graphics → Sprite (M7.2); switch to atlas alias (M7.7).
- `src/entities/enemies/Husk.ts` — Graphics → Sprite; atlas alias (M7.3, M7.7).
- `src/entities/enemies/Mote.ts` — same (M7.3, M7.7).
- `src/entities/enemies/Splinter.ts` — single composite Sprite replaces the simple Graphics circle (M7.3, M7.7).
- `src/entities/enemies/Effigy.ts` — body becomes Sprite; telegraph Graphics stays (M7.3, M7.7).
- `src/entities/enemies/Echo.ts` — body becomes Sprite; telegraph Graphics stays (M7.3, M7.7).
- `src/entities/Boss.ts` — Sprite + 3-phase texture map; phase change drives texture swap (M7.4, M7.7).
- `src/entities/Projectile.ts` — Graphics → Sprite (white silhouette, keep tint pattern) (M7.5, M7.7).
- `src/entities/EnemyProjectile.ts` — same (M7.5, M7.7).
- `src/entities/Essence.ts` — same (M7.5, M7.7).
- `src/ui/MutationCard.ts` — add sprite art (Path A: per-id sprite, or Path B: single tinted frame) (M7.6, M7.7).
- `src/main.ts` — `await Assets.load('/atlas/main.json')` before GameScene enter (M7.7).
- `src/scenes/GameScene.ts` — render background texture sprite at z=0 of world (M7.8); minor `killColor` tweaks if particle bursts clash with new sprite palettes (M7.8).

**Total new TDD tests:** 0. Existing suite stays at 188 passing.

---

## Task M7.1 — Key art generation + folder setup

The whole milestone leans on the look established by one image. Generate 3–5 key art candidates in one focused session, pick the winner with the user, and lock the style template. Also do the one-time folder + STYLE.md setup that every subsequent task will write into.

**Files:**
- Create: folder `assets/art/raw/`
- Create: folder `assets/art/processed/`
- Create: folder `public/atlas/raw/`
- Create: `assets/art/STYLE.md`
- Create: `assets/art/raw/key-art-v1.png`, `key-art-v2.png`, `key-art-v3.png` (3+ candidates; user provides via Gemini UI)
- Create: `assets/art/processed/key-art.png` (chosen winner, cleaned)

- [ ] **Step 1: Create folder structure**

Run:
```bash
mkdir -p assets/art/raw assets/art/processed public/atlas/raw
```

(`public/atlas/` already exists with a `.gitkeep` — leave it.)

- [ ] **Step 2: Write `assets/art/STYLE.md`**

Create `assets/art/STYLE.md` with this content:
```markdown
# REVERIE — Art Style Lock

**Anchor image:** `assets/art/processed/key-art.png` (picked from `assets/art/raw/key-art-v*.png` candidates).

## Locked prompt template

Every sprite generation uses this template. The `[subject]` slot is the only thing that changes per sprite.

```
[subject], hand-drawn ink and soft watercolor, surreal dreamlike style,
limited palette of deep purple, bone white, and pale yellow accents,
subtle paper grain, melancholic but alive, Hollow Knight × Hyper Light Drifter,
no text, transparent background, centered subject, three-quarter view
```

**Silhouette addendum** — append to the prompt for projectiles, essence orb, and (Path B) the mutation frame:

```
solid white silhouette, no internal detail, single shape, no color
```

## Subject roster (22 sprites + 1 key art = 23 generations)

| # | Atlas alias | Subject string | Tint at runtime? |
|---|---|---|---|
| - | (key art) | `the player character mid-cast in a surreal dreamscape, three-quarter view, full body, sodium yellow magic crackling from outstretched hand` | n/a — reference only |
| 1 | `player` | `the dreamer character mid-cast, three-quarter view, full body, sodium yellow magic crackling from outstretched hand` | no |
| 2 | `husk` | `a hunched humanoid Husk, dark red robes, faceless, slowly walking, three-quarter view` | no |
| 3 | `mote` | `a small dream-mote, pink-red, drifting orb-creature with thin trailing wisps` | no |
| 4 | `splinter` | `a fractured purple shadow-creature, jagged segmented body, three-quarter view` | no |
| 5 | `effigy` | `a heavy brown effigy figure, lumbering, broad shoulders, three-quarter view` | no |
| 6 | `echo` | `a small stationary echo-totem, salmon-red, single watching eye, perched and still` | no |
| 7 | `boss-awakening` | `the Sleeper boss curled and dormant, dark indigo, closed form, three-quarter view, large` | no |
| 8 | `boss-reaching` | `the Sleeper boss open and grasping with multiple twisted arms, dark indigo, three-quarter view, large` | no |
| 9 | `boss-unraveling` | `the Sleeper boss fractured and dissolving into wisps, dark indigo, three-quarter view, large` | no |
| 10 | `projectile-player` | `a small magical projectile orb` + silhouette addendum | YES (player projectile, tinted by mutation color) |
| 11 | `projectile-enemy` | `a small dark magical projectile orb` + silhouette addendum | YES (always red) |
| 12 | `essence` | `a small floating teardrop essence orb` + silhouette addendum | YES (lavender) |
| 13–20 | `mutation-multishot`, `mutation-pierce`, `mutation-bigger`, `mutation-rapid`, `mutation-homing`, `mutation-split`, `mutation-lifesteal`, `mutation-detonate` | (Path A) one iconic illustration per mutation; (Path B) single `mutation-frame` icon, tinted in code | depends on path chosen in M7.6 |
| 21 | `bg-paper` | `a subtle paper grain and ink scratch overlay texture, seamless tiling, very low contrast` + silhouette addendum | YES (dark overlay at low opacity) |

## Per-session notes

(Append after each generation session — what worked, what drifted, what to avoid next time.)

- 2026-05-26 (M7.1): key art picked candidate vN — chosen for [reason]. Sodium-yellow accent reads strongest on dark void; reject vN had too much white background.
```

- [ ] **Step 3: Generate 3–5 key art candidates (user-driven)**

User instructions (this is a manual session at the Gemini UI; the agent does not have direct access):

1. Open Gemini in your browser (the web UI for Google's image-gen).
2. Open the image-generation modal.
3. **Enable transparent background mode.** Look for the toggle under image-settings (label varies — "transparent background" or similar).
4. Paste the locked prompt template with this subject slot:
   ```
   the player character mid-cast in a surreal dreamscape, three-quarter view, full body, sodium yellow magic crackling from outstretched hand, hand-drawn ink and soft watercolor, surreal dreamlike style, limited palette of deep purple, bone white, and pale yellow accents, subtle paper grain, melancholic but alive, Hollow Knight × Hyper Light Drifter, no text, transparent background, centered subject, three-quarter view
   ```
5. Generate **at least 3 candidates** (more is fine — pick the strongest from 5).
6. Save EVERY candidate (including rejects) into `assets/art/raw/` as `key-art-v1.png`, `key-art-v2.png`, etc.
7. Pick the winner with the user. Acceptance criteria:
   - Three-quarter view (NOT pure side-on or top-down)
   - Sodium yellow magic clearly visible — the player's magic is THE accent color, must read
   - Palette stays in deep purple / bone white / pale yellow — no rogue greens or blues
   - Mood reads as melancholic but alive — not gloomy doom, not bright fantasy
   - Transparent background actually transparent (no faint halo or pale rectangle)
8. Copy the winner to `assets/art/processed/key-art.png`. If the transparent background has any halo or background bleed, run rembg as cleanup (see Step 4).

- [ ] **Step 4: Optional — rembg cleanup if transparency is dirty**

If Nano Banana's transparent-bg mode left halos or background residue on the winner:

```bash
pip install rembg
rembg i assets/art/raw/key-art-vN.png assets/art/processed/key-art.png
```

(`vN` = the chosen candidate number.) If the result looks worse than the raw, skip and use the raw directly.

- [ ] **Step 5: Append session notes to STYLE.md**

In `assets/art/STYLE.md`, fill in the "Per-session notes" section's first entry — which candidate won, why, what to avoid next time. This document becomes the institutional memory for the milestone.

- [ ] **Step 6: Verify**
- `ls assets/art/raw/` shows all candidates.
- `ls assets/art/processed/` shows `key-art.png`.
- `assets/art/STYLE.md` exists and has all 22 subject rows filled.
- No code changes — `npx tsc --noEmit` still clean, `npm test` still 188 passing.

- [ ] **Step 7: Commit**

```bash
git add assets/art/STYLE.md assets/art/raw/ assets/art/processed/key-art.png
git commit -m "art(m7): key art anchor + locked style template"
```

**Playtest checkpoint:** none. Game is unchanged — this is a pure asset-prep task. The winner sits on disk waiting for M7.2 to start producing matching sprites.

---

## Task M7.2 — Player sprite + integrate (single-entity POC)

Replace the Player's Graphics body with a Sprite. This task validates the entire pipeline: prompt → sprite → in-game asset → HitFlash compatibility → invuln visual. All subsequent entity tasks (M7.3–M7.6) follow this exact pattern, so getting it right here saves rework later.

**Note on loading path:** during M7.2–M7.6 we load each sprite by direct URL (`Sprite.from('/atlas/raw/player.png')`). M7.7 atlas-packs everything and changes the load to `Sprite.from('player')` — a one-line edit per entity.

**Files:**
- Create: `assets/art/raw/player-v1.png`, `player-v2.png`, `player-v3.png` (user-generated)
- Create: `assets/art/processed/player.png` (chosen + cleaned)
- Create: `public/atlas/raw/player.png` (copy of processed/player.png — served by Vite)
- Modify: `src/entities/Player.ts`

- [ ] **Step 1: Generate 3 player sprite candidates (user-driven)**

User instructions:

1. Open Gemini, same image-gen modal as M7.1.
2. Confirm transparent background mode is ON.
3. Paste the full prompt with the player subject:
   ```
   the dreamer character mid-cast, three-quarter view, full body, sodium yellow magic crackling from outstretched hand, hand-drawn ink and soft watercolor, surreal dreamlike style, limited palette of deep purple, bone white, and pale yellow accents, subtle paper grain, melancholic but alive, Hollow Knight × Hyper Light Drifter, no text, transparent background, centered subject, three-quarter view
   ```
4. Generate 3 candidates. Save all to `assets/art/raw/player-v1.png` etc.
5. Pick winner against the key art:
   - Same line-weight as key art?
   - Same palette saturation?
   - Same "feel" (mood/pose energy)?
   - If 3 candidates are all drifty, regenerate up to 3 more — don't lower the bar.
6. Save winner to `assets/art/processed/player.png` (with rembg cleanup if needed).

- [ ] **Step 2: Copy processed sprite to served path**

```bash
cp assets/art/processed/player.png public/atlas/raw/player.png
```

(On Windows PowerShell: `Copy-Item assets/art/processed/player.png public/atlas/raw/player.png`.)

`public/` is served by Vite at the URL root; the file is now available at `/atlas/raw/player.png` in dev and in build.

- [ ] **Step 3: Modify `src/entities/Player.ts`**

Read `src/entities/Player.ts`. The current implementation:
- Constructs `this.body = new Graphics().circle(0, 0, PLAYER_RADIUS).fill(0xffffff)` with `this.body.tint = 0xffe066`.
- In `render(alpha)`, swaps `this.body.tint` between `0xffffff` (invuln) and `0xffe066` (normal).

Replace these with a Sprite. Update the imports at the top — remove `Graphics`, add `Sprite`:

```ts
import { Container, Sprite } from 'pixi.js';
```

Replace the constructor's body-creation block:
```ts
    this.view = new Container();
    this.body = new Graphics().circle(0, 0, PLAYER_RADIUS).fill(0xffffff);
    this.body.tint = 0xffe066;
    this.view.addChild(this.body);
```

With:
```ts
    this.view = new Container();
    this.body = Sprite.from('/atlas/raw/player.png');
    this.body.anchor.set(0.5, 0.5);
    // Visual footprint matches the existing collision radius (14px → 28px diameter).
    // Final tuning happens in playtest — bump width/height if the sprite reads too small/large.
    this.body.width = PLAYER_RADIUS * 2;
    this.body.height = PLAYER_RADIUS * 2;
    this.view.addChild(this.body);
```

Change the field type for `body`:
```ts
  private body: Sprite;
```

Replace the `render(alpha)` method — remove the tint swap entirely. HitFlash (via the M6.6 `ColorMatrixFilter`) handles the i-frame white flash on damage; for a pure visual cue during dodge i-frames, set `body.alpha` to 0.6 instead of swapping tint:

```ts
  render(alpha: number): void {
    const x = this.prevPos.x + (this.pos.x - this.prevPos.x) * alpha;
    const y = this.prevPos.y + (this.pos.y - this.prevPos.y) * alpha;
    this.view.position.set(x, y);
    // Slight transparency during any i-frame state — sprite color stays itself
    // (no tint swap). HitFlash covers the on-damage white pulse via M6.6 filter.
    this.body.alpha = this.isInvulnerable() ? 0.6 : 1;
  }
```

(The previous behavior — `body.tint = 0xffffff` during invuln — was a workaround because the body was a tinted Graphics circle. Now that the body is a painted sprite, fading alpha reads as a clearer i-frame signal.)

- [ ] **Step 4: Verify**
- `npx tsc --noEmit` clean.
- `npm test` — 188 passing.
- `npm run lint` silent.
- `npm run dev` — open the game, the player should now be the generated sprite. Move with WASD, fire with LMB (mouse), dodge with Space. Take a hit from a Husk — the sprite flashes pure white for 80ms (HitFlash), then returns. During the 600ms post-hit invuln, the sprite is at 60% opacity.

If the sprite renders too small/large vs the collision hitbox (you visually miss enemies you should hit, or vice versa): tune `PLAYER_RADIUS * 2` to `PLAYER_RADIUS * 2.4` or `* 1.6` — purely a visual-vs-collision tuning. The collision math is unchanged.

- [ ] **Step 5: Commit**

```bash
git add public/atlas/raw/player.png assets/art/raw/player-v*.png assets/art/processed/player.png src/entities/Player.ts assets/art/STYLE.md
git commit -m "feat(art): replace Player Graphics with Sprite (POC for atlas pipeline)"
```

**Playtest checkpoint:** the player is now art-not-shapes. Hit-flash reads clearly. Dodge i-frame fade is visible but not jarring. If anything looks off (sprite scale, anchor, flash timing), stop and tune now — every subsequent entity inherits this pattern.

---

## Task M7.3 — 5 enemy sprites + integrate

Generate all 5 enemy sprites in one session (Husk, Mote, Splinter, Effigy, Echo) and integrate. Same pattern as Player: swap the Graphics body for a Sprite, delete the `view.tint = COLOR` assignments, preserve all AI/collision/HitFlash behavior. Effigy and Echo have additional Graphics children (the telegraph line) — leave those untouched, swap only the body.

**Files:**
- Create: `assets/art/raw/husk-v*.png`, `mote-v*.png`, `splinter-v*.png`, `effigy-v*.png`, `echo-v*.png` (user-generated)
- Create: `assets/art/processed/husk.png`, `mote.png`, `splinter.png`, `effigy.png`, `echo.png`
- Create: `public/atlas/raw/husk.png`, `mote.png`, `splinter.png`, `effigy.png`, `echo.png`
- Modify: `src/entities/enemies/Husk.ts`
- Modify: `src/entities/enemies/Mote.ts`
- Modify: `src/entities/enemies/Splinter.ts`
- Modify: `src/entities/enemies/Effigy.ts`
- Modify: `src/entities/enemies/Echo.ts`

- [ ] **Step 1: Generate 5 enemy sprites (user-driven)**

For each of the 5 enemies, generate 2–3 candidates at Gemini using the locked template + the subject string from `STYLE.md`. The full prompts are:

**Husk:**
```
a hunched humanoid Husk, dark red robes, faceless, slowly walking, three-quarter view, hand-drawn ink and soft watercolor, surreal dreamlike style, limited palette of deep purple, bone white, and pale yellow accents, subtle paper grain, melancholic but alive, Hollow Knight × Hyper Light Drifter, no text, transparent background, centered subject, three-quarter view
```

**Mote:**
```
a small dream-mote, pink-red, drifting orb-creature with thin trailing wisps, hand-drawn ink and soft watercolor, surreal dreamlike style, limited palette of deep purple, bone white, and pale yellow accents, subtle paper grain, melancholic but alive, Hollow Knight × Hyper Light Drifter, no text, transparent background, centered subject, three-quarter view
```

**Splinter:**
```
a fractured purple shadow-creature, jagged segmented body, three-quarter view, hand-drawn ink and soft watercolor, surreal dreamlike style, limited palette of deep purple, bone white, and pale yellow accents, subtle paper grain, melancholic but alive, Hollow Knight × Hyper Light Drifter, no text, transparent background, centered subject, three-quarter view
```

**Effigy:**
```
a heavy brown effigy figure, lumbering, broad shoulders, three-quarter view, hand-drawn ink and soft watercolor, surreal dreamlike style, limited palette of deep purple, bone white, and pale yellow accents, subtle paper grain, melancholic but alive, Hollow Knight × Hyper Light Drifter, no text, transparent background, centered subject, three-quarter view
```

**Echo:**
```
a small stationary echo-totem, salmon-red, single watching eye, perched and still, hand-drawn ink and soft watercolor, surreal dreamlike style, limited palette of deep purple, bone white, and pale yellow accents, subtle paper grain, melancholic but alive, Hollow Knight × Hyper Light Drifter, no text, transparent background, centered subject, three-quarter view
```

For each:
1. Save 2–3 candidates to `assets/art/raw/<name>-v1.png`, `-v2.png`, `-v3.png`.
2. Pick the winner against the key art's style baseline.
3. Save chosen to `assets/art/processed/<name>.png` (rembg cleanup if halos).
4. Copy to `public/atlas/raw/<name>.png`.

If 3 in a row drift off-style (e.g. the watercolor tone gets crunchy, the palette shifts), **stop and regenerate the key art**, then resume. Drift compounds — fixing it later is harder than catching it now.

- [ ] **Step 2: Modify `src/entities/enemies/Husk.ts`**

Read the file. Swap the Graphics-body pattern for a Sprite. Update imports:
```ts
import { Sprite } from 'pixi.js';
```

Replace the constructor:
```ts
  constructor() {
    // White geometry + tint so HitFlash works (same pattern as M1.8 debug enemy).
    this.view = new Graphics().circle(0, 0, HUSK_RADIUS).fill(0xffffff);
    this.view.tint = HUSK_COLOR;
    this.view.visible = false;
  }
```

With:
```ts
  constructor() {
    this.view = Sprite.from('/atlas/raw/husk.png');
    this.view.anchor.set(0.5, 0.5);
    this.view.width = HUSK_RADIUS * 2;
    this.view.height = HUSK_RADIUS * 2;
    this.view.visible = false;
  }
```

Update the field type:
```ts
  readonly view: Sprite;
```

Update `spawn()` — remove the `this.view.tint = HUSK_COLOR;` line (the sprite is painted):
```ts
  spawn(at: Vec2): void {
    this.pos = new Vec2(at.x, at.y);
    this.prevPos = new Vec2(at.x, at.y);
    this.health = new Health(HUSK_HP);
    this.view.visible = true;
  }
```

Remove the `HUSK_COLOR` constant if nothing else uses it (it's only referenced in this file). After the edit, `HUSK_COLOR` is dead code — delete the line:
```ts
const HUSK_COLOR = 0xc04060;
```

NOTE: `GameScene.handleProjectileHits` is called with `killColor` (the burst particle color) — that's a SEPARATE color passed from GameScene, not from this file's constant. Husk's death burst color lives in GameScene where the pool is wired. Leave that alone — M7.8 re-tunes those if they clash.

- [ ] **Step 3: Modify `src/entities/enemies/Mote.ts`**

Same pattern as Husk. Read the file. Update imports, swap constructor, drop `MOTE_COLOR` constant + the `tint` assignments in constructor and `spawn()`. Use `MOTE_RADIUS * 2` for width/height. Final file structure mirrors the Husk edit exactly.

- [ ] **Step 4: Modify `src/entities/enemies/Splinter.ts`**

Same pattern as Husk. Splinter is structurally the same (single `Graphics`, no Container wrapper) — the M3.3 note about "split-on-death" doesn't change the entity's *view*, only what GameScene does on its kill callback. One composite sprite that visually conveys "segmented/fractured" is enough — the prompt's "jagged segmented body" carries that.

Use `SPLINTER_RADIUS * 2` for width/height. Drop `SPLINTER_COLOR`. Same edits as Husk.

- [ ] **Step 5: Modify `src/entities/enemies/Effigy.ts`**

Effigy uses a `Container` wrapper with both a `body: Graphics` (the visible enemy) and a `telegraph: Graphics` (the charge-direction line). Swap ONLY the body — keep the telegraph as Graphics.

Update imports — add `Sprite`, keep `Graphics` (still used for telegraph):
```ts
import { Graphics, Container, Sprite } from 'pixi.js';
```

Replace the constructor:
```ts
  constructor() {
    this.view = new Container();
    this.body = new Graphics().circle(0, 0, EFFIGY_RADIUS).fill(0xffffff);
    this.body.tint = EFFIGY_COLOR;
    this.telegraph = new Graphics();
    this.view.addChild(this.body);
    this.view.addChild(this.telegraph);
    this.view.visible = false;
  }
```

With:
```ts
  constructor() {
    this.view = new Container();
    this.body = Sprite.from('/atlas/raw/effigy.png');
    this.body.anchor.set(0.5, 0.5);
    this.body.width = EFFIGY_RADIUS * 2;
    this.body.height = EFFIGY_RADIUS * 2;
    this.telegraph = new Graphics();
    this.view.addChild(this.body);
    this.view.addChild(this.telegraph);
    this.view.visible = false;
  }
```

Update field type:
```ts
  private body: Sprite;
```

Update `spawn()` — drop the `this.body.tint = EFFIGY_COLOR;` line:
```ts
  spawn(at: Vec2): void {
    this.pos = new Vec2(at.x, at.y);
    this.prevPos = new Vec2(at.x, at.y);
    this.health = new Health(EFFIGY_HP);
    this.ai.reset();
    this.view.visible = true;
    this.telegraph.clear();
  }
```

Drop `EFFIGY_COLOR` if no other references. The telegraph's `stroke({ color: 0xff4040, ... })` stays — that's the charge-attack warning line, not the body color.

- [ ] **Step 6: Modify `src/entities/enemies/Echo.ts`**

Same pattern as Effigy — Container + body Graphics + telegraph Graphics. Swap the body, leave the telegraph alone. Drop `ECHO_COLOR`. Use `ECHO_RADIUS * 2` for width/height. Keep the telegraph stroke color (`0xff4040`) — it's the attack-line warning, intentional red.

- [ ] **Step 7: Verify**
- `npx tsc --noEmit` clean.
- `npm test` — 188 passing.
- `npm run lint` silent.
- `npm run dev` — play 90 seconds. Spawn waves should bring in Husks first, then Motes, etc. Verify:
  - Every enemy renders as the generated sprite, not a colored circle.
  - HitFlash fires pure white on hit for each enemy.
  - Splinter dies → spawns smaller Splinters; the smaller ones use the same sprite.
  - Effigy's charge telegraph (red line) still draws when charging.
  - Echo's targeting line (red telegraph) still draws when winding up.

If any enemy sprite reads too small or too large relative to collision: tune the `* 2` multiplier per enemy. Splinter at `* 2.4` may read better visually than `* 2` because the jagged body has empty pixels around it.

- [ ] **Step 8: Commit**

```bash
git add public/atlas/raw/husk.png public/atlas/raw/mote.png public/atlas/raw/splinter.png public/atlas/raw/effigy.png public/atlas/raw/echo.png assets/art/raw/husk-v*.png assets/art/raw/mote-v*.png assets/art/raw/splinter-v*.png assets/art/raw/effigy-v*.png assets/art/raw/echo-v*.png assets/art/processed/husk.png assets/art/processed/mote.png assets/art/processed/splinter.png assets/art/processed/effigy.png assets/art/processed/echo.png src/entities/enemies/Husk.ts src/entities/enemies/Mote.ts src/entities/enemies/Splinter.ts src/entities/enemies/Effigy.ts src/entities/enemies/Echo.ts assets/art/STYLE.md
git commit -m "feat(art): replace 5 enemy types with sprites (Husk/Mote/Splinter/Effigy/Echo)"
```

**Playtest checkpoint:** every enemy is now art. Combat reads as illustrated creatures, not colored shapes. The dream is starting to look like a dream.

---

## Task M7.4 — Boss 3 phase sprites + integrate (phase swap on transition)

Generate the boss in three phase forms — Awakening (closed/curled), Reaching (open/grasping), Unraveling (fractured/dissolving). Integrate as a single Sprite that swaps texture on phase change. The boss already has a `phaseChangedThisTick` flag (M6.4) — reuse it here.

**Files:**
- Create: `assets/art/raw/boss-awakening-v*.png`, `boss-reaching-v*.png`, `boss-unraveling-v*.png` (user-generated)
- Create: `assets/art/processed/boss-awakening.png`, `boss-reaching.png`, `boss-unraveling.png`
- Create: `public/atlas/raw/boss-awakening.png`, `boss-reaching.png`, `boss-unraveling.png`
- Modify: `src/entities/Boss.ts`

- [ ] **Step 1: Generate 3 boss phase sprites (user-driven)**

For each phase, generate 2–3 candidates with these prompts:

**Boss — Awakening (Phase 1):**
```
the Sleeper boss curled and dormant, dark indigo, closed form, three-quarter view, large, hand-drawn ink and soft watercolor, surreal dreamlike style, limited palette of deep purple, bone white, and pale yellow accents, subtle paper grain, melancholic but alive, Hollow Knight × Hyper Light Drifter, no text, transparent background, centered subject, three-quarter view
```

**Boss — Reaching (Phase 2):**
```
the Sleeper boss open and grasping with multiple twisted arms, dark indigo, three-quarter view, large, hand-drawn ink and soft watercolor, surreal dreamlike style, limited palette of deep purple, bone white, and pale yellow accents, subtle paper grain, melancholic but alive, Hollow Knight × Hyper Light Drifter, no text, transparent background, centered subject, three-quarter view
```

**Boss — Unraveling (Phase 3):**
```
the Sleeper boss fractured and dissolving into wisps, dark indigo, three-quarter view, large, hand-drawn ink and soft watercolor, surreal dreamlike style, limited palette of deep purple, bone white, and pale yellow accents, subtle paper grain, melancholic but alive, Hollow Knight × Hyper Light Drifter, no text, transparent background, centered subject, three-quarter view
```

Acceptance test for the trio: when laid out side by side, the three forms should read as the same character progressively undoing itself. Awakening = closed and resting; Reaching = open, multi-armed, threatening; Unraveling = visibly coming apart. If phase 2 doesn't look like phase 1's character "opened", re-prompt — silhouette continuity matters more than per-phase novelty.

Save 2–3 candidates per phase to `assets/art/raw/`, pick winners, save to `assets/art/processed/`, copy to `public/atlas/raw/`.

- [ ] **Step 2: Modify `src/entities/Boss.ts` to use phase-keyed Sprite**

Read `src/entities/Boss.ts`. Update imports — replace `Graphics` with `Sprite`, keep `Container`, add `Texture`:
```ts
import { Container, Sprite, Texture, Assets } from 'pixi.js';
```

Add a phase-to-texture-url map as a module-level const, before the class:
```ts
const PHASE_TEXTURE_URLS: Record<BossPhase, string> = {
  awakening: '/atlas/raw/boss-awakening.png',
  reaching: '/atlas/raw/boss-reaching.png',
  unraveling: '/atlas/raw/boss-unraveling.png',
};
```

Replace the constructor:
```ts
  constructor() {
    this.view = new Container();
    this.body = new Graphics().circle(0, 0, BOSS_RADIUS).fill(0xffffff);
    this.body.tint = BOSS_COLOR;
    this.view.addChild(this.body);
    this.view.visible = false;
  }
```

With:
```ts
  constructor() {
    this.view = new Container();
    // Start in awakening phase — texture swaps on phase change in update().
    this.body = Sprite.from(PHASE_TEXTURE_URLS.awakening);
    this.body.anchor.set(0.5, 0.5);
    this.body.width = BOSS_RADIUS * 2;
    this.body.height = BOSS_RADIUS * 2;
    this.view.addChild(this.body);
    this.view.visible = false;
  }
```

Update the field type:
```ts
  private body: Sprite;
```

In `spawn()`, drop the `this.body.tint = BOSS_COLOR;` line AND reset the body's texture to the awakening phase (in case the boss is respawning after Play Again from a previous run that ended mid-Unraveling):
```ts
  spawn(at: Vec2): void {
    this.pos = new Vec2(at.x, at.y);
    this.prevPos = new Vec2(at.x, at.y);
    this.health = new Health(BOSS_HP);
    this.active = true;
    this.view.visible = true;
    this.body.texture = Texture.from(PHASE_TEXTURE_URLS.awakening);
    this.phase = 'awakening';
    this.phaseTimer = 0;
    this.summonTimer = 0;
    this.burstOffset = 0;
    this.spiralAngle = 0;
    this.fireRequests = [];
    this.summonRequests = 0;
    this.phaseChangedThisTick = false;
  }
```

In `update(dt, _playerPos)`, after the existing block that sets `this.phaseChangedThisTick = true;` on transition, add the texture swap. The current block:
```ts
    if (this.phase !== prevPhase) {
      this.phaseTimer = 0;
      this.summonTimer = 0;
      this.phaseChangedThisTick = true;
    }
```

Replace with:
```ts
    if (this.phase !== prevPhase) {
      this.phaseTimer = 0;
      this.summonTimer = 0;
      this.phaseChangedThisTick = true;
      // Swap the boss sprite to match the new phase form.
      this.body.texture = Texture.from(PHASE_TEXTURE_URLS[this.phase]);
    }
```

`Texture.from(url)` is synchronous and returns from PixiJS's texture cache once the URL has been loaded (which happens on the first `Sprite.from(url)` call — that's automatic). All three phase textures should be in the cache by spawn time; if any aren't, PixiJS returns a placeholder texture that loads in the background. For M7.4 with direct-URL loading, prewarm by adding a one-time preload in `spawn()`:

After `this.body.texture = Texture.from(PHASE_TEXTURE_URLS.awakening);` in `spawn()`, add a fire-and-forget preload for the other two phases so they're hot in cache by the time the boss transitions:
```ts
    // Prewarm phase 2/3 textures so the transition is instant (no fetch hitch).
    void Assets.load(PHASE_TEXTURE_URLS.reaching);
    void Assets.load(PHASE_TEXTURE_URLS.unraveling);
```

(In M7.7 the atlas handles this implicitly — all three textures arrive in one batch. The prewarm becomes a no-op, but it's safe to leave the lines until then.)

Drop the `BOSS_COLOR` constant if nothing else uses it. The boss-death particle burst in `GameScene` uses a literal `0x40103f` — that's the dark indigo particle color, unrelated to this sprite's color. Leave it.

- [ ] **Step 3: Verify**
- `npx tsc --noEmit` clean.
- `npm test` — 188 passing.
- `npm run lint` silent.
- `npm run dev` — wait for or force the boss spawn (default 6:30 — for faster testing, you can temporarily lower the spawn time in `GameScene.update`; revert before commit). Damage the boss to 66% HP — the boss sprite should swap to the Reaching form. Damage to 33% HP — swap to Unraveling. Each swap is accompanied by the M6.4 SFX + time-slow pulse + screen shake (those still fire — the phase-change flag drives all of them).

If the swap stutters on first transition (texture not yet loaded): the prewarm in `spawn()` should prevent this. If it still hitches, raise the prewarm to happen in `enter()` of GameScene — `void Assets.load(PHASE_TEXTURE_URLS.reaching); void Assets.load(PHASE_TEXTURE_URLS.unraveling);` early. M7.7 removes this concern.

- [ ] **Step 4: Commit**

```bash
git add public/atlas/raw/boss-awakening.png public/atlas/raw/boss-reaching.png public/atlas/raw/boss-unraveling.png assets/art/raw/boss-*-v*.png assets/art/processed/boss-*.png src/entities/Boss.ts assets/art/STYLE.md
git commit -m "feat(art): replace Boss with 3 phase-driven Sprites (texture swap on phase change)"
```

**Playtest checkpoint:** boss fight reads as three distinct forms. The phase transition is now visual (sprite swap) + audible (SFX) + kinetic (slow-mo + shake). This is the single most "produced" moment in the game — verify it lands.

---

## Task M7.5 — Projectile + essence sprites + integrate

Generate 3 silhouette sprites (player projectile, enemy projectile, essence orb), all white/grayscale so the existing `view.tint` pattern composes the runtime color (mutation blend for player projectiles, red for enemy projectiles, lavender for essence). This is the LAST entity-swap task; M7.6 is UI only.

**Files:**
- Create: `assets/art/raw/projectile-player-v*.png`, `projectile-enemy-v*.png`, `essence-v*.png` (user-generated)
- Create: `assets/art/processed/projectile-player.png`, `projectile-enemy.png`, `essence.png`
- Create: `public/atlas/raw/projectile-player.png`, `projectile-enemy.png`, `essence.png`
- Modify: `src/entities/Projectile.ts`
- Modify: `src/entities/EnemyProjectile.ts`
- Modify: `src/entities/Essence.ts`

- [ ] **Step 1: Generate 3 silhouette sprites (user-driven)**

These three have the silhouette addendum appended — solid white, no internal detail. Critical for the tint pattern.

**Projectile (player):**
```
a small magical projectile orb, hand-drawn ink and soft watercolor, surreal dreamlike style, limited palette of deep purple, bone white, and pale yellow accents, subtle paper grain, melancholic but alive, Hollow Knight × Hyper Light Drifter, no text, transparent background, centered subject, three-quarter view, solid white silhouette, no internal detail, single shape, no color
```

**Projectile (enemy):**
```
a small dark magical projectile orb, hand-drawn ink and soft watercolor, surreal dreamlike style, limited palette of deep purple, bone white, and pale yellow accents, subtle paper grain, melancholic but alive, Hollow Knight × Hyper Light Drifter, no text, transparent background, centered subject, three-quarter view, solid white silhouette, no internal detail, single shape, no color
```

**Essence:**
```
a small floating teardrop essence orb, hand-drawn ink and soft watercolor, surreal dreamlike style, limited palette of deep purple, bone white, and pale yellow accents, subtle paper grain, melancholic but alive, Hollow Knight × Hyper Light Drifter, no text, transparent background, centered subject, three-quarter view, solid white silhouette, no internal detail, single shape, no color
```

Acceptance for silhouettes: each sprite is a single solid white shape on transparent — no purple/yellow/red anywhere inside the shape. If Nano Banana ignores the silhouette addendum and includes colored detail (it sometimes does), generate again with the addendum first in the prompt order, or do a 1-shot edit: load the candidate, prompt "make this pure white silhouette only, no internal color."

If a silhouette has gradient or internal shading: it'll tint-compose as the mid-color, not the requested tint. That's acceptable for the essence (lavender × mid-grey = muted lavender, readable) but unacceptable for projectiles where mutation color matters (multishot tints projectiles purple — purple × shaded grey = muddy purple-grey, unreadable). Stricter pass on projectile silhouettes than essence.

Save 2–3 candidates per asset → pick → process → copy to `public/atlas/raw/`.

- [ ] **Step 2: Modify `src/entities/Projectile.ts`**

Read the file. Update imports — replace `Graphics` with `Sprite`:
```ts
import { Sprite } from 'pixi.js';
```

Replace the constructor:
```ts
  constructor() {
    this.view = new Graphics().circle(0, 0, 1).fill(0xffffff);
    this.view.tint = 0xffe066;
    this.view.visible = false;
  }
```

With:
```ts
  constructor() {
    this.view = Sprite.from('/atlas/raw/projectile-player.png');
    this.view.anchor.set(0.5, 0.5);
    // The view is scaled per-shot in fire() so radius can vary per cast.
    // Initialize to 1 to match the old Graphics unit-circle scale baseline.
    this.view.width = 1;
    this.view.height = 1;
    this.view.tint = 0xffe066;
    this.view.visible = false;
  }
```

Update field type:
```ts
  readonly view: Sprite;
```

The existing `fire()` method already sets `this.view.tint = cfg.color;` and `this.view.scale.set(cfg.radius);` — both work on a Sprite identically. **Leave `fire()` unchanged.** The tint composes against the white silhouette to produce the mutation-blended color. The scale uniformly enlarges the sprite from a 1×1 baseline up to whatever the mutation's `projectileRadius` resolves to.

NOTE: with the old Graphics, the geometry was a unit circle (radius 1) scaled by `cfg.radius` to the final pixel size. With a Sprite, the "geometry" is whatever the loaded image is — likely 256×256 or 512×512 pixels. Setting `width = 1` and `height = 1` in the constructor normalizes it to a 1×1 base so the existing `scale.set(cfg.radius)` math produces the same final size. The first frame of any sprite is a single pixel until `fire()` rescales — that's fine, the constructor doesn't render.

- [ ] **Step 3: Modify `src/entities/EnemyProjectile.ts`**

Same pattern. The enemy projectile has a fixed radius (`ENEMY_PROJECTILE_RADIUS = 4`) and a fixed color (`ENEMY_PROJECTILE_COLOR = 0xff4040`), so it's simpler — no per-shot scale, just one fixed-size sprite.

Update imports:
```ts
import { Sprite } from 'pixi.js';
```

Replace the constructor:
```ts
  constructor() {
    this.view = new Graphics()
      .circle(0, 0, ENEMY_PROJECTILE_RADIUS)
      .fill(0xffffff);
    this.view.tint = ENEMY_PROJECTILE_COLOR;
    this.view.visible = false;
  }
```

With:
```ts
  constructor() {
    this.view = Sprite.from('/atlas/raw/projectile-enemy.png');
    this.view.anchor.set(0.5, 0.5);
    this.view.width = ENEMY_PROJECTILE_RADIUS * 2;
    this.view.height = ENEMY_PROJECTILE_RADIUS * 2;
    this.view.tint = ENEMY_PROJECTILE_COLOR;
    this.view.visible = false;
  }
```

Update field type:
```ts
  readonly view: Sprite;
```

`fire()` doesn't touch tint or scale — leave it alone.

- [ ] **Step 4: Modify `src/entities/Essence.ts`**

Same pattern. Essence has a fixed radius (6) and a fixed color (`ESSENCE_COLOR = 0xc0a0ff`).

Update imports:
```ts
import { Sprite } from 'pixi.js';
```

Replace the constructor:
```ts
  constructor() {
    this.view = new Graphics().circle(0, 0, ESSENCE_RADIUS).fill(0xffffff);
    this.view.tint = ESSENCE_COLOR;
    this.view.visible = false;
  }
```

With:
```ts
  constructor() {
    this.view = Sprite.from('/atlas/raw/essence.png');
    this.view.anchor.set(0.5, 0.5);
    this.view.width = ESSENCE_RADIUS * 2;
    this.view.height = ESSENCE_RADIUS * 2;
    this.view.tint = ESSENCE_COLOR;
    this.view.visible = false;
  }
```

Update field type:
```ts
  readonly view: Sprite;
```

The existing `update()` does `this.view.alpha = ...` for the fadeout — `alpha` works identically on Sprite. Leave it.

- [ ] **Step 5: Verify**
- `npx tsc --noEmit` clean.
- `npm test` — 188 passing.
- `npm run lint` silent.
- `npm run dev` — fire a few shots (player projectiles), get hit by an Echo shot (enemy projectile), absorb essence drops. Verify:
  - Player projectiles render as the silhouette tinted yellow at run start. After absorbing a mutation, the color blends — e.g. with Bigger active, projectiles are visibly larger and tinted; with Multishot, the fan-spread is visually still 3 projectiles, all silhouettes, all tinted.
  - Enemy projectiles render as the silhouette tinted red.
  - Essence pickups render as the silhouette tinted lavender, fade-out works in the last second.
  - Tint composition reads cleanly — no muddy mid-tones. If projectiles look "dirty" (washed out or grey-ish), the silhouette has too much internal shading; regenerate with stricter silhouette enforcement.

If projectile scale looks wrong: check that `fire()` still calls `this.view.scale.set(cfg.radius)`. The Sprite's `scale.set(N)` multiplies from the constructor-set 1×1 base, producing N×N pixels — same math as the old Graphics. If projectiles look too small or too large overall, the issue is the source sprite's tightness — re-render with a tighter crop, or adjust the `width = 1` baseline (e.g. `width = 2` doubles every shot).

- [ ] **Step 6: Commit**

```bash
git add public/atlas/raw/projectile-player.png public/atlas/raw/projectile-enemy.png public/atlas/raw/essence.png assets/art/raw/projectile-*-v*.png assets/art/raw/essence-v*.png assets/art/processed/projectile-*.png assets/art/processed/essence.png src/entities/Projectile.ts src/entities/EnemyProjectile.ts src/entities/Essence.ts assets/art/STYLE.md
git commit -m "feat(art): replace projectiles + essence with white-silhouette sprites (tint composes)"
```

**Playtest checkpoint:** combat now reads as illustrated. Mutation color blending (M4.9) composes cleanly against the white silhouettes — multishot purple-and-yellow, bigger-pierce blend, all visible. Essence drops look like glowing lavender teardrops.

---

## Task M7.6 — Mutation card art (Path A: 8 unique / Path B: single tinted frame)

The mutation picker shows 3 cards on screen at offering time (2:00, 4:00, 6:00). Each card has a name, description, and a colored border keyed to the mutation. The HUD also shows tiny mutation dots in a row for active mutations.

Two paths to choose from at the start of this task:

- **Path A — Full unique art (recommended only if quality matters more than time).** Generate 8 unique sprites, one per mutation. Each is an iconic illustration of the mutation's effect. Card UI adds the sprite as a centered icon between the name and description. HUD dot row stays as colored dots (current) — the sprites would be too small at 12px dot size.
  - Pros: Each card feels hand-crafted; mutations have identity beyond their text label.
  - Cons: 8 generations (~80 min), every one needs to compose with the card layout, and the icons need to read as the named effect (multishot = "3 arrows fanning out" reads instantly; lifesteal = "heart on a blade" requires viewer interpretation).
- **Path B — Single tinted frame (recommended for first pass).** Generate ONE icon: a circular frame with a glowing center dot, painted in pure white silhouette. In `MutationCard`, render the frame as a Sprite tinted by `mutation.color`. All 8 mutations share the same frame but read different by color.
  - Pros: 1 generation. Identity comes from the existing `mutation.color` (already distinct per id). Cards still look more "finished" than the current text-only block.
  - Cons: All 8 mutations look the same shape; players who don't read text can't distinguish them by glyph.

**Recommendation: ship Path B in M7.** If after the acceptance playtest the cards feel under-produced, Path A is a follow-up that doesn't block M8. The cut-list above pre-approves "mutation card unique art" as the second cut after background texture — so even Path B may get cut to current colored-dot fallback if bandwidth tightens.

**This plan documents Path B in detail; Path A appears as an inline alternate at Step 3.**

**Files (Path B):**
- Create: `assets/art/raw/mutation-frame-v*.png` (user-generated)
- Create: `assets/art/processed/mutation-frame.png`
- Create: `public/atlas/raw/mutation-frame.png`
- Modify: `src/ui/MutationCard.ts`

**Files (Path A — alternate):**
- Create: 8 raws + 8 processed + 8 served PNGs for `mutation-multishot`, `mutation-pierce`, `mutation-bigger`, `mutation-rapid`, `mutation-homing`, `mutation-split`, `mutation-lifesteal`, `mutation-detonate`.
- Modify: `src/ui/MutationCard.ts` (load by id).

- [ ] **Step 1: Pick a path with the user**

Present Path A vs Path B to the user. Default: Path B. If the user says "let's do full", switch to Path A and follow the alternate at Step 3.

- [ ] **Step 2: Generate the icon sprite(s) (user-driven)**

**Path B prompt:**
```
a circular ornate frame with a glowing center dot, simple iconic glyph design, hand-drawn ink, transparent background, centered subject, solid white silhouette, no internal detail, single shape, no color
```

Generate 3 candidates. Pick the cleanest readable frame. Save to `assets/art/processed/mutation-frame.png` and copy to `public/atlas/raw/mutation-frame.png`.

**Path A prompts (only if Path A chosen):**

For each mutation, one focused icon:

| Mutation id | Subject string |
|---|---|
| multishot | `three arrows fanning outward, iconic glyph` |
| pierce | `an arrow piercing through a circle, iconic glyph` |
| bigger | `a small dot and a large dot side by side with a plus sign, iconic glyph` |
| rapid | `three quick stacked motion lines, iconic glyph` |
| homing | `an arrow curving toward a target, iconic glyph` |
| split | `one circle splitting into three smaller circles, iconic glyph` |
| lifesteal | `a heart shape on top of a blade, iconic glyph` |
| detonate | `an outward radial burst of jagged lines, iconic glyph` |

Each prompt appended with: `, hand-drawn ink, transparent background, centered subject, solid white silhouette, no internal detail, single shape, no color`

Generate 1–2 per mutation (8–16 total). Save raws to `assets/art/raw/mutation-<id>-v*.png`, processed to `assets/art/processed/mutation-<id>.png`, served to `public/atlas/raw/mutation-<id>.png`.

- [ ] **Step 3: Modify `src/ui/MutationCard.ts`**

Read the file. The current implementation renders a dark bg + colored border + name text + description text. We'll add a sprite icon centered between the name and description text.

**Path B implementation:**

Update imports — add `Sprite`:
```ts
import { Container, Graphics, Text, Sprite } from 'pixi.js';
```

Add an icon size constant near the top:
```ts
const ICON_SIZE = 80;
const ICON_Y = 160; // sits between name (y=40, height ~20) and description (y=100)
```

Hmm — looking at the current layout: name at y=40, description at y=100. Let's move the description down to make room for an icon:

Modify `descText.position.set(CARD_WIDTH / 2, 100)` to `descText.position.set(CARD_WIDTH / 2, 200)` — gives ~80px gap for an icon at y=110.

Then update `ICON_Y` to match:
```ts
const ICON_Y = 110;
```

In the constructor, after the `descText.position.set(...)` line and before the `addChild(...)` line, create and position the icon:
```ts
    const icon = Sprite.from('/atlas/raw/mutation-frame.png');
    icon.anchor.set(0.5, 0);
    icon.width = ICON_SIZE;
    icon.height = ICON_SIZE;
    icon.tint = mutation.color;
    icon.position.set(CARD_WIDTH / 2, ICON_Y);
```

Update the `descText.position.set(CARD_WIDTH / 2, 100)` line to `descText.position.set(CARD_WIDTH / 2, 200)`.

Update `addChild` to include the icon:
```ts
    this.container.addChild(this.bg, this.border, this.nameText, icon, this.descText);
```

**Path A implementation (alternate, in lieu of Path B Step 3):**

Same as Path B, but use a per-mutation sprite URL:
```ts
    const icon = Sprite.from(`/atlas/raw/mutation-${mutation.id}.png`);
    icon.anchor.set(0.5, 0);
    icon.width = ICON_SIZE;
    icon.height = ICON_SIZE;
    // No tint — the per-mutation sprite carries its own visual identity.
    icon.position.set(CARD_WIDTH / 2, ICON_Y);
```

(Drop the `icon.tint = mutation.color;` line under Path A; the per-id sprite supplies its own identity.)

- [ ] **Step 4: HUD dot row — no change**

`src/ui/HUD.ts`'s `setActiveMutations(colors)` draws a row of 12px-diameter Graphics dots tinted per mutation. Those stay — they're too small for sprite art to read at that scale. The colored dots remain a clean active-mutation indicator.

- [ ] **Step 5: Verify**
- `npx tsc --noEmit` clean.
- `npm test` — 188 passing.
- `npm run lint` silent.
- `npm run dev` — survive to 2:00. The mutation picker opens with 3 cards.
  - Path B: each card has a white-silhouette circular frame icon, tinted to the mutation's color, centered above the description.
  - Path A: each card has a unique iconic illustration above the description, painted in style.
  - HUD dot row at top-left still shows colored dots for active mutations (unchanged).
  - Card click registration still works — picking a card applies the mutation, picker closes.

- [ ] **Step 6: Commit**

```bash
# Path B
git add public/atlas/raw/mutation-frame.png assets/art/raw/mutation-frame-v*.png assets/art/processed/mutation-frame.png src/ui/MutationCard.ts assets/art/STYLE.md
git commit -m "feat(art): mutation cards get tinted-frame icon (Path B: single sprite, 8 colors)"
```

(Under Path A, replace the file list with all 8 mutation icons and use commit message `feat(art): mutation cards get unique icon art (Path A: 8 sprites)`.)

**Playtest checkpoint:** cards feel like cards now, not text blocks. The picker moment reads as a deliberate choice screen, not a debug overlay.

---

## Task M7.7 — Atlas pack + load via PixiJS Assets API

Pack all 22 sprites (plus the optional 8 mutation Path A sprites if chosen) into a single `main.json` + `main.png` atlas using free-tex-packer.com. Refactor every `Sprite.from('/atlas/raw/X.png')` call site to `Sprite.from('X')` so they load from the atlas's alias map. Add a `await Assets.load('/atlas/main.json')` to `main.ts` before GameScene enter. Delete the temporary `public/atlas/raw/*.png` files since they're now baked into the atlas.

**Files:**
- Create: `public/atlas/main.json` (free-tex-packer output)
- Create: `public/atlas/main.png` (free-tex-packer output)
- Modify: `src/main.ts` (add Assets.load before scene.enter)
- Modify: `src/entities/Player.ts` (atlas alias)
- Modify: `src/entities/enemies/Husk.ts`, `Mote.ts`, `Splinter.ts`, `Effigy.ts`, `Echo.ts` (atlas alias)
- Modify: `src/entities/Boss.ts` (atlas alias for 3 phases; drop the Assets.load prewarm)
- Modify: `src/entities/Projectile.ts`, `EnemyProjectile.ts`, `Essence.ts` (atlas alias)
- Modify: `src/ui/MutationCard.ts` (atlas alias)
- Delete: `public/atlas/raw/*.png` (no longer needed; the atlas image replaces them)

- [ ] **Step 1: Pack the atlas (user-driven)**

User instructions:

1. Open https://free-tex-packer.com in your browser.
2. Drag every file from `public/atlas/raw/` into the upload area. For Path B mutation, you have 22 sprites; for Path A, 30.
3. Settings:
   - Texture name: `main`
   - Texture format: PNG
   - Data format: JSON (Pixi) — outputs the format PixiJS Assets API consumes
   - Trim mode: trim (removes transparent padding from each frame)
   - Allow rotation: off (simpler debugging)
   - Power of two: on (GPU-friendly)
4. Click Export and download the zip. Inside it:
   - `main.json` — the metadata + frame map
   - `main.png` — the packed texture
5. Save both files to `public/atlas/main.json` and `public/atlas/main.png`.
6. Open `main.json` in a text editor. The `frames` object's keys are the aliases — verify they match the alias column from `STYLE.md` (e.g. `"player.png"`, `"husk.png"`, ...). free-tex-packer uses the input filename (with extension) as the key. We'll accept that and use `Sprite.from('player.png')` style aliases in code — OR we can configure free-tex-packer to strip extensions. If you want clean aliases without `.png`:
   - In free-tex-packer settings, check the option for "remove file extensions" or similar (label varies).
   - If unavailable, do a one-time JSON edit: search-replace `.png":` to `":` in `main.json`, and update the in-code aliases below to also drop the `.png`.

**For this plan, we use the WITH-extension convention** (`Sprite.from('player.png')`). It's the free-tex-packer default and avoids JSON post-processing. If you stripped extensions, drop the `.png` from every `Sprite.from(...)` call below.

- [ ] **Step 2: Modify `src/main.ts` to load the atlas at startup**

Read `src/main.ts`. After `Input.attach();` and before the `const sceneRoot = new Container();` line, add the atlas load:

```ts
  // Preload the sprite atlas — every Sprite.from('alias') after this is sync.
  await Assets.load('/atlas/main.json');
```

Add the import:
```ts
import { Application, Assets, Container } from 'pixi.js';
```

So the top of `start()` reads:
```ts
async function start() {
  const app = new Application();
  await app.init({ ... });

  const host = document.getElementById('app');
  if (!host) throw new Error('#app element missing');
  host.appendChild(app.canvas);

  Input.attach();

  // Preload the sprite atlas — every Sprite.from('alias') after this is sync.
  await Assets.load('/atlas/main.json');

  const sceneRoot = new Container();
  app.stage.addChild(sceneRoot);

  const scene = new GameScene();
  await scene.enter();
  ...
```

- [ ] **Step 3: Refactor `Sprite.from(...)` URLs to atlas aliases**

For every file modified in M7.2–M7.6, replace the URL with the atlas alias. The mapping:

| File | Old | New |
|---|---|---|
| `src/entities/Player.ts` | `Sprite.from('/atlas/raw/player.png')` | `Sprite.from('player.png')` |
| `src/entities/enemies/Husk.ts` | `Sprite.from('/atlas/raw/husk.png')` | `Sprite.from('husk.png')` |
| `src/entities/enemies/Mote.ts` | `Sprite.from('/atlas/raw/mote.png')` | `Sprite.from('mote.png')` |
| `src/entities/enemies/Splinter.ts` | `Sprite.from('/atlas/raw/splinter.png')` | `Sprite.from('splinter.png')` |
| `src/entities/enemies/Effigy.ts` | `Sprite.from('/atlas/raw/effigy.png')` | `Sprite.from('effigy.png')` |
| `src/entities/enemies/Echo.ts` | `Sprite.from('/atlas/raw/echo.png')` | `Sprite.from('echo.png')` |
| `src/entities/Boss.ts` | three `PHASE_TEXTURE_URLS` entries (`/atlas/raw/boss-*.png`) | rename const to `PHASE_TEXTURE_ALIASES`; values become `'boss-awakening.png'`, `'boss-reaching.png'`, `'boss-unraveling.png'` |
| `src/entities/Projectile.ts` | `Sprite.from('/atlas/raw/projectile-player.png')` | `Sprite.from('projectile-player.png')` |
| `src/entities/EnemyProjectile.ts` | `Sprite.from('/atlas/raw/projectile-enemy.png')` | `Sprite.from('projectile-enemy.png')` |
| `src/entities/Essence.ts` | `Sprite.from('/atlas/raw/essence.png')` | `Sprite.from('essence.png')` |
| `src/ui/MutationCard.ts` (Path B) | `Sprite.from('/atlas/raw/mutation-frame.png')` | `Sprite.from('mutation-frame.png')` |
| `src/ui/MutationCard.ts` (Path A) | `Sprite.from(\`/atlas/raw/mutation-${id}.png\`)` | `Sprite.from(\`mutation-${id}.png\`)` |

For `src/entities/Boss.ts`, also DROP the prewarm lines added in M7.4 (they're no-ops once the atlas is loaded — but they pollute the constructor). In `spawn()`, remove:
```ts
    void Assets.load(PHASE_TEXTURE_URLS.reaching);
    void Assets.load(PHASE_TEXTURE_URLS.unraveling);
```

Rename the constant for clarity — it now maps to atlas aliases, not URLs — and update its contents:
```ts
const PHASE_TEXTURE_ALIASES: Record<BossPhase, string> = {
  awakening: 'boss-awakening.png',
  reaching: 'boss-reaching.png',
  unraveling: 'boss-unraveling.png',
};
```

Search-replace `PHASE_TEXTURE_URLS` → `PHASE_TEXTURE_ALIASES` across the file (3 call sites in `constructor`, `spawn`, and `update`). The behavior is identical — `Sprite.from('boss-awakening.png')` and `Texture.from('boss-reaching.png')` look up the atlas alias map exactly the same way they previously looked up URL paths.

If the `Assets` import is no longer used after dropping the prewarm lines, remove it from the import statement at the top of the file. (`Texture` is still used.)

- [ ] **Step 4: Delete the temporary `public/atlas/raw/` directory**

Once the atlas is in place and aliases work, the temporary served files are dead weight. Delete:

```bash
rm -rf public/atlas/raw/
```

(On Windows PowerShell: `Remove-Item -Recurse -Force public/atlas/raw/`.)

The `public/atlas/` folder now contains exactly `main.json` and `main.png`.

- [ ] **Step 5: Verify**
- `npx tsc --noEmit` clean.
- `npm test` — 188 passing.
- `npm run lint` silent.
- `npm run build` — verify the build succeeds and the atlas files appear in `dist/atlas/` (Vite copies `public/` to `dist/` root). Check `dist/` size — should be modestly larger than pre-M7 (the atlas PNG plus the small JSON).
- `npm run dev` — open the game. **The boot sequence should now block briefly on the atlas load**, then the game appears identical to post-M7.6 (no visual difference — the same sprites are now coming from the atlas instead of separate files). Open browser DevTools → Network tab → reload — verify a single request for `/atlas/main.json` and a single request for `/atlas/main.png`, no requests for `/atlas/raw/*.png`.
- Play 90 seconds. Spawn enemies, fire, dodge, get hit, absorb essence, pick a mutation. Verify everything still works.

If a `Sprite.from('alias.png')` call fails (PixiJS console-warns "Texture not found"): the alias name in the atlas JSON doesn't match what we passed. Open `public/atlas/main.json`, find the `frames` keys, and adjust the in-code alias to match. Common gotcha: free-tex-packer preserves the input filename case — if you uploaded `Husk.png` with a capital H, the alias is `Husk.png`, not `husk.png`.

- [ ] **Step 6: Commit**

```bash
git add public/atlas/main.json public/atlas/main.png src/main.ts src/entities/Player.ts src/entities/enemies/Husk.ts src/entities/enemies/Mote.ts src/entities/enemies/Splinter.ts src/entities/enemies/Effigy.ts src/entities/enemies/Echo.ts src/entities/Boss.ts src/entities/Projectile.ts src/entities/EnemyProjectile.ts src/entities/Essence.ts src/ui/MutationCard.ts
git rm -r public/atlas/raw/
git commit -m "feat(art): atlas pack via PixiJS Assets API (single load, all 22 sprites)"
```

**Playtest checkpoint:** game looks identical to M7.6, but loads from one PNG+JSON pair instead of N separate files. Network tab confirms the consolidation. The atlas is the canonical art ship.

---

## Task M7.8 — Background texture + FX re-tune + acceptance

Generate the subtle paper-grain background texture and render it at z=0 of the world container. Re-tune the particle burst colors used in `GameScene` to match the final enemy sprite palettes (the M4.9 / M5 burst hex values were chosen against the pre-art colored circles; some may clash now). Run the full acceptance playtest.

**Files:**
- Create: `assets/art/raw/bg-paper-v*.png` (user-generated)
- Create: `assets/art/processed/bg-paper.png`
- Add to atlas: `bg-paper.png` (re-pack atlas if needed — see Step 2 alternate)
- Modify: `src/scenes/GameScene.ts` (add background sprite to world; optionally tune `killColor` constants if particle bursts clash)

- [ ] **Step 1: Generate the background texture (user-driven)**

**Prompt:**
```
a subtle paper grain and ink scratch overlay texture, seamless tiling, very low contrast, hand-drawn ink, transparent background, solid white silhouette, no internal detail, single shape, no color
```

Generate 2–3 candidates. Pick the one with subtlest grain — anything too busy will dominate over enemies and projectiles. Save chosen to `assets/art/processed/bg-paper.png`.

If Nano Banana refuses or struggles with "seamless tiling" (some web models do), accept a non-seamless texture stretched to viewport size — it'll show as one large grain field, which is fine. Seamless tiling is only better if we want true repeatable tiling at high zoom; we don't have zoom yet.

- [ ] **Step 2: Add to atlas — re-pack**

This means re-running free-tex-packer with the original 22 sprites + this new one (23 total for Path B, 31 for Path A).

User instructions:
1. Open free-tex-packer.com.
2. Drag every sprite from `assets/art/processed/` into the upload area. (This includes `bg-paper.png` + every previously-packed sprite. `key-art.png` is reference-only, don't include it.)
3. Same settings as M7.7 Step 1.
4. Export, replace `public/atlas/main.json` and `public/atlas/main.png` with the new versions.

Alternative — if re-packing every time you add a sprite is friction: skip the atlas for the background and serve it as a standalone file. Save to `public/atlas/bg-paper.png` and reference as `Sprite.from('/atlas/bg-paper.png')`. The background is rendered once and never updated; the extra network request is acceptable. **Use this alternative if re-packing is annoying.**

- [ ] **Step 3: Render background in GameScene**

Read `src/scenes/GameScene.ts`. In `enter()`, BEFORE the existing `this.world.addChild(this.bossLayer);` line, add the background sprite as the first child of `world` (so everything renders on top):

```ts
    const bg = Sprite.from('bg-paper.png'); // or '/atlas/bg-paper.png' under the standalone alternative
    bg.anchor.set(0, 0);
    bg.alpha = 0.2; // subtle — should be barely noticeable, not a strong overlay
    bg.width = window.innerWidth;
    bg.height = window.innerHeight;
    this.world.addChild(bg);
```

Add the import (if Sprite isn't already imported in GameScene — check):
```ts
import { Sprite } from 'pixi.js';
```

NOTE: this stretches a single texture across the viewport. With camera follow, the background is parented to `world`, which means as `world.position` shifts (camera-follow offsets to keep player centered), the background shifts with it — appearing to scroll under the player. That's acceptable behavior; the texture is subtle enough that the scroll doesn't draw the eye. If you want the background to stay screen-fixed (true overlay, not world-parented), move the `bg` addChild to `ui` instead — but then it sits ABOVE entities, which we don't want. The world-parented approach is correct for a background.

Store the bg sprite as a field if you want to resize it on window resize:
```ts
  private bgSprite!: Sprite;
```

And in `recenter()`:
```ts
    if (this.bgSprite) {
      this.bgSprite.width = window.innerWidth;
      this.bgSprite.height = window.innerHeight;
    }
```

Update the `enter()` block to assign:
```ts
    this.bgSprite = Sprite.from('bg-paper.png');
    this.bgSprite.anchor.set(0, 0);
    this.bgSprite.alpha = 0.2;
    this.bgSprite.width = window.innerWidth;
    this.bgSprite.height = window.innerHeight;
    this.world.addChild(this.bgSprite);
```

- [ ] **Step 4: Re-tune particle burst colors (if needed)**

The particle burst on enemy death is driven by the `killColor` parameter to `handleProjectileHits`, which is passed when each pool's hit handler is registered in GameScene. The colors were picked in M2-M5 against the placeholder palettes:
- Husk: passed as `0xc04060` from GameScene's enemy registration call
- Mote: `0xff8888`
- Splinter: `0xc060c0`
- Effigy: `0x804040`
- Echo: `0xff6060`
- Boss: `0x40103f` (direct literal in `handleProjectileHitsOnBoss`)

If, in playtest, any death burst looks wrong against the new sprite palette — for example, a Husk now rendered in a deep blood-red sprite, but the death burst pops magenta-pink because of the legacy `0xc04060` — adjust the literal in GameScene.

Find the pool-registration call sites — they're inside `handleProjectileHits` invocations in `update(dt)`. Grep for `handleProjectileHits` in GameScene to find them. Each call has its own `killColor` argument.

Tuning cheatsheet (apply only what's needed):

| Enemy | Old | Suggested re-tune if it clashes |
|---|---|---|
| Husk | `0xc04060` | `0xb02838` (deeper blood-red) |
| Mote | `0xff8888` | `0xff9080` (warmer salmon) |
| Splinter | `0xc060c0` | `0x9040a0` (deeper purple) |
| Effigy | `0x804040` | `0x705040` (earthier brown) |
| Echo | `0xff6060` | `0xe06060` (less saturated salmon) |
| Boss | `0x40103f` | leave — dark indigo still matches |

Only apply if the burst visibly clashes against the sprite. If the burst is barely noticeable, no change.

- [ ] **Step 5: Run the full M7 acceptance playtest**

Start a fresh dev session:
```bash
npm run dev
```

Play a complete run from 0:00 to win-or-death. Check the acceptance matrix:

| Acceptance check | Pass? |
|---|---|
| Cold load: atlas loads, game starts within ~2s | [ ] |
| Background texture visible, subtle, not distracting | [ ] |
| Player renders as the sprite, anchored correctly, moves/dodges/fires fine | [ ] |
| Every enemy renders as its sprite — no remaining circles | [ ] |
| HitFlash fires pure white for every sprite (player + 5 enemies + boss) | [ ] |
| Mutation projectiles tint-compose cleanly against white silhouette | [ ] |
| Essence pickup renders as tinted sprite, fade-out works | [ ] |
| Mutation cards show frame icon (Path B) or unique icons (Path A) | [ ] |
| Boss spawns as Awakening sprite | [ ] |
| Boss → 66% HP swaps to Reaching sprite mid-fight with SFX + slow-mo | [ ] |
| Boss → 33% HP swaps to Unraveling sprite | [ ] |
| Boss death burst still composes correctly | [ ] |
| Splinter death → child Splinters render as the sprite, not circles | [ ] |
| Effigy charge telegraph (red line) still draws | [ ] |
| Echo turret telegraph (red line) still draws | [ ] |
| Particle bursts on enemy death read as appropriate per the new palette | [ ] |
| Play Again resets the scene; sprites re-render correctly on second run | [ ] |

If a row fails, fix it inline:
- Sprite mis-scaled → tune the `* 2` multiplier in the entity's constructor.
- Sprite mis-anchored → check `anchor.set(0.5, 0.5)` is set.
- HitFlash invisible against bright sprite → bump `FLASH_DURATION` in HitFlash.ts from 0.08 to 0.12, or check the ColorMatrixFilter is attached.
- Background too prominent → drop `bg.alpha` from 0.2 to 0.1 or 0.15.
- Background too invisible → bump to 0.3.
- A burst clashes → apply the cheatsheet color above.

- [ ] **Step 6: Final verify**
- `npx tsc --noEmit` clean.
- `npm test` — 188 passing.
- `npm run lint` silent.
- `npm run build` succeeds; `dist/` contains the atlas.

- [ ] **Step 7: Commit**

```bash
git add public/atlas/main.json public/atlas/main.png assets/art/raw/bg-paper-v*.png assets/art/processed/bg-paper.png src/scenes/GameScene.ts assets/art/STYLE.md
git commit -m "feat(art): background texture + final palette tuning — M7 complete"
```

**Playtest checkpoint:** the game looks like the spec. Every placeholder shape is gone. The dream looks like a hand-drawn dream.

---

## M7 Acceptance Playtest

After all 8 tasks ship, the user playtests:

```bash
npm run dev
```

**Test plan (cross-checked against spec §4):**

1. Cold load — atlas downloads (single network request for `main.json` + `main.png`), game starts. No flash of un-textured shapes.
2. Player is the generated sprite. WASD moves it. LMB fires sprite projectiles (white silhouette tinted yellow).
3. Husks spawn — render as hunched dark-red figures, not red circles. HitFlash pulses white on hit, sprite restores cleanly.
4. Wave 2 brings Motes — they swarm as pink wisps, not pink circles. AOE-friendly with Multishot/Detonate; bursts compose correctly.
5. Wave 3 brings Echoes — purple shadow-fractures, telegraph line still red, sprites HitFlash on shot.
6. Wave 4 brings Splinters — fractured shadow creatures; on death they split into 2 smaller versions of the same sprite. Particle burst color reads correctly.
7. Wave 5 brings Effigies — heavy lumbering forms; charge telegraph (red line) still draws when winding up.
8. At 2:00, 4:00, 6:00 — mutation picker opens. Cards have the iconic frame (Path B) or unique illustrations (Path A). Pick one — card click registers, picker closes, mutation applies.
9. Boss spawns at 6:30 as the Awakening sprite (curled, dormant). HP bar appears.
10. Damage boss to 66% — sprite swaps mid-frame to Reaching (open, multi-armed). M6.4 SFX + slow-mo + shake all fire. Boss continues fight with new pattern.
11. Damage to 33% — sprite swaps to Unraveling (fractured, dissolving). Same SFX + slow-mo + shake.
12. Boss dies — boss-death SFX, RUN COMPLETE overlay. Particle burst at boss position composes against indigo palette.
13. Click Play Again — scene resets, sprites all re-render correctly, boss respawns as Awakening on next 6:30.
14. (Stress test) Get to ~150+ enemies on screen at once (mid-Phase-2 boss with summons + Mote swarm). Frame rate stays 60 — atlas single-texture means GPU batches the draw calls efficiently.

**M7 complete** if:
- Every row in the acceptance matrix in M7.8 passes.
- 188 tests passing, tsc + lint clean, `npm run build` succeeds.
- Visual cross-check against spec §4 art direction: "muted ink-purples and off-whites dominate", "single accent color — sodium yellow", "characters and platforms float", "rim-lit from a single fixed direction" — all readable in the running game.
- The user's repeatable pitch from spec §1 ("you are the dreamer, the dream loops every 8 minutes...") is reinforced by what they see, not contradicted.

**Next milestone:** M8 (menus, scenes, responsive layout — main menu with animated background, pause overlay, polished game-over, responsive 16:9 / 16:10 / ultrawide / iPad portrait).

---

## Risks Carried Forward

- **Model drift between sessions.** Nano Banana / Gemini may produce subtly different outputs from the same prompt a week from now. Every raw is committed to `assets/art/raw/` precisely because re-generating may not reproduce the M7 look. If sprites need replacement post-ship, regenerate from the raws first; only re-prompt as last resort.
- **Atlas filename casing.** free-tex-packer preserves input filename case in the alias map. If a sprite uploaded as `Husk.png`, the alias is `Husk.png`, not `husk.png`. Mismatches between filename and code alias will console-warn "Texture not found" and render a blank sprite. Normalize all input filenames to lowercase before packing.
- **Silhouette enforcement is prompt-dependent.** Nano Banana sometimes ignores "no internal detail" and includes shading. Projectile + essence sprites with internal shading muddy the tint composition (purple mutation × shaded grey = grey-purple). If a silhouette comes back shaded, regenerate with the silhouette addendum FIRST in prompt order, or do a 1-shot edit pass.
- **Sprite scale vs collision radius.** Each entity's `width = RADIUS * 2` may not feel right for every sprite. Splinter's jagged body has empty pixels around it; the visual reads smaller than the hitbox. Tune the multiplier per entity in playtest, not by spec.
- **Path B mutation cards may feel under-produced.** If the 8-tinted-frame approach reads as cheap, Path A is the upgrade — and it's deferred to a follow-up, not blocking M8. The cut list pre-approves "fall back to colored-dot HUD" as the next step down.
- **Boss phase texture swap is hard-edge.** Switching textures mid-frame on Sprite.from has no transition — the sprite snaps from Awakening to Reaching. The M6.4 slow-mo + shake + SFX cover the snap. If players report the swap feels jarring, M8 polish item: cross-fade the textures over ~250ms.
- **Background texture is single-stretch, not tiled.** A single PNG stretched to viewport is the simplest implementation. With ultrawide displays (M8 territory), the stretch may distort the grain pattern. If grain distortion shows up in M8 acceptance, switch to a `TilingSprite` — same code, same texture, native tiled rendering.
- **The 22 → 23 atlas re-pack in M7.8.** Adding the background texture requires re-running free-tex-packer with all inputs. If this becomes a recurring friction (any future sprite addition triggers a full re-pack), consider the standalone-served alternative documented in M7.8 Step 2.
- **rembg cleanup adds a Python dependency that's optional.** If a contributor doesn't have rembg installed and a sprite has halos, they'd either install rembg or regenerate. Both are acceptable — no blocker.
- **Mutation cards Path B icon-only differentiation.** Color-blind players see 8 mutations as 8 frame-shaped icons, distinguishable only by description text. The current colored-dot HUD has the same limitation. Accessibility pass would be Path A or labeled icons — V2 conversation.

---

*End of M7 plan.*
