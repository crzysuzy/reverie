# REVERIE — Design Spec

*Working title. Spec date: 2026-05-24. Status: design, not yet in build.*

A surreal top-down twin-stick action roguelike with an "absorption" mutation mechanic. Built for the browser in TypeScript + PixiJS. Designed as a portfolio piece — a single tightly-scoped vertical slice that proves vision, craft, and shipping discipline.

---

## 1. Vision

You are the dreamer. The dream loops every eight minutes. Inside it live aspects of yourself you have buried; they hunt you. When you defeat one, you absorb its essence — and your magic mutates to carry its nature. Survive long enough to reach the center of the sleep and meet what waits there.

**One reviewer should be able to repeat that pitch after playing one run.** That is the bar.

## 2. Design Constraints (Locked)

These were decided during brainstorming. The spec is built on them.

| Decision | Choice | Why |
|---|---|---|
| Goal | Portfolio piece | Polish > scope. Beats an unfinished ambitious game every time. |
| Genre | Twin-stick action roguelike | Skill-expressive, satisfying to make feel good fast, audiences "get it" in seconds. |
| Platform | Web browser | Lowest friction for portfolio reviewers — open a link, play. |
| Visual style | Hand-drawn / illustrative | User preference; surreal theme makes AI-gen drift forgivable. |
| Art source | AI image generation | No artist on the team. SDXL / Nano Banana with strong style anchor. |
| Perspective | **Top-down** (changed from 3/4 isometric in brainstorm) | Top-down hides AI-gen weaknesses; isometric exposes them. Justified producer override. |
| Mechanical hook | Active abilities + **absorption mutation system** | Lifts the game above "another VS clone." See §3.3. |
| Theme | Surreal / dreamlike (cozy-horror undertone) | Surreal aesthetic is uniquely AI-gen-friendly. |
| Scope | Single 8-minute vertical slice | Producer-enforced. No meta-progression. No second environment. |
| Tech | PixiJS + TypeScript + Vite + Howler.js | Pure code stack — best fit for Claude-authored implementation. |

## 3. Game Design

### 3.1 The Run (8 minutes flat)

| Time | Beat |
|---|---|
| 0:00 | Spawn into the dreamscape. Player has starting ability + dodge. Tutorial via gameplay — no popups. |
| 0:00–6:30 | Five waves. Each wave introduces one new enemy type. Player absorbs essences as enemies die. |
| 2:00, 4:00, 6:00 | "Mutation Offering" — game enters slow-motion (0.15× speed) and offers 3 mutation cards; player picks one with a click. Lasts ~4 real seconds. Combat continues at slow speed underneath. |
| 6:30–7:30 | The Stillness — enemies stop spawning, all sound drops away, environment shifts color. Player walks toward the center. |
| 7:30–~9:00 | The Sleeper appears. Three-phase boss fight. |
| End | Win or lose screen: stats, "Try Again" button. |

### 3.2 Controls

| Input | Action |
|---|---|
| WASD / left stick | Move |
| Mouse / right stick | Aim |
| LMB / RT | Primary cast (your main damage tool) |
| RMB / LT | Mutation cast (empty at run start, fills via mutations) |
| Space / A | Dodge — burst dash with i-frames, 2s cooldown |
| Esc / Start | Pause |

Controller support is in scope from day one, not an afterthought. Xbox/PS glyphs auto-detect.

### 3.3 The Absorption System (The Hook)

Every enemy on death drops an **essence** — a small floating mote in that enemy's color. Walking over it absorbs it. Essences are tracked per-type.

At each Mutation Offering (2:00, 4:00, 6:00), the game offers three mutations drawn from the enemy types the player has killed most. Mutations modify the player's casts.

| Enemy killed → Mutation pool example |
|---|
| **Husk** — *Vampire* (lifesteal on hit) · *Hunger* (kills heal a flat amount) · *Persist* (corpses linger and damage enemies) |
| **Mote** — *Split* (projectiles split on impact) · *Swarm* (each cast launches +2 weaker projectiles) · *Disperse* (cast becomes a fan-spread) |
| **Echo** — *Ricochet* (projectiles bounce off walls) · *Reverberate* (each hit echoes once for 50% damage) · *Long Sight* (range +50%) |
| **Splinter** — *Decoy* (dodge spawns 2 mirror-images that attract enemies) · *Fracture* (enemies hit are debuffed for +30% damage taken) · *Cascade* (kills trigger small AOE) |
| **Effigy** — *Charged* (holding cast for 0.5s adds +200% damage to next shot) · *Heavy* (casts stagger enemies) · *Crater* (slower projectile, AOE on impact) |

Three picks per run, three options per pick. **27 first-order build paths** — and the *combinations* are where emergent depth lives. Players will share builds. That is the goal.

### 3.4 Enemies

