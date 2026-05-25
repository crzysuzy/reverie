import { Vec2 } from '../util/Vec2';

/** Steers an entity toward a target point at a fixed speed. No acceleration, no avoidance. */
export class ChaseAI {
  constructor(public speed: number) {}

  velocityToward(self: Vec2, target: Vec2): Vec2 {
    const delta = target.sub(self);
    if (delta.len() === 0) return new Vec2(0, 0);
    return delta.normalize().scale(this.speed);
  }
}
