import { Vec2 } from '../util/Vec2';

const DODGE_COOLDOWN = 2.0;       // seconds
const DODGE_IFRAME = 0.3;         // seconds of invuln
const DODGE_BURST = 0.18;         // seconds the dash impulse is applied
const DODGE_INITIAL_SPEED = 900;  // px/s at t=0
const DODGE_END_SPEED = 0;        // px/s at burst end

export class Dodge {
  private timeSinceTrigger = Infinity;
  private direction = new Vec2(0, 0);

  canTrigger(): boolean {
    return this.timeSinceTrigger >= DODGE_COOLDOWN;
  }

  trigger(dir: Vec2): boolean {
    if (!this.canTrigger()) return false;
    if (dir.x === 0 && dir.y === 0) return false;
    this.direction = dir.normalize();
    this.timeSinceTrigger = 0;
    return true;
  }

  update(dt: number): void {
    this.timeSinceTrigger += dt;
  }

  isInvulnerable(): boolean {
    return this.timeSinceTrigger < DODGE_IFRAME;
  }

  isDashing(): boolean {
    return this.timeSinceTrigger < DODGE_BURST;
  }

  /** Velocity contribution from the dash, in px/s. Returns zero if not dashing. */
  currentVelocity(): Vec2 {
    if (!this.isDashing()) return new Vec2(0, 0);
    const t = this.timeSinceTrigger / DODGE_BURST; // 0..1
    const speed = DODGE_INITIAL_SPEED + (DODGE_END_SPEED - DODGE_INITIAL_SPEED) * t;
    return this.direction.scale(speed);
  }
}
