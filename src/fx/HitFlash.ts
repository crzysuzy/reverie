import { Container, Sprite, Graphics } from 'pixi.js';
import { ColorMatrixFilter } from 'pixi.js';

const FLASH_DURATION = 0.08; // 80ms

type Tintable = Container | Sprite | Graphics;

interface Tracked {
  target: Tintable;
  filter: ColorMatrixFilter;
  prevFilters: ReturnType<typeof snapshotFilters>;
  remaining: number;
}

function snapshotFilters(target: Tintable): unknown[] {
  // PixiJS 8: filters can be null, a single Filter, or an array.
  if (target.filters == null) return [];
  if (Array.isArray(target.filters)) return [...target.filters];
  return [target.filters];
}

/**
 * Pure-white flash overlay via ColorMatrixFilter for 80ms then removed.
 * Preserves the previous API (flash + update) so call sites don't change.
 * Unlike the old tint-swap, this overrides whatever tint or color the
 * underlying sprite/graphics had — a true white pulse.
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
    // Force every pixel to white, preserve alpha: rows are [r g b a o].
    filter.matrix = [
      0, 0, 0, 0, 1,
      0, 0, 0, 0, 1,
      0, 0, 0, 0, 1,
      0, 0, 0, 1, 0,
    ];
    const prevFilters = snapshotFilters(target);
    target.filters = [...prevFilters, filter] as never;
    this.tracked.push({ target, filter, prevFilters, remaining: FLASH_DURATION });
  }

  update(dt: number): void {
    for (let i = this.tracked.length - 1; i >= 0; i--) {
      const t = this.tracked[i]!;
      t.remaining -= dt;
      if (t.remaining <= 0) {
        // Restore the exact filter state from before the flash.
        if (t.prevFilters.length === 0) {
          t.target.filters = null as never;
        } else {
          t.target.filters = t.prevFilters as never;
        }
        this.tracked.splice(i, 1);
      }
    }
  }
}

export const HitFlash = new HitFlashManager();