| Enemy | Role | Behavior | Lesson it teaches |
|---|---|---|---|
| **Husk** | filler | slow chase, melee on contact | movement + kiting |
| **Mote** | swarm | fast, low HP, comes in clumps of 6+ | crowd control, AOE value |
| **Echo** | turret | stationary, telegraphs ranged shots with 1s wind-up | spatial awareness, breaking line-of-sight |
| **Splinter** | trick | mid HP, splits into 2 weaker copies on death | killing greedy = punishment; positioning kills matter |
| **Effigy** | bruiser | slow, high HP, charges in a straight line when player is at range | dodge timing |
| **The Sleeper** *(boss)* | climax | three phases — see 3.5 | everything the player has learned |

Wave scaling: enemy types unlock on a fixed schedule — Husk at 0:00, Mote at 1:00, Echo at 2:30, Splinter at 4:00, Effigy at 5:30. After 5:30 the full mix is in play; spawn density doubles every 30s until the Stillness at 6:30.

### 3.5 The Sleeper (Boss)

A massive silhouette at the center of the dream. Roughly humanoid but wrong — too many limbs, slowly rotating, hollow eyes.

| Phase | Trigger | Pattern |
|---|---|---|
| 1 | start | Telegraphed AOEs the player must dodge while damaging the body. Slow, readable. |
| 2 | 66% HP | Begins summoning waves of Husks and Motes between attacks. Pressure ramps. |
| 3 | 33% HP | Stops summoning. Faster attack cadence, less-telegraphed patterns. The dream becomes lucid — chromatic aberration intensifies, audio distorts. Desperation phase. |

Fight runs roughly 90 seconds at intended skill. Loss state is fast and unambiguous — no "long death."

### 3.6 Failure & Replay

Death = "You did not wake up." Stats screen. **Try Again** button restarts immediately — no menus, no loading screens, no waiting. The game starts again in under a second. Restart friction kills roguelikes.

## 4. Art Direction

**Reference triangulation:** Sable (hard line work) · Hollow Knight (atmosphere) · Hades (UI hierarchy) · Cult of the Lamb (character charm). We are not copying any one of these; we are finding the point between them.

**The look in words:** muted ink-purples and off-whites dominate. A single accent color — **sodium yellow** — belongs to the player's magic. Backgrounds are negative-space gradient voids. Characters and platforms float. Everything is **rim-lit from a single fixed direction**, baked into sprites at generation time — this gives instant "premium" presentation without real-time lighting cost.

**Why this works for AI-gen:**
- Surreal subject matter excuses generation drift — inconsistencies read as intentional
- Negative-space backgrounds mean we generate ~0 environment art (shapes drawn in code)
- Single rim-light direction locks into every prompt → automatic style consistency
- Top-down means one angle per character — never multi-view consistency problems

**Art pipeline:**
1. Generate a **key art piece** first — single canonical image that defines the look. Every subsequent prompt references it.
2. Lock a prompt template: `[subject], top-down view, surreal dreamlike, ink-purple and off-white palette, sodium yellow accents, single-source rim lighting from upper-left, on neutral void background, [style anchor reference]`
3. Generate sprites at 512px, isolate via background removal (rembg or built-in tools)
4. Pack into atlases with TexturePacker or PixiJS Assets
5. All motion is code-driven tween (no animation frames): idle bob (0.5s sine), attack squash (80ms), hurt flash (80ms white shader), death scale-to-zero (300ms)

**Asset count for V1:** ~25 sprites total.
- 1 player
- 5 enemies (+ death essences in matching colors)
- 1 boss × 3 phase variants
- 4 environmental props (floating debris, dream-architecture fragments)
- ~10 ability VFX (projectile cores, hit bursts, AOE rings, mutation marks)

That is genuinely achievable in 2–3 focused gen sessions.

## 5. Tech Architecture

### 5.1 Stack

| Layer | Choice |
|---|---|
| Renderer | PixiJS 8 (WebGL2) |
| Language | TypeScript (strict) |
| Build | Vite |
| Audio | Howler.js |
| Input | Custom unified mouse/keyboard/gamepad layer |
| Asset packing | TexturePacker (or PixiJS native Assets API) |

### 5.2 Architecture Pattern

Plain TypeScript classes with composition — no ECS framework. At our scope (~30 simultaneous entities, 6 ability types), an ECS adds overhead without payoff. Each entity owns its own components by composition.

### 5.3 Game Loop

Fixed-timestep simulation at 60Hz (deterministic, reproducible). Variable-rate rendering via `requestAnimationFrame` with interpolation for smooth visuals at any refresh rate.

### 5.4 Scene System

Four scenes: `MenuScene` → `GameScene` → `PauseScene` (overlay) → `GameOverScene`. Clean teardowns between scenes; no stacked state leaks.

### 5.5 State

In-memory only. No save files, no localStorage, no server. Single run = single session. Restart re-initializes the game state from scratch in under a second.

### 5.6 Folder Layout

