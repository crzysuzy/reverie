import { Sprite } from 'pixi.js';
import { Vec2 } from '../util/Vec2';
import { Poolable } from '../util/Pool';

const PROJECTILE_MAX_LIFETIME = 1.2;
/** Multiplier from logical radius to sprite height. Sprite aspect ratio handles width. */
const PROJECTILE_SPRITE_HEIGHT_MULT = 3.0;

/**
 * Stored on each projectile so per-instance behavior (size, color, pierce, etc.)
 * can vary across casts driven by mutations.
 */
export interface ProjectileConfig {
  radius: number;
  color: number;
  pierce: boolean;
  homing: boolean;
  splitOnHit: boolean;
}

export class Projectile implements Poolable {
  active = false;
  pos = new Vec2(0, 0);
  prevPos = new Vec2(0, 0);
  velocity = new Vec2(0, 0);
  damage = 0;
  lifetime = 0;
  pierce = false;
  homing = false;
  splitOnHit = false;
  radius = 6;
  /** Enemies this projectile has already hit (only consulted when pierce=true). */
  readonly piercedIds = new Set<number>();
  readonly view: Sprite;

  constructor() {
    this.view = Sprite.from('/assets/art/raw/projectile-player.png');
    this.view.anchor.set(0.5, 0.5);
    this.view.visible = false;
  }

  /** Activate and configure for flight. */
  fire(from: Vec2, direction: Vec2, speed: number, damage: number, cfg: ProjectileConfig): void {
    this.pos = new Vec2(from.x, from.y);
    this.prevPos = new Vec2(from.x, from.y);
    this.velocity = direction.scale(speed);
    this.damage = damage;
    this.lifetime = 0;
    this.radius = cfg.radius;
    this.pierce = cfg.pierce;
    this.homing = cfg.homing;
    this.splitOnHit = cfg.splitOnHit;
    this.piercedIds.clear();
    this.view.tint = cfg.color;
    this.view.height = cfg.radius * PROJECTILE_SPRITE_HEIGHT_MULT;
    this.view.scale.x = this.view.scale.y;
    // Rotate so the comet points in the direction of travel.
    this.view.rotation = Math.atan2(direction.y, direction.x);
    this.view.visible = true;
  }

  /**
   * Steer toward nearest enemy if homing is enabled. Called from GameScene each
   * frame before update(dt). Implementation is here so projectile owns its motion.
   */
  applyHoming(dt: number, nearest: Vec2 | null): void {
    if (!this.homing || !nearest) return;
    const desired = nearest.sub(this.pos).normalize();
    const currentSpeed = this.velocity.len();
    if (currentSpeed === 0) return;
    const currentDir = this.velocity.normalize();
    const TURN_RATE = 4.0; // radians per second (gentle)
    const blendFactor = Math.min(1, TURN_RATE * dt);
    const newDir = new Vec2(
      currentDir.x * (1 - blendFactor) + desired.x * blendFactor,
      currentDir.y * (1 - blendFactor) + desired.y * blendFactor,
    ).normalize();
    this.velocity = newDir.scale(currentSpeed);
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
