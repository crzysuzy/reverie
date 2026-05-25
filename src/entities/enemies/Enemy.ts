import { Container, Graphics } from 'pixi.js';
import { Vec2 } from '../../util/Vec2';
import { Damageable } from '../../systems/CombatSystem';

/**
 * Shared shape every enemy entity satisfies. Lets CollisionSystem + CombatSystem +
 * GameScene helpers work generically across enemy types.
 */
export type Enemy = Damageable & {
  active: boolean;
  pos: Vec2;
  radius: number;
  view: Container | Graphics;
  despawn(): void;
  /** Optional contact damage if the enemy melees. Echo (stationary) has no contactDamage. */
  contactDamage?: number;
};
