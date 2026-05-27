import { Sprite } from 'pixi.js';
import { Vec2 } from '../../util/Vec2';
import { Poolable } from '../../util/Pool';
import { Health } from '../../components/Health';
import { ChaseAI } from '../../ai/ChaseAI';

const MOTE_SPEED = 140;
const MOTE_HP = 10;
const MOTE_CONTACT_DAMAGE = 5;
const MOTE_RADIUS = 10;
const MOTE_SPRITE_HEIGHT = 36;

export class Mote implements Poolable {
  active = false;
  pos = new Vec2(0, 0);
  prevPos = new Vec2(0, 0);
  health = new Health(MOTE_HP);
  ai = new ChaseAI(MOTE_SPEED);
  readonly radius = MOTE_RADIUS;
  readonly contactDamage = MOTE_CONTACT_DAMAGE;
  readonly view: Sprite;

  constructor() {
    this.view = Sprite.from('/assets/art/raw/mote.png');
    this.view.anchor.set(0.5, 0.5);
    this.view.height = MOTE_SPRITE_HEIGHT;
    this.view.scale.x = this.view.scale.y;
    this.view.visible = false;
  }

  spawn(at: Vec2): void {
    this.pos = new Vec2(at.x, at.y);
    this.prevPos = new Vec2(at.x, at.y);
    this.health = new Health(MOTE_HP);
    this.view.visible = true;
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
