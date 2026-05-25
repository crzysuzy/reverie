import { Container, Graphics } from 'pixi.js';
import { Scene } from './Scene';
import { Player } from '../entities/Player';
import { Projectile } from '../entities/Projectile';
import { Husk } from '../entities/enemies/Husk';
import { ScreenShake } from '../fx/ScreenShake';
import { ParticleSystem } from '../fx/Particles';
import { HitFlash } from '../fx/HitFlash';
import { Input } from '../input/Input';
import { Vec2 } from '../util/Vec2';
import { Pool } from '../util/Pool';

export class GameScene implements Scene {
  readonly root = new Container();
  private player = new Player();
  private shake = new ScreenShake();
  private particles = new ParticleSystem(300);
  private crosshair: Graphics;
  private projectiles = new Pool<Projectile>(80, () => new Projectile());
  private husks = new Pool<Husk>(40, () => new Husk());
  private projectileLayer = new Container();
  private enemyLayer = new Container();
  private baseX = 0;
  private baseY = 0;

  constructor() {
    this.crosshair = new Graphics()
      .moveTo(-8, 0).lineTo(8, 0)
      .moveTo(0, -8).lineTo(0, 8)
      .stroke({ color: 0xffe066, width: 2, alpha: 0.7 });
  }

  enter(): void {
    this.root.addChild(this.enemyLayer);
    this.root.addChild(this.player.view);
    this.root.addChild(this.projectileLayer);
    this.root.addChild(this.particles.container);
    this.root.addChild(this.crosshair);
    // Projectile and Husk views are mounted lazily on first acquire (see update()).

    this.recenter();
    window.addEventListener('resize', () => this.recenter());
  }

  private recenter(): void {
    this.baseX = window.innerWidth / 2;
    this.baseY = window.innerHeight / 2;
  }

  exit(): void {
    this.root.removeChildren();
  }

  private screenToWorld(sx: number, sy: number): Vec2 {
    return new Vec2(sx - this.baseX, sy - this.baseY);
  }

  update(dt: number): void {
    this.player.update(dt);
    this.shake.update(dt);
    this.particles.update(dt);
    HitFlash.update(dt);

    // Hold LMB → fire toward cursor (world coords).
    if (Input.isDown('Mouse0')) {
      const target = this.screenToWorld(Input.mousePos().x, Input.mousePos().y);
      const shot = this.player.primary.tryCast(this.player.pos, target);
      if (shot) {
        const p = this.projectiles.acquire();
        if (p) {
          p.fire(shot.from, shot.direction, shot.speed, shot.damage);
          if (!this.projectileLayer.children.includes(p.view)) {
            this.projectileLayer.addChild(p.view);
          }
        }
      }
    }

    // Press G → spawn a Husk at cursor.
    if (Input.wasPressed('KeyG')) {
      const at = this.screenToWorld(Input.mousePos().x, Input.mousePos().y);
      const h = this.husks.acquire();
      if (h) {
        h.spawn(at);
        if (!this.enemyLayer.children.includes(h.view)) {
          this.enemyLayer.addChild(h.view);
        }
      }
    }

    // Update projectiles; release expired
    this.projectiles.forEachActive((p) => {
      const alive = p.update(dt);
      if (!alive) this.projectiles.release(p);
    });

    // Update Husks; chase the player
    this.husks.forEachActive((h) => {
      h.update(dt, this.player.pos);
    });

    // Debug keys (L removed — no more static debug enemy)
    if (Input.wasPressed('KeyJ')) this.shake.pulse(20);
    if (Input.wasPressed('KeyK')) this.particles.burst(new Vec2(0, 0), 25);
  }

  render(alpha: number): void {
    this.player.render(alpha);
    this.projectiles.forEachActive((p) => p.render(alpha));
    this.husks.forEachActive((h) => h.render(alpha));

    const o = this.shake.currentOffset();
    this.root.position.set(this.baseX + o.x, this.baseY + o.y);

    const m = Input.mousePos();
    this.crosshair.position.set(m.x - this.baseX, m.y - this.baseY);
  }
}
