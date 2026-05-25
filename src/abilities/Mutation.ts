import { Vec2 } from '../util/Vec2';
import { Player } from '../entities/Player';
import { ShotPlan } from './ShotPlan';
import { Enemy } from '../entities/enemies/Enemy';
import { CombatSystem } from '../systems/CombatSystem';

export type MutationId =
  | 'multishot'
  | 'pierce'
  | 'bigger'
  | 'rapid'
  | 'homing'
  | 'split'
  | 'lifesteal'
  | 'detonate';

/** Context passed to on-hit hooks (lifesteal needs the player). */
export interface HitContext {
  enemyPos: Vec2;
  damage: number;
  player: Player;
}

/** Context passed to on-kill hooks (detonate needs nearby enemies + combat). */
export interface KillContext {
  enemyPos: Vec2;
  damage: number;
  combat: CombatSystem;
  /** All currently active enemies of every type, flattened. Detonate scans this for AoE targets. */
  enemies: Enemy[];
}

/** A mutation. Some apply to the cast plan; some run side-effects on hits/kills. */
export interface Mutation {
  id: MutationId;
  name: string;
  description: string;
  color: number;
  /** Pure function transforming the plan. Omit if mutation only uses hooks. */
  applyToPlan?: (plan: ShotPlan) => ShotPlan;
  /** Side effect when a projectile lands a hit. */
  onProjectileHit?: (ctx: HitContext) => void;
  /** Side effect when a projectile lands a killing hit. */
  onProjectileKill?: (ctx: KillContext) => void;
}

/**
 * Reduce a base plan through a list of mutations in order. Pure — does not
 * mutate input.
 */
export function composePlan(base: ShotPlan, mutations: Mutation[]): ShotPlan {
  return mutations.reduce((plan, m) => (m.applyToPlan ? m.applyToPlan(plan) : plan), base);
}
