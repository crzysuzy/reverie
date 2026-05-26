import { Container, Graphics } from 'pixi.js';

/**
 * Graphics-based radial dim overlay. Cheaper than a shader filter and offers
 * pixel-perfect control. Alpha tracks an external intensity (0..1).
 * Strategy: stacked concentric circles approximate a radial gradient.
 */
const RING_COUNT = 12;
const EDGE_ALPHA_MAX = 0.85;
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

  resize(width: number, height: number): void {
    this.width = width;
    this.height = height;
    this.redraw();
  }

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

    for (let i = 0; i < RING_COUNT; i++) {
      const tOuter = (RING_COUNT - i) / RING_COUNT;
      const r = maxR * tOuter;
      const bandT = i / (RING_COUNT - 1);
      const alpha = EDGE_ALPHA_MAX * this.intensity * (1 - bandT) * (1 - bandT);
      if (alpha <= 0) continue;
      this.gfx.circle(cx, cy, r).fill({ color: COLOR, alpha });
    }
  }
}
