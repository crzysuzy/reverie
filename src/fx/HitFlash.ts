import { Container, Sprite, Graphics } from 'pixi.js';

const FLASH_DURATION = 0.08; // seconds

// Anything that has the runtime `tint` field. Graphics, Sprite, and Container
// all qualify in PixiJS v8 — the type union mirrors Enemy.view so compound
// enemy views (e.g. Splinter's Container in M3.3) work too.
type Tintable = Container | Sprite | Graphics;

interface Tracked {
  target: Tintable;
  originalTint: number;
  remaining: number;
}

class HitFlashManager {
  private tracked: Tracked[] = [];

  flash(target: Tintable): void {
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
