import { Health } from '../components/Health';

export interface Damageable {
  health: Health;
}

export interface HitCallbacks {
  /** Called when damage is applied (whether or not it kills). */
  onHit?: () => void;
  /** Called immediately after onHit when the hit reduces HP to zero. */
  onKill?: () => void;
}

/**
 * Centralized damage application. Callers pass per-call callbacks for any FX they
 * want triggered on hit or on kill. The system itself is stateless.
 */
export class CombatSystem {
  hit(target: Damageable, damage: number, callbacks: HitCallbacks = {}): void {
    if (target.health.isDead()) return;
    target.health.damage(damage);
    callbacks.onHit?.();
    if (target.health.isDead()) callbacks.onKill?.();
  }
}
