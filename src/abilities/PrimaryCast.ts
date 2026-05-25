import { Vec2 } from '../util/Vec2';
import { ShotPlan, baseShotPlan } from './ShotPlan';

export interface CastResult {
  /** Where shots originate. */
  from: Vec2;
  /** Aim direction (normalized). The plan's `count` decides how many to fire. */
  aim: Vec2;
  /** The plan to use for this cast (already mutated). */
  plan: ShotPlan;
}

/**
 * Primary cast trigger. Maintains a cooldown that re-evaluates against the
 * current plan's `cooldown` field (so mutations like Rapid take effect).
 */
export class PrimaryCast {
  private timeSinceLast = Number.POSITIVE_INFINITY; // ready at construction

  canCast(currentCooldown: number): boolean {
    return this.timeSinceLast >= currentCooldown;
  }

  update(dt: number): void {
    this.timeSinceLast += dt;
  }

  /**
   * Try to cast given the current plan. Returns a CastResult if ready and the
   * aim is valid; null otherwise.
   */
  tryCast(from: Vec2, towardTarget: Vec2, plan: ShotPlan): CastResult | null {
    if (!this.canCast(plan.cooldown)) return null;
    const delta = towardTarget.sub(from);
    if (delta.len() === 0) return null;
    this.timeSinceLast = 0;
    return {
      from,
      aim: delta.normalize(),
      plan,
    };
  }

  /** Returns 0..1 for the HUD wedge, based on a reference cooldown. */
  cooldownFraction(referenceCooldown: number = baseShotPlan().cooldown): number {
    return Math.min(1, this.timeSinceLast / referenceCooldown);
  }
}
