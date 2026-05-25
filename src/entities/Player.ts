import { Graphics, Container } from 'pixi.js';
import { Vec2 } from '../util/Vec2';
import { Input } from '../input/Input';
import { Dodge } from '../abilities/Dodge';
import { PrimaryCast } from '../abilities/PrimaryCast';

const PLAYER_SPEED = 240;
const PLAYER_RADIUS = 14;

export class Player {
  readonly view: Container;
  pos = new Vec2(0, 0);
  prevPos = new Vec2(0, 0);
  readonly dodge = new Dodge();
  readonly primary = new PrimaryCast();
  private body: Graphics;

  constructor() {
    this.view = new Container();
    this.body = new Graphics().circle(0, 0, PLAYER_RADIUS).fill(0xffe066);
    this.view.addChild(this.body);
  }

  update(dt: number): void {
    this.prevPos = new Vec2(this.pos.x, this.pos.y);

    if (Input.wasPressed('Space')) {
      this.dodge.trigger(Input.movement());
    }
    this.dodge.update(dt);
    this.primary.update(dt);

    const moveInput = Input.movement().scale(PLAYER_SPEED);
    const dash = this.dodge.currentVelocity();
    const total = moveInput.add(dash).scale(dt);
    this.pos = this.pos.add(total);
  }

  render(alpha: number): void {
    const x = this.prevPos.x + (this.pos.x - this.prevPos.x) * alpha;
    const y = this.prevPos.y + (this.pos.y - this.prevPos.y) * alpha;
    this.view.position.set(x, y);
    this.body.tint = this.dodge.isInvulnerable() ? 0xffffff : 0xffe066;
  }
}
