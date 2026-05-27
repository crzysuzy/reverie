import { Container, Graphics } from 'pixi.js';

const FADE_DURATION = 0.2; // seconds per direction

/**
 * Schedule the next tween step. Uses `requestAnimationFrame` when available
 * (browser runtime); falls back to `setTimeout(~16ms)` in non-browser
 * environments like the Vitest node runner where rAF is undefined.
 */
function scheduleStep(fn: () => void): void {
  if (typeof requestAnimationFrame === 'function') {
    requestAnimationFrame(fn);
  } else {
    setTimeout(fn, 16);
  }
}

/**
 * Full-screen black overlay used by SceneManager for fade transitions.
 * `fadeOut()` and `fadeIn()` return Promises that resolve when the tween
 * completes. The tween uses `performance.now()` (wall-clock), so it is
 * unaffected by TimeScale — fades do not slow during slow-mo pulses.
 */
export class FadeOverlay {
  readonly container = new Container();
  private rect: Graphics;
  private width: number;
  private height: number;

  constructor() {
    this.width = typeof window !== 'undefined' ? window.innerWidth : 0;
    this.height = typeof window !== 'undefined' ? window.innerHeight : 0;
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
      const step = (): void => {
        const now = performance.now();
        const t = Math.min(1, (now - startT) / 1000 / FADE_DURATION);
        this.rect.alpha = from + (to - from) * t;
        if (t >= 1) resolve();
        else scheduleStep(step);
      };
      scheduleStep(step);
    });
  }
}
