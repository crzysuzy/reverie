import { Graphics } from 'pixi.js';
import { Vec2 } from '../../util/Vec2';
import { Poolable } from '../../util/Pool';
import { Health } from '../../components/Health';
import { ChaseAI } from '../../ai/ChaseAI';

const SPLINTER_SPEED = 60;
const SPLINTER_HP = 25;
const SPLINTER_CONTACT_DAMAGE = 5;
const SPLINTER_RADIUS = 18;
const SPLINTER_COLOR = 0xc060c0;

export class Splinter implements Poolable {
  active = false;
  pos = new Vec2(0, 0);
  prevPos = new Vec2(0, 0);
  health = new Health(SPLINTER_HP);
  ai = new ChaseAI(SPLINTER_SPEED);
  readonly radius = SPLINTER_RADIUS;
  readonly contactDamage = SPLINTER_CONTACT_DAMAGE;
  readonly view: Graphics;

  constructor() {
    this.view = new Graphics().circle(0, 0, SPLINTER_RADIUS).fill(0xffffff);
    this.view.tint = SPLINTER_COLOR;
    this.view.visible = false;
  }

  spawn(at: Vec2): void {
    this.pos = new Vec2(at.x, at.y);
    this.prevPos = new Vec2(at.x, at.y);
    this.health = new Health(SPLINTER_HP);
    this.view.visible = true;
    this.view.tint = SPLINTER_COLOR;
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
