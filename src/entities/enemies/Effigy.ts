import { Graphics, Container, Sprite } from 'pixi.js';
import { Vec2 } from '../../util/Vec2';
import { Poolable } from '../../util/Pool';
import { Health } from '../../components/Health';
import { ChargerAI } from '../../ai/ChargerAI';

const EFFIGY_CHASE_SPEED = 50;
const EFFIGY_CHARGE_SPEED = 480;
const EFFIGY_HP = 80;
const EFFIGY_CONTACT_DAMAGE = 25;
const EFFIGY_RADIUS = 22;
const EFFIGY_SPRITE_HEIGHT = 110;

export class Effigy implements Poolable {
  active = false;
  pos = new Vec2(0, 0);
  prevPos = new Vec2(0, 0);
  health = new Health(EFFIGY_HP);
  ai = new ChargerAI(EFFIGY_CHASE_SPEED, EFFIGY_CHARGE_SPEED);
  readonly radius = EFFIGY_RADIUS;
  readonly contactDamage = EFFIGY_CONTACT_DAMAGE;
  readonly view: Container;
  private body: Sprite;
  private telegraph: Graphics;

  constructor() {
    this.view = new Container();
    this.body = Sprite.from('/assets/art/raw/effigy.png');
    this.body.anchor.set(0.5, 0.5);
    this.body.height = EFFIGY_SPRITE_HEIGHT;
    this.body.scale.x = this.body.scale.y;
    this.telegraph = new Graphics();
    this.view.addChild(this.body);
    this.view.addChild(this.telegraph);
    this.view.visible = false;
  }

  spawn(at: Vec2): void {
    this.pos = new Vec2(at.x, at.y);
    this.prevPos = new Vec2(at.x, at.y);
    this.health = new Health(EFFIGY_HP);
    this.ai.reset();
    this.view.visible = true;
    this.telegraph.clear();
  }

  update(dt: number, playerPos: Vec2): void {
    this.prevPos = new Vec2(this.pos.x, this.pos.y);
    const vel = this.ai.update(dt, this.pos, playerPos);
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

    // Redraw telegraph each frame so it tracks state changes.
    this.telegraph.clear();
    if (this.ai.state === 'telegraph') {
      const dir = this.ai.chargeDirection;
      this.telegraph
        .moveTo(0, 0)
        .lineTo(dir.x * 120, dir.y * 120)
        .stroke({ color: 0xff4040, width: 3, alpha: 0.8 });
    }
  }
}
