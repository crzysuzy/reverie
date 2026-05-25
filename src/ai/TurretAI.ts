import { Vec2 } from '../util/Vec2';

const FIRE_INTERVAL = 3.0;
const TELEGRAPH_TIME = 1.0;

export type TurretState = 'idle' | 'telegraph';

/**
 * Timer-driven turret. Cycles: idle for FIRE_INTERVAL, then telegraph for
 * TELEGRAPH_TIME (visualizing the locked target direction), then fires once
 * and returns to idle. The host calls fire(target) when the consumer signals.
 */
export class TurretAI {
  state: TurretState = 'idle';
  timer = 0;
  /** Direction locked at telegraph start. */
  lockedDirection = new Vec2(1, 0);

  /**
   * Advance the timer. Returns true exactly once per cycle, on the frame the
   * turret fires (the frame the telegraph completes).
   */
  update(dt: number, self: Vec2, target: Vec2): boolean {
    this.timer += dt;
    if (this.state === 'idle') {
      if (this.timer >= FIRE_INTERVAL) {
        const delta = target.sub(self);
        if (delta.len() > 0) {
          this.lockedDirection = delta.normalize();
          this.state = 'telegraph';
          this.timer = 0;
        } else {
          // Player on top of us — skip this cycle.
          this.timer = 0;
        }
      }
      return false;
    }

    // TELEGRAPH
    if (this.timer >= TELEGRAPH_TIME) {
      this.state = 'idle';
      this.timer = 0;
      return true; // fire this frame
    }
    return false;
  }

  reset(): void {
    this.state = 'idle';
    this.timer = 0;
    this.lockedDirection = new Vec2(1, 0);
  }
}
