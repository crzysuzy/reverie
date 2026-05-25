import { Container, Graphics } from 'pixi.js';
import { Vec2 } from '../util/Vec2';
import { Health } from '../components/Health';
import {
  BossPhase,
  phaseForHpFraction,
  radialBurstAngles,
} from '../util/bossPatterns';

const BOSS_HP = 600;
const BOSS_RADIUS = 60;
const BOSS_CONTACT_DAMAGE = 15;
const BOSS_COLOR = 0x40103f;

// Phase 1: Awakening — slow radial bursts.
const PHASE1_BURST_INTERVAL = 2.0;
const PHASE1_BURST_COUNT = 8;
const BOSS_PROJECTILE_SPEED = 250;
const BOSS_PROJECTILE_DAMAGE = 10;

export interface BossFireRequest {
  from: Vec2;
  direction: Vec2;
  speed: number;
  damage: number;
}

/**
 * Single-instance boss ("The Wound"). Satisfies the Enemy type used by
 * handleProjectileHits — the existing damage path works as-is. The 3-phase
 * state machine + per-phase attack timers live here; GameScene reads
 * `fireRequests` each tick to dispatch enemy projectiles.
 */
export class Boss {
  active = false;
  pos = new Vec2(0, 0);
  prevPos = new Vec2(0, 0);
  health = new Health(BOSS_HP);
  readonly radius = BOSS_RADIUS;
  readonly contactDamage = BOSS_CONTACT_DAMAGE;
  readonly view: Container;
  private body: Graphics;

  phase: BossPhase = 'awakening';
  /** Tick-local list of fire requests. Reset at the start of each update(). */
  fireRequests: BossFireRequest[] = [];

  private phase1Timer = 0;
  /** Rotating angle offset for radial bursts so successive bursts feel less static. */
  private burstOffset = 0;

  constructor() {
    this.view = new Container();
    this.body = new Graphics().circle(0, 0, BOSS_RADIUS).fill(0xffffff);
    this.body.tint = BOSS_COLOR;
    this.view.addChild(this.body);
    this.view.visible = false;
  }

  spawn(at: Vec2): void {
    this.pos = new Vec2(at.x, at.y);
    this.prevPos = new Vec2(at.x, at.y);
    this.health = new Health(BOSS_HP);
    this.active = true;
    this.view.visible = true;
    this.body.tint = BOSS_COLOR;
    this.phase = 'awakening';
    this.phase1Timer = 0;
    this.burstOffset = 0;
    this.fireRequests = [];
  }

  update(dt: number, _playerPos: Vec2): void {
    this.prevPos = new Vec2(this.pos.x, this.pos.y);
    this.fireRequests = [];

    // Recompute phase from current HP.
    this.phase = phaseForHpFraction(this.health.fraction());

    if (this.phase === 'awakening') {
      this.phase1Timer += dt;
      if (this.phase1Timer >= PHASE1_BURST_INTERVAL) {
        this.phase1Timer -= PHASE1_BURST_INTERVAL;
        this.emitRadialBurst(PHASE1_BURST_COUNT);
      }
    }
    // Phase 2 + 3 wired in M5.3 / M5.4.
  }

  private emitRadialBurst(count: number): void {
    const angles = radialBurstAngles(count, this.burstOffset);
    this.burstOffset += Math.PI / count; // rotate by half a step for next burst
    for (const a of angles) {
      this.fireRequests.push({
        from: new Vec2(this.pos.x, this.pos.y),
        direction: new Vec2(Math.cos(a), Math.sin(a)),
        speed: BOSS_PROJECTILE_SPEED,
        damage: BOSS_PROJECTILE_DAMAGE,
      });
    }
  }

  despawn(): void {
    this.active = false;
    this.view.visible = false;
  }

  render(alpha: number): void {
    const x = this.prevPos.x + (this.pos.x - this.prevPos.x) * alpha;
    const y = this.prevPos.y + (this.pos.y - this.prevPos.y) * alpha;
    this.view.position.set(x, y);
  }
}
