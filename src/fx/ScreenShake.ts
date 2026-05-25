import { Vec2 } from '../util/Vec2';

const DECAY_PER_SEC = 6; // higher = snappier decay

export class ScreenShake {
  private value = 0; // current intensity in pixels of max offset

  pulse(intensity: number): void {
    this.value = Math.min(60, this.value + intensity);
  }

  intensity(): number {
    return this.value;
  }

  update(dt: number): void {
    this.value = Math.max(0, this.value - DECAY_PER_SEC * this.value * dt);
    if (this.value < 0.01) this.value = 0;
  }

  currentOffset(): Vec2 {
    if (this.value === 0) return new Vec2(0, 0);
    return new Vec2((Math.random() * 2 - 1) * this.value, (Math.random() * 2 - 1) * this.value);
  }
}
