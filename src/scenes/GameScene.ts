import { Container, Graphics } from 'pixi.js';
import { Scene } from './Scene';
import { Player } from '../entities/Player';
import { Projectile } from '../entities/Projectile';
import { EnemyProjectile } from '../entities/EnemyProjectile';
import { Husk } from '../entities/enemies/Husk';
import { Mote } from '../entities/enemies/Mote';
import { Splinter } from '../entities/enemies/Splinter';
import { Effigy } from '../entities/enemies/Effigy';
import { Echo } from '../entities/enemies/Echo';
import { Enemy } from '../entities/enemies/Enemy';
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
  private world = new Container();
  private ui = new Container();

  private player = new Player();
  private shake = new ScreenShake();
  private particles = new ParticleSystem(300);
  private damageNumbers = new DamageNumberSystem(40);
  private crosshair: Graphics;
  private projectiles = new Pool<Projectile>(80, () => new Projectile());
  private enemyProjectiles = new Pool<EnemyProjectile>(40, () => new EnemyProjectile());
  private husks = new Pool<Husk>(40, () => new Husk());
  private motes = new Pool<Mote>(80, () => new Mote());
  private splinters = new Pool<Splinter>(20, () => new Splinter());
  private effigies = new Pool<Effigy>(10, () => new Effigy());
  private echoes = new Pool<Echo>(8, () => new Echo());
  private projectileLayer = new Container();
  private enemyLayer = new Container();
  private enemyProjectileLayer = new Container();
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
    this.world.addChild(this.enemyProjectileLayer);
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

  private spawnMoteClump(): void {
    const center = this.screenToWorld(Input.mousePos().x, Input.mousePos().y);
    for (let i = 0; i < 5; i++) {
      const m = this.motes.acquire();
      if (!m) break;
      const angle = Math.random() * Math.PI * 2;
      const dist = 10 + Math.random() * 40;
      const at = new Vec2(center.x + Math.cos(angle) * dist, center.y + Math.sin(angle) * dist);
      m.spawn(at);
      if (!this.enemyLayer.children.includes(m.view)) {
        this.enemyLayer.addChild(m.view);
      }
    }
  }

  private spawnSplinter(): void {
    const at = this.screenToWorld(Input.mousePos().x, Input.mousePos().y);
    const s = this.splinters.acquire();
    if (!s) return;
    s.spawn(at);
    if (!this.enemyLayer.children.includes(s.view)) {
      this.enemyLayer.addChild(s.view);
    }
  }

  private spawnEffigy(): void {
    const at = this.screenToWorld(Input.mousePos().x, Input.mousePos().y);
    const e = this.effigies.acquire();
    if (!e) return;
    e.spawn(at);
    if (!this.enemyLayer.children.includes(e.view)) {
      this.enemyLayer.addChild(e.view);
    }
  }

  private spawnEcho(): void {
    const at = this.screenToWorld(Input.mousePos().x, Input.mousePos().y);
    const e = this.echoes.acquire();
    if (!e) return;
    e.spawn(at);
    if (!this.enemyLayer.children.includes(e.view)) {
      this.enemyLayer.addChild(e.view);
    }
  }

  /** Spawn 2 Motes at a position with a small jitter. Used by Splinter death. */
  private spawnMotesAt(pos: Vec2): void {
    for (let i = 0; i < 2; i++) {
      const m = this.motes.acquire();
      if (!m) break;
      const angle = Math.random() * Math.PI * 2;
      const dist = 10;
      m.spawn(new Vec2(pos.x + Math.cos(angle) * dist, pos.y + Math.sin(angle) * dist));
      if (!this.enemyLayer.children.includes(m.view)) {
        this.enemyLayer.addChild(m.view);
      }
    }
  }

  /**
   * For each (projectile, enemy) pair that overlaps: apply damage with FX callbacks,
   * expire and release the projectile.
   *
   * onAfterKill (optional) runs at the killed enemy's position before despawn —
   * used by Splinter to spawn 2 child Motes (in M3.3).
   */
  private handleProjectileHits<T extends Enemy>(
    pool: Pool<T>,
    killColor: number,
    projectiles: Projectile[],
    onAfterKill?: (pos: Vec2) => void,
  ): void {
    const active: T[] = [];
    pool.forEachActive((e) => active.push(e));
    if (active.length === 0) return;
    const pairs = this.collisions.pairs(projectiles, active);
    for (const [proj, enemy] of pairs) {
      if (!proj.active || enemy.health.isDead()) continue;
      const enemyRef = enemy;
      const damage = proj.damage;
      this.combat.hit(enemy, damage, {
        onHit: () => {
          HitFlash.flash(enemyRef.view);
          this.damageNumbers.spawn(enemyRef.pos, damage, 0xffe066);
        },
        onKill: () => {
          this.particles.burst(enemyRef.pos, 18, killColor);
          this.shake.pulse(12);
          if (onAfterKill) onAfterKill(new Vec2(enemyRef.pos.x, enemyRef.pos.y));
          enemyRef.despawn();
          pool.release(enemyRef);
        },
      });
      proj.expire();
      this.projectiles.release(proj);
    }
  }

  /**
   * For each enemy overlapping the player: apply contact damage if the player is
   * not invulnerable. Light screen-shake on applied hits.
   */
  private handleEnemyHitsOnPlayer<T extends Enemy & { contactDamage: number }>(
    pool: Pool<T>,
  ): void {
    const active: T[] = [];
    pool.forEachActive((e) => active.push(e));
    if (active.length === 0) return;
    const pairs = this.collisions.pairs(active, [this.player]);
    for (const [enemy, player] of pairs) {
      if (enemy.health.isDead()) continue;
      if (player.damage(enemy.contactDamage)) {
        this.shake.pulse(8);
      }
    }
  }

  /** For each enemy projectile overlapping the player: apply damage and expire the projectile. */
  private handleEnemyProjectileHitsOnPlayer(): void {
    const active: EnemyProjectile[] = [];
    this.enemyProjectiles.forEachActive((p) => active.push(p));
    if (active.length === 0) return;
    const pairs = this.collisions.pairs(active, [this.player]);
    for (const [proj, player] of pairs) {
      if (!proj.active) continue;
      const applied = player.damage(proj.damage);
      if (applied) {
        this.shake.pulse(8);
      }
      proj.expire();
      this.enemyProjectiles.release(proj);
    }
  }

  private showDimOverlay(): void {
    if (!this.dimOverlay) return;
    this.dimOverlay.clear();
    this.dimOverlay
      .rect(0, 0, window.innerWidth, window.innerHeight)
      .fill({ color: 0x000000, alpha: 0.5 });
    this.dimOverlay.visible = true;
  }

  update(dt: number): void {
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
    if (Input.wasPressed('KeyH')) this.spawnMoteClump();
    if (Input.wasPressed('KeyU')) this.spawnSplinter();
    if (Input.wasPressed('KeyI')) this.spawnEffigy();
    if (Input.wasPressed('KeyO')) this.spawnEcho();

    this.projectiles.forEachActive((p) => {
      if (!p.update(dt)) this.projectiles.release(p);
    });

    this.enemyProjectiles.forEachActive((p) => {
      if (!p.update(dt)) this.enemyProjectiles.release(p);
    });

    this.husks.forEachActive((h) => h.update(dt, this.player.pos));
    this.motes.forEachActive((m) => m.update(dt, this.player.pos));
    this.splinters.forEachActive((s) => s.update(dt, this.player.pos));
    this.effigies.forEachActive((e) => e.update(dt, this.player.pos));
    this.echoes.forEachActive((e) => {
      const fire = e.update(dt, this.player.pos);
      if (fire) {
        const p = this.enemyProjectiles.acquire();
        if (p) {
          p.fire(fire.from, fire.direction, fire.speed, fire.damage);
          if (!this.enemyProjectileLayer.children.includes(p.view)) {
            this.enemyProjectileLayer.addChild(p.view);
          }
        }
      }
    });

    const activeProjectiles: Projectile[] = [];
    this.projectiles.forEachActive((p) => activeProjectiles.push(p));

    this.handleProjectileHits(this.husks, 0xc04060, activeProjectiles);
    this.handleProjectileHits(this.motes, 0xff8888, activeProjectiles);
    this.handleProjectileHits(
      this.splinters,
      0xc060c0,
      activeProjectiles,
      (pos) => this.spawnMotesAt(pos),
    );
    this.handleProjectileHits(this.effigies, 0x804040, activeProjectiles);
    this.handleProjectileHits(this.echoes, 0xff6060, activeProjectiles);
    this.handleEnemyHitsOnPlayer(this.husks);
    this.handleEnemyHitsOnPlayer(this.motes);
    this.handleEnemyHitsOnPlayer(this.splinters);
    this.handleEnemyHitsOnPlayer(this.effigies);
    this.handleEnemyProjectileHitsOnPlayer();

    this.hud.setHpFraction(this.player.health.fraction());
    this.hud.setRunTime(this.runTime);
    this.hud.setCastCooldown(this.player.primary.cooldownFraction());

    if (Input.wasPressed('KeyJ')) this.shake.pulse(20);
    if (Input.wasPressed('KeyK')) this.particles.burst(new Vec2(0, 0), 25);
  }

  render(alpha: number): void {
    this.player.render(alpha);
    this.projectiles.forEachActive((p) => p.render(alpha));
    this.enemyProjectiles.forEachActive((p) => p.render(alpha));
    this.husks.forEachActive((h) => h.render(alpha));
    this.motes.forEachActive((m) => m.render(alpha));
    this.splinters.forEachActive((s) => s.render(alpha));
    this.effigies.forEachActive((e) => e.render(alpha));
    this.echoes.forEachActive((e) => e.render(alpha));

    const o = this.shake.currentOffset();
    this.world.position.set(this.baseX + o.x, this.baseY + o.y);

    const m = Input.mousePos();
    this.crosshair.position.set(m.x - this.baseX, m.y - this.baseY);
  }
}
