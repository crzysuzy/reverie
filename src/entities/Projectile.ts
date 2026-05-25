import { Graphics } from 'pixi.js';
import { Vec2 } from '../util/Vec2';
import { Poolable } from '../util/Pool';

const PROJECTILE_MAX_LIFETIME = 1.2;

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
  /** Tracked separately from view; the geometry stays at default radius and is scaled at fire time. */
  radius = 6;
  /** Enemies this projectile has already hit (only consulted when pierce=true). */
  readonly piercedIds = new Set<number>();
  readonly view: Graphics;

  constructor() {
    this.view = new Graphics().circle(0, 0, 1).fill(0xffffff);
    this.view.tint = 0xffe066;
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
    // Scale unit-circle geometry to actual radius (avoids re-baking geometry per shot).
    this.view.scale.set(cfg.radius);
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
