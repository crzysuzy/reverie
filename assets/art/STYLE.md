# REVERIE Visual Style Anchor

This document locks the visual language for all 22 game sprites. Every generation in M7.2–M7.8 must reference the key art at `raw/key-art.png` and obey the rules below. If a generation drifts outside these rules, regenerate or accept it as a deliberate exception (document why).

---

## The anchor image

**File:** `raw/key-art.png`

Hooded figure, three-quarter view, mid-cast pose, arm raised toward a small glowing orb. Stands on a fragmented stone island in a drifting dreamscape. Deep purple ambient color; bone-white robe; pale yellow ambient light from the orb.

This is NOT used in-game. It is the reference point every other sprite is generated against.

---

## Palette (locked)

| Role | Hex (target) | Notes |
|---|---|---|
| Primary dark | `#3a1f4a` ± | Deep violet/plum. Backgrounds, robes in shadow, environmental haze. |
| Bone / parchment | `#f0e8d8` ± | Highlights, robe edges, exposed surfaces. NOT pure white. |
| Pale yellow accent | `#f4d878` ± | Magic light, orbs, eyes-of-power, soft glows. Used sparingly. |
| Ink line | `#1a0e26` ± | Almost-black violet — never pure black. Linework + shadows. |

Anything outside this palette is a drift. Saturated colors (red, blue, green) are explicit drift unless the prompt names a specific exception (e.g., mutation card icons may use their assigned tint).

---

## Style (locked)

- **Medium:** hand-drawn ink + soft watercolor wash. Visible brush + paper grain texture.
- **Line:** confident ink lines with slight variation in weight. Not crisp vector. Not pencil-sketch raw.
- **Mood:** melancholic but alive. Beauty in dissolution. Quiet, not aggressive.
- **Composition:** centered subject. Subject in three-quarter view by default. No extreme angles.
- **Surreal vocabulary:** floating stones, drifting ash, broken classical ruins, soft auras, motes of light. NOT bright fantasy, NOT sci-fi, NOT cartoon.

---

## Subject rules

- **Figures (player, enemies, boss):** hooded or faceless. Archetypal, not specific characters. No defined facial features.
- **No text** in any sprite. No glyphs, no runes, no script (use the existing PixiJS Text layer for UI text).
- **Transparent background** required for all in-game sprites (toggle in Nano Banana, or rembg cleanup if needed).
- **White / grayscale silhouettes** required for: projectiles, essence orb, mutation card icons. These get tinted by code (`Sprite.tint`); colored sprites would composite incorrectly.

---

## The locked prompt template

Use this template for every generation. The only thing that changes is the `[subject]` slot. Do not edit the rest of the prompt unless the subject genuinely doesn't apply (e.g., a projectile silhouette overrides "three-quarter view").

```
[subject], hand-drawn ink and soft watercolor, surreal dreamlike style,
limited palette of deep purple, bone white, and pale yellow accents,
subtle paper grain, melancholic but alive, Hollow Knight × Hyper Light Drifter,
no text, transparent background, centered subject, three-quarter view
```

For silhouette sprites (projectiles, essence, mutation icons), append:
```
solid white silhouette, no internal detail, single shape, no color
```

---

## Sprite roster (22 + 1 anchor = 23 total generations)

| # | File (in `raw/`) | Subject prompt | Sprite type |
|---|---|---|---|
| 0 | `key-art.png` | (the anchor — already done) | reference |
| 1 | `player.png` | "a small humanoid figure with a hood, no face, mid-cast pose, glowing hand, full body" | character |
| 2 | `husk.png` | "a crumbling humanoid silhouette, hollow chest, hood drooping, slow shamble" | enemy |
| 3 | `mote.png` | "a small orbiting wisp of ash and pale light, no body, just shape and motion" | enemy |
| 4 | `splinter.png` | "a jagged crystalline humanoid mid-shatter, sharp angular limbs, ready to split" | enemy |
| 5 | `effigy.png` | "a heavy statue-like figure carved from stone, dormant power, slow turn pose" | enemy |
| 6 | `echo.png` | "a still hovering observer, mask-like face, no limbs visible, glowing eye core" | enemy |
| 7 | `boss-awakening.png` | "the wound — a closed, curled figure of fractured stone and bandage, head bowed, dormant power, larger than the player" | boss phase 1 |
| 8 | `boss-reaching.png` | "the wound — open and outstretched, multiple grasping arms emerging, hooded face revealed, malevolent" | boss phase 2 |
| 9 | `boss-unraveling.png` | "the wound — fractured and dissolving, body splitting into light and ash, on the edge of unmaking" | boss phase 3 |
| 10 | `projectile-player.png` | "small elongated teardrop of light, simple shape" + silhouette rule | projectile (TINT) |
| 11 | `projectile-enemy.png` | "small angular shard of darkness, simple shape" + silhouette rule | projectile (TINT) |
| 12 | `essence.png` | "small luminous drop of liquid light, magical residue" + silhouette rule | pickup (TINT) |
| 13–20 | `mutation-frame.png` (Path B) or 8 unique icons (Path A) | see M7.6 in plan | UI |
| 21 | `bg-paper.png` | "soft paper texture overlay, subtle stains and grain, low contrast" | environmental |

---

## Generation discipline

- **Save every generation to `raw/`** — the chosen one AND the rejects. Name rejects with a `-reject-N` suffix. Never delete a raw generation; we may need to revisit if a downstream sprite forces a re-anchor.
- **Post-process to `processed/`** only when a sprite needs trimming, alpha cleanup, or resizing.
- **Atlas-bound sprites** live in `processed/` until M7.7 packs them into `public/atlas/main.{json,png}`.

---

## Decisions log

- **2026-05-26:** Key art locked. Hooded faceless figure, deep purple + bone + pale yellow palette, ink + watercolor. Strong first pick — no reroll needed.