```
src/
  scenes/        # MenuScene, GameScene, PauseScene, GameOverScene
  entities/      # Player, enemy classes, projectile, essence
  abilities/     # one file per ability + mutation modifier system
  mutations/     # mutation definitions and resolution logic
  systems/       # movement, combat, collision, spawning, absorption
  ai/            # one file per enemy AI
  fx/            # particles, screen shake, hit flash, time slow, chromatic aberration
  audio/         # Howler wrappers, mixer, ducking
  input/         # unified input layer (mouse, keyboard, gamepad)
  ui/            # HUD, menu screens, glyph-detect helpers
  content/       # JSON-shaped definitions: enemies, abilities, mutations, waves
  main.ts
public/
  atlas/         # packed sprite sheets
  audio/         # music + SFX
```

### 5.7 Performance Targets

- **60 FPS** with up to 200 entities on screen (player + projectiles + enemies + particles)
- **Sub-3-second** cold load including atlas
- **Under 5 MB** total bundle (excluding audio assets)
- Zero garbage-collection hitches mid-combat (pre-allocate projectile/particle pools)

## 6. Polish Targets

These ten items define what "portfolio polish" means for this project. The target is to ship all ten. The cut list in §9 governs what gives if we can't.

1. **Screen shake** calibrated per-event (light: primary hit; heavy: absorption; massive: boss phase change)
2. **Hit-flash** on every damageable entity — 80ms white shader tint
3. **Damage numbers** with upward arc, fade-out, color by source
4. **Time-slow** at boss phase transitions and on player death (250ms at 0.3× speed)
5. **Chromatic aberration + vignette** intensify as player HP drops
6. **Controller support** with auto-detected Xbox / PS glyphs
7. **Positional audio** — SFX pan with on-screen position; music ducks during impacts
8. **Main menu** with animated background (absorbed essences float behind the title text)
9. **Responsive layout** — 16:9, 16:10, ultrawide, iPad portrait. Resize cleanly without restart.
10. **No jank** — 60fps maintained with 200+ entities; restart in under 1 second

## 7. Deployment

| Step | Action |
|---|---|
| Build | `vite build` → static bundle |
| Primary host | **Cloudflare Pages** — free, fast, supports custom domain |
| Secondary | **itch.io** with embedded web build (industry portfolio visibility) |
| Discovery | README with GIFs, design notes, 30-second trailer (OBS capture) |

The itch.io page itself becomes part of the portfolio artifact.

## 8. Risk Register (Honest)

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| AI-gen sprite consistency breaks down at scale | Medium | High | Lock prompt template + key-art anchor before producing any sprites. If 3+ sprites in a row drift, stop and rebuild the anchor. Surreal theme softens this risk. |
| Active-cast combat feels worse than auto-attack | Medium | High | Prototype core feel (player + 1 enemy + 1 ability) in week 1. If it doesn't feel right by week 2, fall back to auto-attack hybrid (primary auto, mutation manual). |
| Absorption mutations are unbalanced (some always-pick, some always-skip) | High | Medium | Accept this for V1. Balance is iterative. Ship something fun-imbalanced over polished-bland. |
| Boss fight is unfun to develop and weak in execution | Medium | High | Lock the three-phase structure but accept that boss fights are 20% of dev time. If it's not landing, cut to a single-phase boss for V1. |
| Browser performance dies above 150 entities | Low | High | Pool projectiles and particles from day one. Use PixiJS ParticleContainer for FX layer. |
| Scope creep — "let's add meta-progression" | High | Critical | This spec defines V1. Any meta-progression discussion = V2 conversation, not V1 change. |
| AI image gen quality regression (model changes, API issues) | Medium | Medium | Generate all sprites in one focused window. Save raw outputs to repo so we can re-pack atlases without re-generating. |

## 9. Cut List (In Order — First Cut First)

If we run long or hit a wall, these come out in this order. **Pre-commit to the order so we don't bargain later.**

1. **Animated main-menu background** → static key art
2. **Time-slow on death** → keep at boss transitions only
3. **Chromatic aberration intensity scaling** → fixed value or off
4. **Two of three mutation options per offering** → 1 of 1 (still feels like a choice via pacing)
5. **One enemy type** (Splinter is the most complex AI; cut it first)
6. **Boss phase 2 summons** → straight three-phase but no minions in phase 2
7. **iPad portrait responsive layout** → desktop only
8. **Controller glyph auto-detect** → keyboard prompts only

We do not cut: the absorption hook, the 8-minute run length, the polish bar (#1–7 from §6), or the boss fight existing in some form.

## 10. Out of Scope (Explicit V2/Never)

- Meta-progression between runs
- Multiple characters / starting kits
- Second environment / second biome
- Multiple difficulty levels
- Online leaderboards
- Localization
- Mobile / touch controls
- Multiplayer
- Save / load mid-run
- Steam release

## 11. Definition of Done

V1 ships when:

- A player can complete a full run (win or lose) without crash or visual glitch on Chrome and Safari
- All ten polish items in §6 are present and tuned
- The bundle loads in under 3 seconds on a residential connection
- The game runs at 60fps with at least 150 on-screen entities
- It is deployed to Cloudflare Pages with a custom URL
- It is published on itch.io with a README, three GIFs, and a 30-second trailer

When all six conditions are met, V1 is done. **Done means done.** V2 conversations start the day after V1 ships, not before.

---

*End of spec.*
