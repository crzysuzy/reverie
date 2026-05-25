import { Graphics, Container } from 'pixi.js';
import { Vec2 } from '../util/Vec2';
import { Input } from '../input/Input';

const PLAYER_SPEED = 240; // px / second
const PLAYER_RADIUS = 14;

export class Player {
  readonly view: Container;
  pos = new Vec2(0, 0);
  prevPos = new Vec2(0, 0);

  constructor() {
    this.view = new Container();
    const g = new Graphics();
    g.circle(0, 0, PLAYER_RADIUS).fill(0xffe066); // sodium yellow placeholder
    this.view.addChild(g);
  }

  update(dt: number): void {
    this.prevPos = new Vec2(this.pos.x, this.pos.y);
    const move = Input.movement().scale(PLAYER_SPEED * dt);
    this.pos = this.pos.add(move);
  }

  render(alpha: number): void {
    // interpolate between prevPos and pos for smooth motion at any refresh rate
    const x = this.prevPos.x + (this.pos.x - this.prevPos.x) * alpha;
    const y = this.prevPos.y + (this.pos.y - this.prevPos.y) * alpha;
    this.view.position.set(x, y);
  }
}
