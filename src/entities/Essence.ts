import { Sprite } from 'pixi.js';
import { Vec2 } from '../util/Vec2';
import { Poolable } from '../util/Pool';

const ESSENCE_RADIUS = 6;
const ESSENCE_LIFETIME = 10;       // seconds before despawn if uncollected
const MAGNET_RANGE = 80;            // pull begins within this radius
const MAGNET_MAX_SPEED = 400;       // px/s pull at 0 distance (scales linearly with proximity)
const ESSENCE_COLOR = 0xc0a0ff;    // soft lavender — tint applied to white silhouette
const ESSENCE_SPRITE_HEIGHT = 22;

export class Essence implements Poolable {
  active = false;
  pos = new Vec2(0, 0);
  prevPos = new Vec2(0, 0);
  lifetime = 0;
  readonly radius = ESSENCE_RADIUS;
  readonly view: Sprite;

  constructor() {
    this.view = Sprite.from('/assets/art/raw/essence.png');
    this.view.anchor.set(0.5, 0.5);
    this.view.height = ESSENCE_SPRITE_HEIGHT;
    this.view.scale.x = this.view.scale.y;
    this.view.tint = ESSENCE_COLOR;
    this.view.visible = false;
  }

  spawn(at: Vec2): void {
    this.pos = new Vec2(at.x, at.y);
    this.prevPos = new Vec2(at.x, at.y);
    this.lifetime = 0;
    this.view.visible = true;
    this.view.alpha = 1;
  }

  /**
   * Advance lifetime and apply magnet pull if player is close. Returns true if the
   * essence is still alive after this tick (false → caller should release to pool).
   */
  update(dt: number, playerPos: Vec2): boolean {
    this.prevPos = new Vec2(this.pos.x, this.pos.y);
    this.lifetime += dt;
    if (this.lifetime >= ESSENCE_LIFETIME) {
      this.despawn();
      return false;
    }
    // Magnet pull: stronger when closer.
    const delta = playerPos.sub(this.pos);
    const dist = delta.len();
    if (dist > 0 && dist < MAGNET_RANGE) {
      const strength = (1 - dist / MAGNET_RANGE) * MAGNET_MAX_SPEED;
      const pull = delta.normalize().scale(strength * dt);
      this.pos = this.pos.add(pull);
    }
    // Fade out in the last 1 second of lifetime.
    const fadeStart = ESSENCE_LIFETIME - 1;
    this.view.alpha = this.lifetime > fadeStart ? 1 - (this.lifetime - fadeStart) : 1;
    return true;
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
