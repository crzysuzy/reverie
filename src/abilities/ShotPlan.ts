/**
 * Description of what a single cast should produce. PrimaryCast emits a base
 * plan; mutations transform it; GameScene reads the final plan and fires
 * accordingly. Pure data — no methods.
 */
export interface ShotPlan {
  /** Number of projectiles to spawn per cast. */
  count: number;
  /** Total spread angle in radians (0 = single line; 0.4 ≈ 23° fan). */
  spreadAngle: number;
  /** Damage per projectile. */
  damage: number;
  /** Speed in px/s per projectile. */
  speed: number;
  /** Projectile circle radius for collision + visual. */
  projectileRadius: number;
  /** Seconds between casts. */
  cooldown: number;
  /** True → projectile passes through enemies, dealing damage to each. */
  pierce: boolean;
  /** True → projectile steers toward nearest enemy each tick. */
  homing: boolean;
  /** True → on impact, spawn 3 child mini-shots. */
  splitOnHit: boolean;
  /** Tint applied to the projectile sprite. */
  color: number;
}

const DEFAULT_COUNT = 1;
const DEFAULT_SPREAD = 0;
const DEFAULT_DAMAGE = 10;
const DEFAULT_SPEED = 600;
const DEFAULT_RADIUS = 6;
const DEFAULT_COOLDOWN = 0.25;
const DEFAULT_COLOR = 0xffe066;

/** Returns a fresh base plan — the un-mutated default cast. */
export function baseShotPlan(): ShotPlan {
  return {
    count: DEFAULT_COUNT,
    spreadAngle: DEFAULT_SPREAD,
    damage: DEFAULT_DAMAGE,
    speed: DEFAULT_SPEED,
    projectileRadius: DEFAULT_RADIUS,
    cooldown: DEFAULT_COOLDOWN,
    pierce: false,
    homing: false,
    splitOnHit: false,
    color: DEFAULT_COLOR,
  };
}
