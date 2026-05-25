import { Vec2 } from '../util/Vec2';

const PRIMARY_COOLDOWN = 0.25; // seconds — 4 shots/sec
const PRIMARY_SPEED = 600;     // px/s
const PRIMARY_DAMAGE = 10;

export interface ShotData {
  from: Vec2;
  direction: Vec2;
  speed: number;
  damage: number;
}

export class PrimaryCast {
  private timeSinceLast = PRIMARY_COOLDOWN; // ready at construction

  canCast(): boolean {
    return this.timeSinceLast >= PRIMARY_COOLDOWN;
  }

  update(dt: number): void {
    this.timeSinceLast += dt;
  }

  /** Returns shot data if ready and direction is valid; null otherwise. */
  tryCast(from: Vec2, towardTarget: Vec2): ShotData | null {
    if (!this.canCast()) return null;
    const delta = towardTarget.sub(from);
    if (delta.len() === 0) return null;
    this.timeSinceLast = 0;
    return {
      from,
      direction: delta.normalize(),
      speed: PRIMARY_SPEED,
      damage: PRIMARY_DAMAGE,
    };
  }

  /** Returns 0..1 — 1 means fully recovered and ready. Useful for HUD. */
  cooldownFraction(): number {
    return Math.min(1, this.timeSinceLast / PRIMARY_COOLDOWN);
  }
}
