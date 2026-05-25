import { Graphics } from 'pixi.js';
import { Vec2 } from '../../util/Vec2';
import { Poolable } from '../../util/Pool';
import { Health } from '../../components/Health';
import { ChaseAI } from '../../ai/ChaseAI';

const HUSK_SPEED = 90;
const HUSK_HP = 30;
const HUSK_CONTACT_DAMAGE = 10;
const HUSK_RADIUS = 16;
const HUSK_COLOR = 0xc04060;

export class Husk implements Poolable {
  active = false;
  pos = new Vec2(0, 0);
  prevPos = new Vec2(0, 0);
  health = new Health(HUSK_HP);
  ai = new ChaseAI(HUSK_SPEED);
  readonly radius = HUSK_RADIUS;
  readonly contactDamage = HUSK_CONTACT_DAMAGE;
  readonly view: Graphics;

  constructor() {
    // White geometry + tint so HitFlash works (same pattern as M1.8 debug enemy).
    this.view = new Graphics().circle(0, 0, HUSK_RADIUS).fill(0xffffff);
    this.view.tint = HUSK_COLOR;
    this.view.visible = false;
  }

  /** Reset and activate at a world position. */
  spawn(at: Vec2): void {
    this.pos = new Vec2(at.x, at.y);
    this.prevPos = new Vec2(at.x, at.y);
    this.health = new Health(HUSK_HP);
    this.view.visible = true;
    this.view.tint = HUSK_COLOR;
  }

  update(dt: number, playerPos: Vec2): void {
    this.prevPos = new Vec2(this.pos.x, this.pos.y);
    const vel = this.ai.velocityToward(this.pos, playerPos);
    this.pos = this.pos.add(vel.scale(dt));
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
