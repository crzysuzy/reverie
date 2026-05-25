import { Container, Graphics } from 'pixi.js';
import { Scene } from './Scene';
import { Player } from '../entities/Player';
import { Projectile } from '../entities/Projectile';
import { Husk } from '../entities/enemies/Husk';
import { ScreenShake } from '../fx/ScreenShake';
import { ParticleSystem } from '../fx/Particles';
import { HitFlash } from '../fx/HitFlash';
import { DamageNumberSystem } from '../fx/DamageNumber';
import { Input } from '../input/Input';
import { Vec2 } from '../util/Vec2';
import { Pool } from '../util/Pool';
import { CollisionSystem } from '../systems/CollisionSystem';
import { CombatSystem } from '../systems/CombatSystem';
import { HUD } from '../ui/HUD';

export class GameScene implements Scene {
  readonly root = new Container();
  private world = new Container();  // shakes
  private ui = new Container();     // does not shake

  private player = new Player();
  private shake = new ScreenShake();
  private particles = new ParticleSystem(300);
  private damageNumbers = new DamageNumberSystem(40);
  private crosshair: Graphics;
  private projectiles = new Pool<Projectile>(80, () => new Projectile());
  private husks = new Pool<Husk>(40, () => new Husk());
  private projectileLayer = new Container();
  private enemyLayer = new Container();
  private collisions = new CollisionSystem();
  private combat = new CombatSystem();
  private hud = new HUD();
  private baseX = 0;
  private baseY = 0;
  private runTime = 0;
  private dimOverlay: Graphics | null = null;

  constructor() {
    this.crosshair = new Graphics()
      .moveTo(-8, 0).lineTo(8, 0)
      .moveTo(0, -8).lineTo(0, 8)
      .stroke({ color: 0xffe066, width: 2, alpha: 0.7 });
  }

  enter(): void {
    this.root.addChild(this.world);
    this.root.addChild(this.ui);

    this.world.addChild(this.enemyLayer);
    this.world.addChild(this.player.view);
    this.world.addChild(this.projectileLayer);
    this.world.addChild(this.particles.container);
    this.world.addChild(this.damageNumbers.container);
    this.world.addChild(this.crosshair);

    this.ui.addChild(this.hud.container);

    this.dimOverlay = new Graphics();
    this.ui.addChild(this.dimOverlay);
    this.dimOverlay.visible = false;

    this.recenter();
    window.addEventListener('resize', () => this.recenter());
  }

  private recenter(): void {
    this.baseX = window.innerWidth / 2;
    this.baseY = window.innerHeight / 2;
    this.hud.resize(window.innerWidth, window.innerHeight);
    if (this.dimOverlay && this.dimOverlay.visible) this.showDimOverlay();
  }

  exit(): void {
    this.root.removeChildren();
  }

  private screenToWorld(sx: number, sy: number): Vec2 {
    return new Vec2(sx - this.baseX, sy - this.baseY);
  }

  private fireProjectile(): void {
    const target = this.screenToWorld(Input.mousePos().x, Input.mousePos().y);
    const shot = this.player.primary.tryCast(this.player.pos, target);
    if (!shot) return;
    const p = this.projectiles.acquire();
    if (!p) return;
    p.fire(shot.from, shot.direction, shot.speed, shot.damage);
    if (!this.projectileLayer.children.includes(p.view)) {
      this.projectileLayer.addChild(p.view);
    }
  }

  private spawnHusk(): void {
    const at = this.screenToWorld(Input.mousePos().x, Input.mousePos().y);
    const h = this.husks.acquire();
    if (!h) return;
    h.spawn(at);
    if (!this.enemyLayer.children.includes(h.view)) {
      this.enemyLayer.addChild(h.view);
    }
  }

  update(dt: number): void {
    // Player dead → freeze gameplay. FX (shake, particles, damage numbers) still tick
    // so any in-flight effects finish gracefully.
    if (this.player.health.isDead()) {
      this.shake.update(dt);
      this.particles.update(dt);
      this.damageNumbers.update(dt);
      HitFlash.update(dt);
      this.showDimOverlay();
      return;
    }

    this.runTime += dt;

    this.player.update(dt);
    this.shake.update(dt);
    this.particles.update(dt);
    this.damageNumbers.update(dt);
    HitFlash.update(dt);

    if (Input.isDown('Mouse0')) this.fireProjectile();
    if (Input.wasPressed('KeyG')) this.spawnHusk();

    this.projectiles.forEachActive((p) => {
      if (!p.update(dt)) this.projectiles.release(p);
    });

    this.husks.forEachActive((h) => {
      h.update(dt, this.player.pos);
    });

    const activeProjectiles: Projectile[] = [];
    this.projectiles.forEachActive((p) => activeProjectiles.push(p));
    const activeHusks: Husk[] = [];
    this.husks.forEachActive((h) => activeHusks.push(h));

    const projVsHusk = this.collisions.pairs(activeProjectiles, activeHusks);
    for (const [proj, husk] of projVsHusk) {
      if (!proj.active || husk.health.isDead()) continue;
      this.combat.hit(husk, proj.damage);
      proj.expire();
      this.projectiles.release(proj);
    }

    const huskVsPlayer = this.collisions.pairs(activeHusks, [this.player]);
    for (const [husk, player] of huskVsPlayer) {
      if (husk.health.isDead()) continue;
      const applied = player.damage(husk.contactDamage);
      if (applied) {
        this.shake.pulse(8);
      }
    }

    for (const ev of this.combat.drain()) {
      const target = ev.target as Husk;
      HitFlash.flash(target.view);
      this.damageNumbers.spawn(target.pos, ev.damage, 0xffe066);
      if (ev.killed) {
        this.particles.burst(target.pos, 18, 0xc04060);
        this.shake.pulse(12);
        target.despawn();
        this.husks.release(target);
      }
    }

    // HUD updates
    this.hud.setHpFraction(this.player.health.fraction());
    this.hud.setRunTime(this.runTime);
    this.hud.setCastCooldown(this.player.primary.cooldownFraction());

    if (Input.wasPressed('KeyJ')) this.shake.pulse(20);
    if (Input.wasPressed('KeyK')) this.particles.burst(new Vec2(0, 0), 25);
  }

  private showDimOverlay(): void {
    if (!this.dimOverlay) return;
    this.dimOverlay.clear();
    this.dimOverlay
      .rect(0, 0, window.innerWidth, window.innerHeight)
      .fill({ color: 0x000000, alpha: 0.5 });
    this.dimOverlay.visible = true;
  }

  render(alpha: number): void {
    this.player.render(alpha);
    this.projectiles.forEachActive((p) => p.render(alpha));
    this.husks.forEachActive((h) => h.render(alpha));

    // Shake only the world layer
    const o = this.shake.currentOffset();
    this.world.position.set(this.baseX + o.x, this.baseY + o.y);

    // Crosshair lives in world coords (sibling of player), uses unshaken base
    const m = Input.mousePos();
    this.crosshair.position.set(m.x - this.baseX, m.y - this.baseY);
  }
}
