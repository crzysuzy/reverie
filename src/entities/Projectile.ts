import { Graphics } from 'pixi.js';
import { Vec2 } from '../util/Vec2';
import { Poolable } from '../util/Pool';

const PROJECTILE_RADIUS = 6;
const PROJECTILE_MAX_LIFETIME = 1.2; // seconds before auto-expire

export class Projectile implements Poolable {
  active = false;
  pos = new Vec2(0, 0);
  prevPos = new Vec2(0, 0);
  velocity = new Vec2(0, 0);
  damage = 0;
  lifetime = 0;
  readonly radius = PROJECTILE_RADIUS;
  readonly view: Graphics;

  constructor() {
    this.view = new Graphics()
      .circle(0, 0, PROJECTILE_RADIUS)
      .fill(0xffffff);
    this.view.tint = 0xffe066; // sodium yellow via tint so future HitFlash works
    this.view.visible = false;
  }

  /** Activate and configure for flight. Caller has already called Pool.acquire(). */
  fire(from: Vec2, direction: Vec2, speed: number, damage: number): void {
    this.pos = new Vec2(from.x, from.y);
    this.prevPos = new Vec2(from.x, from.y);
    this.velocity = direction.scale(speed);
    this.damage = damage;
    this.lifetime = 0;
    this.view.visible = true;
  }

  /** Returns true if the projectile is still alive after this update. */
  update(dt: number): boolean {
    this.prevPos = new Vec2(this.pos.x, this.pos.y);
    this.pos = this.pos.add(this.velocity.scale(dt));
    this.lifetime += dt;
    if (this.lifetime >= PROJECTILE_MAX_LIFETIME) {
      this.expire();
      return false;
    }
    return true;
  }

  expire(): void {
    this.active = false;
    this.view.visible = false;
  }

  render(alpha: number): void {
    const x = this.prevPos.x + (this.pos.x - this.prevPos.x) * alpha;
    const y = this.prevPos.y + (this.pos.y - this.prevPos.y) * alpha;
    this.view.position.set(x, y);
  }
}
