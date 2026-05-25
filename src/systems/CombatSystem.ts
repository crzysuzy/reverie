import { Health } from '../components/Health';

export interface Damageable {
  health: Health;
}

export interface HitEvent {
  target: Damageable;
  damage: number;
  killed: boolean;
}

/**
 * Centralized damage application. Callers invoke `hit(target, amount)`; events are
 * queued and drained by the scene each frame to trigger FX (hit-flash, particles,
 * damage numbers) in one place.
 */
export class CombatSystem {
  private events: HitEvent[] = [];

  hit(target: Damageable, damage: number): void {
    if (target.health.isDead()) return;
    target.health.damage(damage);
    this.events.push({
      target,
      damage,
      killed: target.health.isDead(),
    });
  }

  drain(): HitEvent[] {
    const out = this.events;
    this.events = [];
    return out;
  }
}
