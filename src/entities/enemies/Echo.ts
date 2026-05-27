import { Graphics, Container, Sprite } from 'pixi.js';
import { Vec2 } from '../../util/Vec2';
import { Poolable } from '../../util/Pool';
import { Health } from '../../components/Health';
import { TurretAI } from '../../ai/TurretAI';

const ECHO_HP = 40;
const ECHO_RADIUS = 14;
const ECHO_SPRITE_HEIGHT = 72;
const ECHO_SHOT_SPEED = 200;
const ECHO_SHOT_DAMAGE = 10;
const TELEGRAPH_LINE_LENGTH = 1000; // long enough to span the screen

export interface EchoFireRequest {
  from: Vec2;
  direction: Vec2;
  speed: number;
  damage: number;
}

export class Echo implements Poolable {
  active = false;
  pos = new Vec2(0, 0);
  prevPos = new Vec2(0, 0);
  health = new Health(ECHO_HP);
  ai = new TurretAI();
  readonly radius = ECHO_RADIUS;
  readonly view: Container;
  private body: Sprite;
  private telegraph: Graphics;

  constructor() {
    this.view = new Container();
    this.body = Sprite.from('/assets/art/raw/echo.png');
    this.body.anchor.set(0.5, 0.5);
    this.body.height = ECHO_SPRITE_HEIGHT;
    this.body.scale.x = this.body.scale.y;
    this.telegraph = new Graphics();
    this.view.addChild(this.body);
    this.view.addChild(this.telegraph);
    this.view.visible = false;
  }

  spawn(at: Vec2): void {
    this.pos = new Vec2(at.x, at.y);
    this.prevPos = new Vec2(at.x, at.y);
    this.health = new Health(ECHO_HP);
    this.ai.reset();
    this.view.visible = true;
    this.telegraph.clear();
  }

  /**
   * Advance AI and return a fire request if the AI signals fire this tick.
   * Echo is stationary, so position doesn't change.
   */
  update(dt: number, playerPos: Vec2): EchoFireRequest | null {
    this.prevPos = new Vec2(this.pos.x, this.pos.y);
    const fire = this.ai.update(dt, this.pos, playerPos);
    if (fire) {
      return {
        from: new Vec2(this.pos.x, this.pos.y),
        direction: this.ai.lockedDirection,
        speed: ECHO_SHOT_SPEED,
        damage: ECHO_SHOT_DAMAGE,
      };
    }
    return null;
  }

  despawn(): void {
    this.active = false;
    this.view.visible = false;
  }

  render(alpha: number): void {
    const x = this.prevPos.x + (this.pos.x - this.prevPos.x) * alpha;
    const y = this.prevPos.y + (this.pos.y - this.prevPos.y) * alpha;
    this.view.position.set(x, y);

    this.telegraph.clear();
    if (this.ai.state === 'telegraph') {
      const d = this.ai.lockedDirection;
      this.telegraph
        .moveTo(0, 0)
        .lineTo(d.x * TELEGRAPH_LINE_LENGTH, d.y * TELEGRAPH_LINE_LENGTH)
        .stroke({ color: 0xff4040, width: 2, alpha: 0.5 });
    }
  }
}
