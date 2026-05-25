import { Mutation, MutationId } from '../abilities/Mutation';

const MULTISHOT: Mutation = {
  id: 'multishot',
  name: 'Multishot',
  description: '3 projectiles per cast, 70% damage each',
  color: 0x40c0ff,
  applyToPlan: (p) => ({
    ...p,
    count: p.count + 2,
    spreadAngle: Math.max(p.spreadAngle, 0.4),
    damage: p.damage * 0.7,
  }),
};

const PIERCE: Mutation = {
  id: 'pierce',
  name: 'Pierce',
  description: 'Projectiles pass through enemies',
  color: 0xffffff,
  applyToPlan: (p) => ({ ...p, pierce: true }),
};

const BIGGER: Mutation = {
  id: 'bigger',
  name: 'Bigger',
  description: 'Larger projectiles, +50% damage',
  color: 0xff8040,
  applyToPlan: (p) => ({
    ...p,
    projectileRadius: p.projectileRadius * 2,
    damage: p.damage * 1.5,
  }),
};

const RAPID: Mutation = {
  id: 'rapid',
  name: 'Rapid',
  description: '2x fire rate, -30% damage',
  color: 0x40ff60,
  applyToPlan: (p) => ({
    ...p,
    cooldown: p.cooldown * 0.5,
    damage: p.damage * 0.7,
  }),
};

const HOMING: Mutation = {
  id: 'homing',
  name: 'Homing',
  description: 'Projectiles steer toward nearest enemy',
  color: 0xc060ff,
  applyToPlan: (p) => ({ ...p, homing: true }),
};

const SPLIT: Mutation = {
  id: 'split',
  name: 'Split',
  description: 'On impact: spawn 3 mini-shots (40% damage)',
  color: 0xff60c0,
  applyToPlan: (p) => ({ ...p, splitOnHit: true }),
};

const LIFESTEAL: Mutation = {
  id: 'lifesteal',
  name: 'Lifesteal',
  description: 'Each projectile hit heals you +1 HP',
  color: 0xff4040,
  onProjectileHit: (ctx) => {
    ctx.player.health.heal(1);
  },
};

const DETONATE_RADIUS = 80;
const DETONATE_DAMAGE_FRACTION = 0.5;

const DETONATE: Mutation = {
  id: 'detonate',
  name: 'Detonate',
  description: 'On kill: AoE explosion deals 50% damage nearby',
  color: 0xffa040,
  onProjectileKill: (ctx) => {
    const aoeDamage = ctx.damage * DETONATE_DAMAGE_FRACTION;
    for (const enemy of ctx.enemies) {
      if (enemy.health.isDead()) continue;
      const dx = enemy.pos.x - ctx.enemyPos.x;
      const dy = enemy.pos.y - ctx.enemyPos.y;
      if (dx * dx + dy * dy < DETONATE_RADIUS * DETONATE_RADIUS) {
        // (no callbacks here — kills don't recursively detonate; M5 polish can revisit)
        ctx.combat.hit(enemy, aoeDamage);
      }
    }
  },
};

export const ALL_MUTATIONS: readonly Mutation[] = [
  MULTISHOT,
  PIERCE,
  BIGGER,
  RAPID,
  HOMING,
  SPLIT,
  LIFESTEAL,
  DETONATE,
];

export function getMutation(id: MutationId): Mutation {
  const m = ALL_MUTATIONS.find((x) => x.id === id);
  if (!m) throw new Error(`Unknown mutation id: ${id}`);
  return m;
}
