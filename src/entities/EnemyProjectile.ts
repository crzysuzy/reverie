import { Sprite } from 'pixi.js';
import { Vec2 } from '../util/Vec2';
import { Poolable } from '../util/Pool';

const ENEMY_PROJECTILE_RADIUS = 4;
const ENEMY_PROJECTILE_MAX_LIFETIME = 2.5;
const ENEMY_PROJECTILE_COLOR = 0xff4040;
const ENEMY_PROJECTILE_SPRITE_HEIGHT = 18;

export class EnemyProjectile implements Poolable {
  active = false;
  pos = new Vec2(0, 0);
  prevPos = new Vec2(0, 0);
  velocity = new Vec2(0, 0);
  damage = 0;
  lifetime = 0;
  readonly radius = ENEMY_PROJECTILE_RADIUS;
  readonly view: Sprite;

  constructor() {
    this.view = Sprite.from('/assets/art/raw/projectile-enemy.png');
    this.view.anchor.set(0.5, 0.5);
    this.view.height = ENEMY_PROJECTILE_SPRITE_HEIGHT;
    this.view.scale.x = this.view.scale.y;
    this.view.tint = ENEMY_PROJECTILE_COLOR;
    this.view.visible = false;
  }

  fire(from: Vec2, direction: Vec2, speed: number, damage: number): void {
    this.pos = new Vec2(from.x, from.y);
    this.prevPos = new Vec2(from.x, from.y);
    this.velocity = direction.scale(speed);
    this.damage = damage;
    this.lifetime = 0;
    this.view.rotation = Math.atan2(direction.y, direction.x);
    this.view.visible = true;
  }

  /** Returns true if still alive after this tick. */
  update(dt: number): boolean {
    this.prevPos = new Vec2(this.pos.x, this.pos.y);
    this.pos = this.pos.add(this.velocity.scale(dt));
    this.lifetime += dt;
    if (this.lifetime >= ENEMY_PROJECTILE_MAX_LIFETIME) {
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
