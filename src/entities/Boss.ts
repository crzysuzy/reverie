import { Container, Sprite, Texture } from 'pixi.js';
import { Vec2 } from '../util/Vec2';
import { Health } from '../components/Health';
import {
  BossPhase,
  phaseForHpFraction,
  radialBurstAngles,
  spiralNextAngle,
} from '../util/bossPatterns';

const BOSS_HP = 600;
const BOSS_RADIUS = 60;
const BOSS_CONTACT_DAMAGE = 15;
const BOSS_SPRITE_HEIGHT = 320;
const BOSS_PHASE_TEXTURES: Record<BossPhase, string> = {
  awakening: '/assets/art/raw/boss-awakening.png',
  reaching: '/assets/art/raw/boss-reaching.png',
  unraveling: '/assets/art/raw/boss-unraveling.png',
};

// Phase 1: Awakening — slow radial bursts.
const PHASE1_BURST_INTERVAL = 2.0;
const PHASE1_BURST_COUNT = 8;
// Phase 2: Reaching — faster bursts + summons.
const PHASE2_BURST_INTERVAL = 1.5;
const PHASE2_BURST_COUNT = 12;
const PHASE2_SUMMON_INTERVAL = 4.0;
const PHASE2_SUMMON_PER_TICK = 2;
// Phase 3: Unraveling — continuous spiral fire.
const PHASE3_FIRE_INTERVAL = 0.15;
const PHASE3_SPIRAL_STEP = 0.4;

const BOSS_PROJECTILE_SPEED = 250;
const BOSS_PROJECTILE_DAMAGE = 10;

export interface BossFireRequest {
  from: Vec2;
  direction: Vec2;
  speed: number;
  damage: number;
}

/**
 * Single-instance boss ("The Wound"). Satisfies the Enemy type. The 3-phase
 * state machine + per-phase attack timers live here; GameScene reads the
 * tick-local fireRequests + summonRequests to dispatch projectiles and
 * spawn Husks.
 */
export class Boss {
  active = false;
  pos = new Vec2(0, 0);
  prevPos = new Vec2(0, 0);
  health = new Health(BOSS_HP);
  readonly radius = BOSS_RADIUS;
  readonly contactDamage = BOSS_CONTACT_DAMAGE;
  readonly view: Container;
  private body: Sprite;

  phase: BossPhase = 'awakening';
  /** Tick-local list of fire requests. Reset at the start of each update(). */
  fireRequests: BossFireRequest[] = [];
  /** Number of Husks the boss wants summoned this tick (phase 2 only). */
  summonRequests = 0;
  /** True for one tick when the phase changed this update. Cleared every tick. */
  phaseChangedThisTick = false;

  private phaseTimer = 0;
  private summonTimer = 0;
  private burstOffset = 0;
  private spiralAngle = 0;

  constructor() {
    this.view = new Container();
    this.body = Sprite.from(BOSS_PHASE_TEXTURES.awakening);
    this.body.anchor.set(0.5, 0.5);
    this.body.height = BOSS_SPRITE_HEIGHT;
    this.body.scale.x = this.body.scale.y;
    this.view.addChild(this.body);
    this.view.visible = false;
  }

  spawn(at: Vec2): void {
    this.pos = new Vec2(at.x, at.y);
    this.prevPos = new Vec2(at.x, at.y);
    this.health = new Health(BOSS_HP);
    this.active = true;
    this.view.visible = true;
    this.phase = 'awakening';
    this.setPhaseTexture('awakening');
    this.phaseTimer = 0;
    this.summonTimer = 0;
    this.burstOffset = 0;
    this.spiralAngle = 0;
    this.fireRequests = [];
    this.summonRequests = 0;
    this.phaseChangedThisTick = false;
  }

  private setPhaseTexture(phase: BossPhase): void {
    this.body.texture = Texture.from(BOSS_PHASE_TEXTURES[phase]);
    // Re-apply height since texture swap resets the underlying baseSize.
    this.body.height = BOSS_SPRITE_HEIGHT;
    this.body.scale.x = this.body.scale.y;
  }

  update(dt: number, _playerPos: Vec2): void {
    this.prevPos = new Vec2(this.pos.x, this.pos.y);
    this.fireRequests = [];
    this.summonRequests = 0;
    this.phaseChangedThisTick = false;

    const prevPhase = this.phase;
    this.phase = phaseForHpFraction(this.health.fraction());
    // Reset attack timer on phase transition so the new phase doesn't fire
    // immediately due to leftover timer.
    if (this.phase !== prevPhase) {
      this.phaseTimer = 0;
      this.summonTimer = 0;
      this.phaseChangedThisTick = true;
      this.setPhaseTexture(this.phase);
    }

    if (this.phase === 'awakening') {
      this.phaseTimer += dt;
      if (this.phaseTimer >= PHASE1_BURST_INTERVAL) {
        this.phaseTimer -= PHASE1_BURST_INTERVAL;
        this.emitRadialBurst(PHASE1_BURST_COUNT);
      }
    } else if (this.phase === 'reaching') {
      this.phaseTimer += dt;
      this.summonTimer += dt;
      if (this.phaseTimer >= PHASE2_BURST_INTERVAL) {
        this.phaseTimer -= PHASE2_BURST_INTERVAL;
        this.emitRadialBurst(PHASE2_BURST_COUNT);
      }
      if (this.summonTimer >= PHASE2_SUMMON_INTERVAL) {
        this.summonTimer -= PHASE2_SUMMON_INTERVAL;
        this.summonRequests = PHASE2_SUMMON_PER_TICK;
      }
    } else if (this.phase === 'unraveling') {
      this.phaseTimer += dt;
      while (this.phaseTimer >= PHASE3_FIRE_INTERVAL) {
        this.phaseTimer -= PHASE3_FIRE_INTERVAL;
        this.spiralAngle = spiralNextAngle(this.spiralAngle, PHASE3_SPIRAL_STEP);
        this.fireRequests.push({
          from: new Vec2(this.pos.x, this.pos.y),
          direction: new Vec2(Math.cos(this.spiralAngle), Math.sin(this.spiralAngle)),
          speed: BOSS_PROJECTILE_SPEED,
          damage: BOSS_PROJECTILE_DAMAGE,
        });
      }
    }
  }

  private emitRadialBurst(count: number): void {
    const angles = radialBurstAngles(count, this.burstOffset);
    this.burstOffset += Math.PI / count;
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
