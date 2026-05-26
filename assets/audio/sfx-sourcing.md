# REVERIE — SFX Sourcing List

A hand-curated list of 20 free sound effects from Freesound.org for the REVERIE game.

## How to use

1. Click each URL — it opens the sound's Freesound page.
2. Click the **Download** button on Freesound (you'll need a free account if you don't already have one).
3. Rename the downloaded file to the **Target filename** in column 1.
4. Drop the renamed file in `assets/audio/sfx/` (create the `sfx/` subfolder if it doesn't exist).

Some sources are longer than the spec (e.g. a 30s rumble, a 20s victory swell). The Notes column flags those — you'll want a free audio editor like [Audacity](https://www.audacityteam.org/) to trim to the target duration. It's a 30-second job per file.

## License legend

- **CC0** = public domain, no attribution required. Use freely, even commercially.
- **CC-BY 3.0/4.0** = free to use commercially, but you must credit the author somewhere (e.g. a `CREDITS.md` in the repo or a credits screen in-game).

There are 2 CC-BY picks in this list — both are flagged. Everything else is CC0.

## The list

| # | Target filename | Freesound URL | License | Notes |
|---|---|---|---|---|
| 1 | `cast.wav` | https://freesound.org/people/spookymodem/sounds/249817/ | CC0 | 2.9s "Magic Missiles" — has 2-3 launch pops; trim to a single ~150ms pop for primary cast |
| 2 | `hit-light.wav` | https://freesound.org/people/Kastenfrosch/sounds/521957/ | CC0 | 0.62s wet impact / splatter — perfect length, organic thump |
| 3 | `hit-heavy.wav` | https://freesound.org/people/Sadiquecat/sounds/718748/ | CC0 | 2.5s metal shovel impact with leading whoosh — trim leading whoosh, keep the meaty impact tail |
| 4 | `enemy-death-small.wav` | https://freesound.org/people/unfa/sounds/245645/ | CC0 | 0.17s mouth-recorded clean pop — soft, organic, ideal for dissolving small enemies |
| 5 | `enemy-death-boss.wav` | https://freesound.org/people/qubodup/sounds/184936/ | CC0 | 6.6s cinematic rumble (paulstretched sawtooth) — trim to ~1.5s with a fade tail |
| 6 | `player-hurt.wav` | https://freesound.org/people/Raclure/sounds/458867/ | CC0 | 0.31s purpose-built game damage sound, synthetic — non-verbal, fits spec exactly |
| 7 | `dodge.wav` | https://freesound.org/people/qubodup/sounds/60013/ | CC0 | 0.43s bamboo-stick whoosh — natural, organic swoosh; right length already |
| 8 | `footstep-1.wav` | https://freesound.org/people/Yoyodaman234/sounds/166509/ | CC0 | 0.53s "concrete footstep 1" — variation A |
| 9 | `footstep-2.wav` | https://freesound.org/people/Yoyodaman234/sounds/166508/ | CC0 | 0.49s "concrete footstep 2" — variation B, same author/mic for cohesion |
| 10 | `footstep-3.wav` | https://freesound.org/people/Yoyodaman234/sounds/166507/ | CC0 | 0.48s "concrete footstep 3" — variation C, same author/mic for cohesion |
| 11 | `essence-absorb.wav` | https://freesound.org/people/gsb1039/sounds/430892/ | CC0 | 5.5s magical "Grain+Smooth" transition — trim to ~300ms ascending segment |
| 12 | `threshold-chime.wav` | https://freesound.org/people/Cpfcfan10/sounds/667032/ | **CC-BY 4.0** | 4.7s rising chime — trim to ~400ms peak; CREDIT: Cpfcfan10 / freesound.org/people/Cpfcfan10 |
| 13 | `mutation-offering-open.wav` | https://freesound.org/people/newagesoup/sounds/462089/ | CC0 | 5.2s ethereal woosh with HUD/UI tags — trim middle to ~500ms warm whoosh+tail |
| 14 | `mutation-pick.wav` | https://freesound.org/people/el_boss/sounds/677860/ | CC0 | 0.31s brisk UI button snap from "Hexa Puzzle Saga" — solid confirm thunk |
| 15 | `boss-spawn-rumble.wav` | https://freesound.org/people/swiftoid/sounds/184313/ | CC0 | 30s long deep trembling rumble — trim to 2-3s with a fade-in and fade-out |
| 16 | `boss-phase-change.wav` | https://freesound.org/people/Geoff-Bremner-Audio/sounds/752721/ | **CC-BY 4.0** | 1.0s sub-bass drop @ 73Hz — layer with #3 (hit-heavy) or use alone; CREDIT: Paul William / Geoff-Bremner-Audio |
| 17 | `win-stinger.wav` | https://freesound.org/people/Licorne_En_Fer/sounds/647709/ | CC0 | 21s bell chord swell tagged victory/achievement — trim to first ~1.5s for an understated ascending chord |
| 18 | `lose-descent.wav` | https://freesound.org/people/Jofae/sounds/364929/ | CC0 | 0.94s synthetic descending "shaky tune that dies down" — almost spec-perfect; consider stretching to ~2s |
| 19 | `ui-hover.wav` | https://freesound.org/people/steaq/sounds/757328/ | CC0 | 0.25s quiet papery "ffss" hover — exactly the air-tap the spec asks for |
| 20 | `ui-click.wav` | https://freesound.org/people/Jummit/sounds/528561/ | CC0 | 0.24s soft sci-fi UI click — pairs well with #19 (same family, both restrained) |

## Cohesion notes

- **Yoyodaman234** supplies all three footsteps (#8-10) recorded with the same Zoom H1 — they should feel like the same character's stride.
- **qubodup** supplies the dodge whoosh (#7) and boss-death rumble (#5) — both paulstretched/processed synthetic textures from the same author.
- **steaq + Jummit** for UI (#19, #20) — both indie game devs working in the "soft sci-fi" register; consistent UI feel.

## Attribution required (only 2 sounds)

For #12 and #16 (both CC-BY 4.0), add a credits section somewhere visible — e.g. a `CREDITS.md` file in the repo, or an end-of-game credits screen. Suggested text:

> Sound effects:
> - "Rising Chime" by Cpfcfan10 (freesound.org/people/Cpfcfan10) — CC-BY 4.0
> - "Short Sub Bass Drop D 73hz" by Paul William, posted by Geoff-Bremner-Audio (freesound.org/people/Geoff-Bremner-Audio) — CC-BY 4.0

The other 18 sounds (CC0) need no credit, but it's a kindness to credit them anyway if you build a credits screen.

## Music

The background music track is **out of scope for this file** — that's being generated separately via Suno (per project plan). This file covers SFX only.
