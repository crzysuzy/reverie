import { Container, Graphics } from 'pixi.js';
import { Vec2 } from '../util/Vec2';
import { Health } from '../components/Health';

const BOSS_HP = 600;
const BOSS_RADIUS = 60;
const BOSS_CONTACT_DAMAGE = 15;
const BOSS_COLOR = 0x40103f; // deep corruption purple

export interface BossFireRequest {
  from: Vec2;
  direction: Vec2;
  speed: number;
  damage: number;
}

/**
 * Single-instance boss ("The Wound"). Satisfies the Enemy type used by
 * handleProjectileHits — the existing damage path works as-is.
 *
 * The 3-phase state machine + attack timing land in M5.2-M5.4. For M5.1
 * the boss only stands still, takes damage, and dies.
 */
export class Boss {
  /** Required by Enemy type — boss has its own active flag (not pool-managed). */
  active = false;
  pos = new Vec2(0, 0);
  prevPos = new Vec2(0, 0);
  health = new Health(BOSS_HP);
  readonly radius = BOSS_RADIUS;
  readonly contactDamage = BOSS_CONTACT_DAMAGE;
  readonly view: Container;
  private body: Graphics;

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
  }

  /** Stationary in M5.1 — no AI yet. M5.2 adds phase logic + fire requests. */
  update(_dt: number, _playerPos: Vec2): void {
    this.prevPos = new Vec2(this.pos.x, this.pos.y);
  }

  /** Called by GameScene when boss is no longer needed (death or reset). */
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
