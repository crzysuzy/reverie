import { Container, Graphics, TilingSprite, Texture } from 'pixi.js';
import { Scene } from './Scene';
import { Player } from '../entities/Player';
import { Projectile } from '../entities/Projectile';
import { EnemyProjectile } from '../entities/EnemyProjectile';
import { Essence } from '../entities/Essence';
import { Husk } from '../entities/enemies/Husk';
import { Mote } from '../entities/enemies/Mote';
import { Splinter } from '../entities/enemies/Splinter';
import { Effigy } from '../entities/enemies/Effigy';
import { Echo } from '../entities/enemies/Echo';
import { Enemy } from '../entities/enemies/Enemy';
import { Boss } from '../entities/Boss';
import { ScreenShake } from '../fx/ScreenShake';
import { ParticleSystem } from '../fx/Particles';
import { HitFlash } from '../fx/HitFlash';
import { DamageNumberSystem } from '../fx/DamageNumber';
import { Input } from '../input/Input';
import { Gamepad } from '../input/Gamepad';
import { Vec2 } from '../util/Vec2';
import { Pool } from '../util/Pool';
import { CollisionSystem } from '../systems/CollisionSystem';
import { CombatSystem } from '../systems/CombatSystem';
import { SpawnSystem } from '../systems/SpawnSystem';
import { EssenceTracker } from '../systems/EssenceTracker';
import { EnemyType } from '../content/waveSchedule';
import { HUD } from '../ui/HUD';
import { ShotPlan, baseShotPlan } from '../abilities/ShotPlan';
import { ProjectileConfig } from '../entities/Projectile';
import { Mutation, composePlan, HitContext, KillContext } from '../abilities/Mutation';
import { ALL_MUTATIONS } from '../content/mutations';
import { MutationDeck } from '../abilities/MutationDeck';
import { MutationPicker } from '../ui/MutationPicker';
import { RunComplete } from '../ui/RunComplete';
import { DeathOverlay } from '../ui/DeathOverlay';
import { PauseOverlay } from '../ui/PauseOverlay';
import { BossIndicator } from '../ui/BossIndicator';
import { Health } from '../components/Health';
import { blendColors } from '../util/colorBlend';
import { Audio } from '../audio/AudioManager';
import { panFromOffset } from '../audio/PositionalSFX';
import { TimeScale } from '../util/TimeScale';
import { RGBSplitFilter } from 'pixi-filters';
import { Vignette } from '../fx/Vignette';
import { hpToIntensity } from '../fx/HpToIntensity';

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
  private essences = new Pool<Essence>(300, () => new Essence());
  private essenceTracker = new EssenceTracker();
  private husks = new Pool<Husk>(40, () => new Husk());
  private motes = new Pool<Mote>(80, () => new Mote());
  private splinters = new Pool<Splinter>(20, () => new Splinter());
  private effigies = new Pool<Effigy>(10, () => new Effigy());
  private echoes = new Pool<Echo>(8, () => new Echo());
  /** Single-instance boss. Null until 6:30 spawn trigger fires. */
  private boss: Boss | null = null;

  private projectileLayer = new Container();
  private enemyProjectileLayer = new Container();
  private essenceLayer = new Container();
  private enemyLayer = new Container();
  private bossLayer = new Container();
  private chromaFilter = new RGBSplitFilter();
  private vignette = new Vignette();
  private collisions = new CollisionSystem();
  private combat = new CombatSystem();
  private spawner = new SpawnSystem();
  /** Current ShotPlan — base for now; mutations transform this in M4.4+. */
  private currentPlan: ShotPlan = baseShotPlan();
  /** Mutations the player has picked up this run, in pick order. */
  private activeMutations: Mutation[] = [];
  /** Pool of mutations still available to offer. */
  private mutationDeck = new MutationDeck(ALL_MUTATIONS.map((m) => m.id));
  private sceneState: 'playing' | 'paused' | 'picking' | 'won' | 'dying' | 'dead' = 'playing';
  private enemiesKilled = 0;
  /** Counts down during the 'dying' state — at zero, transition to 'dead' + open overlay. */
  private dyingTimer = 0;
  private picker = new MutationPicker();
  private runComplete = new RunComplete();
  private deathOverlay = new DeathOverlay();
  private pauseOverlay = new PauseOverlay();
  private bossIndicator = new BossIndicator();
  private hud = new HUD();
  private baseX = 0;
  private baseY = 0;
  private runTime = 0;
  private onQuitToTitle: () => void;

  constructor(onQuitToTitle: () => void = () => {}) {
    this.onQuitToTitle = onQuitToTitle;
    this.crosshair = new Graphics()
      .moveTo(-8, 0).lineTo(8, 0)
      .moveTo(0, -8).lineTo(0, 8)
      .stroke({ color: 0xffe066, width: 2, alpha: 0.7 });
  }

  enter(): void {
    this.root.addChild(this.world);
    this.root.addChild(this.ui);

    this.world.filters = [this.chromaFilter];
    this.ui.addChild(this.vignette.container);

    // Paper-grain backdrop: tiles across a huge area so the player never sees an edge.
    // Low alpha keeps it subordinate to characters/projectiles.
    const BG_EXTENT = 10000;
    const bg = new TilingSprite({
      texture: Texture.from('/assets/art/raw/bg-paper.png'),
      width: BG_EXTENT,
      height: BG_EXTENT,
    });
    bg.position.set(-BG_EXTENT / 2, -BG_EXTENT / 2);
    bg.alpha = 0.4;
    this.world.addChild(bg);

    this.world.addChild(this.bossLayer);
    this.world.addChild(this.enemyLayer);
    this.world.addChild(this.player.view);
    this.world.addChild(this.projectileLayer);
    this.world.addChild(this.enemyProjectileLayer);
    this.world.addChild(this.essenceLayer);
    this.world.addChild(this.particles.container);
    this.world.addChild(this.damageNumbers.container);
    this.world.addChild(this.crosshair);

    this.ui.addChild(this.hud.container);
    this.ui.addChild(this.picker.container);
    this.ui.addChild(this.runComplete.container);
    this.ui.addChild(this.deathOverlay.container);
    this.ui.addChild(this.pauseOverlay.container);
    this.ui.addChild(this.bossIndicator.container);

    this.recenter();
    window.addEventListener('resize', () => this.recenter());

    // Audio registry. Files lazy-loaded by Howler on first play.
    // Filenames match assets/audio/sfx-sourcing.md (the curated Freesound list).
    Audio.register('cast', '/assets/audio/sfx/cast.wav', 'sfx');
    Audio.register('hit-light', '/assets/audio/sfx/hit-light.ogg', 'sfx');
    Audio.register('hit-heavy', '/assets/audio/sfx/hit-heavy.wav', 'sfx');
    Audio.register('enemy-death', '/assets/audio/sfx/enemy-death-small.flac', 'sfx');
    Audio.register('player-hurt', '/assets/audio/sfx/player-hurt.mp3', 'sfx');
    Audio.register('dodge', '/assets/audio/sfx/dodge.flac', 'sfx');
    Audio.register('essence-absorb', '/assets/audio/sfx/essence-absorb.wav', 'sfx');
    Audio.register('threshold-chime', '/assets/audio/sfx/threshold-chime.wav', 'sfx');
    Audio.register('mutation-offering-open', '/assets/audio/sfx/mutation-offering-open.wav', 'sfx');
    Audio.register('mutation-pick', '/assets/audio/sfx/mutation-pick.wav', 'sfx');
    Audio.register('boss-spawn', '/assets/audio/sfx/boss-spawn-rumble.wav', 'sfx');
    Audio.register('boss-phase-change', '/assets/audio/sfx/boss-phase-change.wav', 'sfx');
    Audio.register('boss-death', '/assets/audio/sfx/enemy-death-boss.flac', 'sfx');
    Audio.register('win', '/assets/audio/sfx/win-stinger.wav', 'sfx');
    Audio.register('lose', '/assets/audio/sfx/lose-descent.mp3', 'sfx');
    Audio.register('ui-hover', '/assets/audio/sfx/ui-hover.wav', 'sfx');
    Audio.register('ui-click', '/assets/audio/sfx/ui-click.ogg', 'sfx');
    Audio.register('step-1', '/assets/audio/sfx/footstep-1.wav', 'sfx');
    Audio.register('step-2', '/assets/audio/sfx/footstep-2.wav', 'sfx');
    Audio.register('step-3', '/assets/audio/sfx/footstep-3.wav', 'sfx');
    Audio.register('music-main', '/assets/audio/music/main-loop.mp3', 'music');
    Audio.play('music-main', { loop: true, volume: 1.0 });
  }

  private recenter(): void {
    this.baseX = window.innerWidth / 2;
    this.baseY = window.innerHeight / 2;
    this.hud.resize(window.innerWidth, window.innerHeight);
    this.picker.resize(window.innerWidth, window.innerHeight);
    this.deathOverlay.resize(window.innerWidth, window.innerHeight);
    this.pauseOverlay.resize(window.innerWidth, window.innerHeight);
    this.vignette.resize(window.innerWidth, window.innerHeight);
  }

  exit(): void {
    this.root.removeChildren();
  }

  private fireProjectile(): void {
    const playerScreen = new Vec2(this.baseX, this.baseY);
    const aim = Input.aimVector(playerScreen);
    const target = new Vec2(this.player.pos.x + aim.x * 1000, this.player.pos.y + aim.y * 1000);
    const result = this.player.primary.tryCast(this.player.pos, target, this.currentPlan);
    if (!result) return;
    Audio.play('cast', { volume: 0.6 });
    const cfg: ProjectileConfig = {
      radius: this.currentPlan.projectileRadius,
      color: this.currentPlan.color,
      pierce: this.currentPlan.pierce,
      homing: this.currentPlan.homing,
      splitOnHit: this.currentPlan.splitOnHit,
    };
    const { count, spreadAngle, damage, speed } = this.currentPlan;
    const baseAngle = Math.atan2(result.aim.y, result.aim.x);
    // For count==1, fire straight; for count>1, fan out spreadAngle total.
    for (let i = 0; i < count; i++) {
      const t = count === 1 ? 0 : i / (count - 1) - 0.5; // -0.5 .. +0.5
      const angle = baseAngle + t * spreadAngle;
      const dir = new Vec2(Math.cos(angle), Math.sin(angle));
      const p = this.projectiles.acquire();
      if (!p) return;
      p.fire(result.from, dir, speed, damage, cfg);
      if (!this.projectileLayer.children.includes(p.view)) {
        this.projectileLayer.addChild(p.view);
      }
    }
  }

  /** Spawn callback handed to SpawnSystem. */
  private onSpawn(type: EnemyType, pos: Vec2): void {
    switch (type) {
      case 'husk': {
        const h = this.husks.acquire();
        if (!h) return;
        h.spawn(pos);
        if (!this.enemyLayer.children.includes(h.view)) this.enemyLayer.addChild(h.view);
        return;
      }
      case 'mote': {
        // Motes spawn in clumps of 5 (swarm behavior is the Mote's identity, not SpawnSystem's).
        for (let i = 0; i < 5; i++) {
          const m = this.motes.acquire();
          if (!m) return;
          const angle = Math.random() * Math.PI * 2;
          const dist = 10 + Math.random() * 40;
          const at = new Vec2(pos.x + Math.cos(angle) * dist, pos.y + Math.sin(angle) * dist);
          m.spawn(at);
          if (!this.enemyLayer.children.includes(m.view)) this.enemyLayer.addChild(m.view);
        }
        return;
      }
      case 'echo': {
        const e = this.echoes.acquire();
        if (!e) return;
        e.spawn(pos);
        if (!this.enemyLayer.children.includes(e.view)) this.enemyLayer.addChild(e.view);
        return;
      }
      case 'splinter': {
        const s = this.splinters.acquire();
        if (!s) return;
        s.spawn(pos);
        if (!this.enemyLayer.children.includes(s.view)) this.enemyLayer.addChild(s.view);
        return;
      }
      case 'effigy': {
        const e = this.effigies.acquire();
        if (!e) return;
        e.spawn(pos);
        if (!this.enemyLayer.children.includes(e.view)) this.enemyLayer.addChild(e.view);
        return;
      }
    }
  }

  /** Spawn 2 Motes at a position (Splinter death callback). */
  private spawnMotesAt(pos: Vec2): void {
    for (let i = 0; i < 2; i++) {
      const m = this.motes.acquire();
      if (!m) break;
      const angle = Math.random() * Math.PI * 2;
      const dist = 10;
      m.spawn(new Vec2(pos.x + Math.cos(angle) * dist, pos.y + Math.sin(angle) * dist));
      if (!this.enemyLayer.children.includes(m.view)) this.enemyLayer.addChild(m.view);
    }
  }

  /** Spawn the boss at world origin. Called once when runTime crosses 6:30. */
  private spawnBoss(): void {
    if (this.boss !== null) return;
    const b = new Boss();
    b.spawn(new Vec2(0, 0));
    this.bossLayer.addChild(b.view);
    Audio.play('boss-spawn', { volume: 1.0 });
    this.boss = b;
  }

  /** Drop an essence at a position. Called from every enemy's onKill callback. */
  private dropEssence(pos: Vec2): void {
    const e = this.essences.acquire();
    if (!e) return;
    e.spawn(pos);
    if (!this.essenceLayer.children.includes(e.view)) {
      this.essenceLayer.addChild(e.view);
    }
  }

  /** Recompute currentPlan from the active mutation stack. Call after pick. */
  private recomposePlan(): void {
    this.currentPlan = composePlan(baseShotPlan(), this.activeMutations);
    if (this.activeMutations.length > 0) {
      this.currentPlan = {
        ...this.currentPlan,
        color: blendColors(this.activeMutations.map((m) => m.color)),
      };
    }
  }

  /** Apply a newly-picked mutation: store it, recompose the plan, remove from deck. */
  private applyMutation(m: Mutation): void {
    this.activeMutations.push(m);
    this.mutationDeck.take(m.id);
    this.recomposePlan();
  }

  /** Collect every active enemy across all pools — needed for the detonate hook. */
  private collectAllEnemies(): Enemy[] {
    const out: Enemy[] = [];
    this.husks.forEachActive((h) => out.push(h));
    this.motes.forEachActive((m) => out.push(m));
    this.splinters.forEachActive((s) => out.push(s));
    this.effigies.forEachActive((e) => out.push(e));
    this.echoes.forEachActive((e) => out.push(e));
    return out;
  }

  /** Spawn 3 mini-projectiles fanning outward from impact point at 40% damage. */
  private spawnSplitShards(at: Vec2, parentVelocity: Vec2, parentDamage: number, parentColor: number): void {
    const SHARD_COUNT = 3;
    const SHARD_SPREAD = 1.2; // radians total
    const SHARD_SPEED = 400;
    const SHARD_DAMAGE_FRACTION = 0.4;
    const SHARD_RADIUS = 4;
    const baseAngle = parentVelocity.len() === 0
      ? 0
      : Math.atan2(parentVelocity.y, parentVelocity.x);
    const cfg: ProjectileConfig = {
      radius: SHARD_RADIUS,
      color: parentColor,
      pierce: false,
      homing: false,
      splitOnHit: false, // shards don't recursively split
    };
    for (let i = 0; i < SHARD_COUNT; i++) {
      const t = i / (SHARD_COUNT - 1) - 0.5; // -0.5..+0.5
      const angle = baseAngle + t * SHARD_SPREAD;
      const dir = new Vec2(Math.cos(angle), Math.sin(angle));
      const p = this.projectiles.acquire();
      if (!p) return;
      p.fire(new Vec2(at.x, at.y), dir, SHARD_SPEED, parentDamage * SHARD_DAMAGE_FRACTION, cfg);
      if (!this.projectileLayer.children.includes(p.view)) {
        this.projectileLayer.addChild(p.view);
      }
    }
  }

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
    // For pierce tracking, we need stable enemy ids. Use a Map enemy → id.
    const enemyIds = new Map<T, number>();
    let nextId = 0;
    for (const e of active) enemyIds.set(e, nextId++);

    for (const [proj, enemy] of pairs) {
      if (!proj.active || enemy.health.isDead()) continue;
      const enemyRef = enemy;
      const damage = proj.damage;
      const projColor = proj.view.tint as number;
      const projVel = new Vec2(proj.velocity.x, proj.velocity.y);
      const projPos = new Vec2(proj.pos.x, proj.pos.y);

      if (proj.pierce) {
        const id = enemyIds.get(enemy)!;
        if (proj.piercedIds.has(id)) continue;
        proj.piercedIds.add(id);
      }

      this.combat.hit(enemy, damage, {
        onHit: () => {
          HitFlash.flash(enemyRef.view);
          Audio.play('hit-light', {
            volume: 0.5,
            pan: panFromOffset(enemyRef.pos.x, this.player.pos.x, window.innerWidth / 2),
          });
          this.damageNumbers.spawn(enemyRef.pos, damage, 0xffe066);
          // Fire on-hit hooks (lifesteal, etc.)
          const hitCtx: HitContext = {
            enemyPos: new Vec2(enemyRef.pos.x, enemyRef.pos.y),
            damage,
            player: this.player,
          };
          for (const m of this.activeMutations) {
            m.onProjectileHit?.(hitCtx);
          }
        },
        onKill: () => {
          this.particles.burst(enemyRef.pos, 18, killColor);
          this.shake.pulse(12);
          this.enemiesKilled++;
          Audio.play('enemy-death', {
            volume: 0.6,
            pan: panFromOffset(enemyRef.pos.x, this.player.pos.x, window.innerWidth / 2),
          });
          this.dropEssence(new Vec2(enemyRef.pos.x, enemyRef.pos.y));
          if (onAfterKill) onAfterKill(new Vec2(enemyRef.pos.x, enemyRef.pos.y));
          // Fire on-kill hooks (detonate, etc.). Capture enemies BEFORE despawn
          // so detonate sees the still-active world snapshot.
          const killCtx: KillContext = {
            enemyPos: new Vec2(enemyRef.pos.x, enemyRef.pos.y),
            damage,
            combat: this.combat,
            enemies: this.collectAllEnemies(),
          };
          enemyRef.despawn();
          pool.release(enemyRef);
          for (const m of this.activeMutations) {
            m.onProjectileKill?.(killCtx);
          }
        },
      });

      // Split: spawn shards at hit position regardless of pierce or kill state.
      if (proj.splitOnHit) {
        this.spawnSplitShards(projPos, projVel, damage, projColor);
      }

      // Pierce: keep flying. Otherwise expire on first hit.
      if (!proj.pierce) {
        proj.expire();
        this.projectiles.release(proj);
      }
    }
  }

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
        Audio.play('hit-heavy', { volume: 0.8 });
        Audio.triggerDuck(0.2, 0.4);
      }
      proj.expire();
      this.enemyProjectiles.release(proj);
    }
  }

  /** Player projectiles vs. the boss. Single-target version of handleProjectileHits. */
  private handleProjectileHitsOnBoss(projectiles: Projectile[]): void {
    if (!this.boss || !this.boss.active || this.boss.health.isDead()) return;
    const boss = this.boss;
    const pairs = this.collisions.pairs(projectiles, [boss]);
    for (const [proj] of pairs) {
      if (!proj.active) continue;
      const damage = proj.damage;
      const projColor = proj.view.tint as number;
      const projVel = new Vec2(proj.velocity.x, proj.velocity.y);
      const projPos = new Vec2(proj.pos.x, proj.pos.y);

      if (proj.pierce) {
        // Boss has a fixed id (0); reuse piercedIds to prevent double-hit per shot.
        if (proj.piercedIds.has(0)) continue;
        proj.piercedIds.add(0);
      }

      this.combat.hit(boss, damage, {
        onHit: () => {
          HitFlash.flash(boss.view);
          this.damageNumbers.spawn(boss.pos, damage, 0xffe066);
          const hitCtx: HitContext = {
            enemyPos: new Vec2(boss.pos.x, boss.pos.y),
            damage,
            player: this.player,
          };
          for (const m of this.activeMutations) {
            m.onProjectileHit?.(hitCtx);
          }
        },
        onKill: () => {
          this.particles.burst(boss.pos, 40, 0x40103f);
          this.shake.pulse(30);
          boss.despawn();
          Audio.play('boss-death', { volume: 1.0 });
          this.sceneState = 'won';
        },
      });

      if (proj.splitOnHit) {
        this.spawnSplitShards(projPos, projVel, damage, projColor);
      }

      if (!proj.pierce) {
        proj.expire();
        this.projectiles.release(proj);
      }
    }
  }

  /** Boss melee — treat overlap as contact damage like other Enemy types. */
  private handleBossHitsOnPlayer(): void {
    if (!this.boss || !this.boss.active || this.boss.health.isDead()) return;
    const pairs = this.collisions.pairs([this.boss], [this.player]);
    for (const [boss, player] of pairs) {
      if (player.damage(boss.contactDamage)) {
        this.shake.pulse(8);
        Audio.play('hit-heavy', { volume: 0.8 });
        Audio.triggerDuck(0.2, 0.4);
      }
    }
  }

  /** For each essence overlapping the player: absorb it. */
  private handleEssenceAbsorption(): void {
    const active: Essence[] = [];
    this.essences.forEachActive((e) => active.push(e));
    if (active.length === 0) return;
    const pairs = this.collisions.pairs(active, [this.player]);
    for (const [essence] of pairs) {
      if (!essence.active) continue;
      const triggered = this.essenceTracker.absorb();
      this.particles.burst(essence.pos, 4, 0xc0a0ff);
      essence.despawn();
      this.essences.release(essence);
      Audio.play('essence-absorb', { volume: 0.4 });
      if (triggered && !this.mutationDeck.isEmpty()) {
        Audio.play('threshold-chime', { volume: 0.7 });
        this.openPicker();
      }
    }
  }

  private openPicker(): void {
    const ids = this.mutationDeck.draw(3);
    if (ids.length === 0) return;
    this.picker.open(ids, window.innerWidth, window.innerHeight);
    Audio.play('mutation-offering-open', { volume: 0.6 });
    this.sceneState = 'picking';
  }

  /**
   * Full in-place scene reset for the Play Again button. Despawns all pooled
   * entities, clears mutations, resets sub-systems, and starts a fresh run.
   */
  reset(): void {
    // Despawn all active pool items.
    this.projectiles.forEachActive((p) => {
      p.expire();
      this.projectiles.release(p);
    });
    this.enemyProjectiles.forEachActive((p) => {
      p.expire();
      this.enemyProjectiles.release(p);
    });
    this.husks.forEachActive((e) => {
      e.despawn();
      this.husks.release(e);
    });
    this.motes.forEachActive((e) => {
      e.despawn();
      this.motes.release(e);
    });
    this.splinters.forEachActive((e) => {
      e.despawn();
      this.splinters.release(e);
    });
    this.effigies.forEachActive((e) => {
      e.despawn();
      this.effigies.release(e);
    });
    this.echoes.forEachActive((e) => {
      e.despawn();
      this.echoes.release(e);
    });
    this.essences.forEachActive((e) => {
      e.despawn();
      this.essences.release(e);
    });

    // Boss.
    if (this.boss) {
      this.boss.despawn();
      if (this.bossLayer.children.includes(this.boss.view)) {
        this.bossLayer.removeChild(this.boss.view);
      }
      this.boss = null;
    }

    // Player.
    this.player.pos = new Vec2(0, 0);
    this.player.prevPos = new Vec2(0, 0);
    this.player.health = new Health(100);

    // Sub-systems.
    this.essenceTracker = new EssenceTracker();
    this.mutationDeck = new MutationDeck(ALL_MUTATIONS.map((m) => m.id));
    this.activeMutations = [];
    this.currentPlan = baseShotPlan();
    this.spawner.reset();
    this.runTime = 0;
    this.enemiesKilled = 0;
    this.dyingTimer = 0;
    TimeScale.reset();
    this.chromaFilter.red = { x: 0, y: 0 };
    this.chromaFilter.green = { x: 0, y: 0 };
    this.vignette.setIntensity(0);

    // Overlays.
    this.picker.close();
    this.runComplete.close();
    this.deathOverlay.close();
    this.pauseOverlay.close();
    Audio.setDuckFactor(1);
    this.sceneState = 'playing';
  }

  update(dt: number): void {
    // Esc toggles pause from the playing state. While paused, freeze update entirely.
    if (this.sceneState === 'playing' && Input.wasPressed('Escape')) {
      this.sceneState = 'paused';
      this.pauseOverlay.open(window.innerWidth, window.innerHeight);
      Audio.setDuckFactor(0.25);
      return;
    }
    if (this.sceneState === 'paused') {
      if (Input.wasPressed('Escape')) {
        this.sceneState = 'playing';
        this.pauseOverlay.close();
        Audio.setDuckFactor(1);
        return;
      }
      if (Input.wasPressed('Mouse0')) {
        const m = Input.mousePos();
        const action = this.pauseOverlay.hitTest(m.x, m.y);
        if (action === 'resume') {
          this.sceneState = 'playing';
          this.pauseOverlay.close();
          Audio.setDuckFactor(1);
          Audio.play('ui-click', { volume: 0.5 });
        } else if (action === 'restart') {
          Audio.play('ui-click', { volume: 0.5 });
          Audio.setDuckFactor(1);
          this.reset();
        } else if (action === 'quit') {
          Audio.play('ui-click', { volume: 0.5 });
          Audio.setDuckFactor(1);
          this.onQuitToTitle();
        }
      }
      return; // freeze entire update while paused
    }

    // Player just died this frame — enter 'dying' (250ms of slow-mo, world keeps
    // simulating) before opening the death overlay.
    if (this.player.health.isDead() && this.sceneState !== 'dying' && this.sceneState !== 'dead') {
      this.sceneState = 'dying';
      this.dyingTimer = 0.25;
      TimeScale.pulse(0.3, 0.25);
    }

    if (this.sceneState === 'dying') {
      this.dyingTimer -= dt;
      if (this.dyingTimer <= 0) {
        this.sceneState = 'dead';
        this.deathOverlay.open(window.innerWidth, window.innerHeight);
        Audio.play('lose', { volume: 0.8 });
      }
      // Fall through — world keeps simulating in slow-mo during the 250ms window.
    }

    if (this.sceneState === 'dead') {
      this.shake.update(dt);
      this.particles.update(dt);
      this.damageNumbers.update(dt);
      HitFlash.update(dt);
      if (this.deathOverlay.update()) {
        Audio.play('ui-click', { volume: 0.5 });
        this.reset();
      }
      return;
    }

    if (this.sceneState === 'picking') {
      const pickedId = this.picker.update();
      if (pickedId) {
        const m = ALL_MUTATIONS.find((x) => x.id === pickedId)!;
        this.applyMutation(m);
        Audio.play('mutation-pick', { volume: 0.7 });
        this.picker.close();
        this.sceneState = 'playing';
      }
      return; // freeze gameplay while picker is open
    }

    if (this.sceneState === 'won') {
      if (!this.runComplete.container.visible) {
        this.runComplete.open(
          this.runTime,
          this.enemiesKilled,
          this.activeMutations.map((m) => m.color),
          window.innerWidth,
          window.innerHeight,
        );
        Audio.play('win', { volume: 0.8 });
      }
      if (this.runComplete.update()) {
        Audio.play('ui-click', { volume: 0.5 });
        this.reset();
      }
      return;
    }

    this.runTime += dt;

    if (this.runTime >= 390 && this.boss === null) {
      this.spawnBoss();
    }

    this.player.update(dt);
    this.shake.update(dt);
    this.particles.update(dt);
    this.damageNumbers.update(dt);
    HitFlash.update(dt);
    Audio.tickDuck(dt);

    if (Input.isDown('Mouse0') || Gamepad.state().rightTrigger) this.fireProjectile();

    // Spawn director — replaces all debug spawn keys.
    this.spawner.update(dt, {
      time: this.runTime,
      playerPos: this.player.pos,
      viewportRadius: 0.5 * Math.hypot(window.innerWidth, window.innerHeight),
      spawn: (type, pos) => this.onSpawn(type, pos),
    });

    // Update projectiles
    this.projectiles.forEachActive((p) => {
      if (p.homing) {
        // Find nearest enemy across all pools.
        let nearestPos: Vec2 | null = null;
        let nearestDist2 = Infinity;
        for (const e of this.collectAllEnemies()) {
          const dx = e.pos.x - p.pos.x;
          const dy = e.pos.y - p.pos.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < nearestDist2) {
            nearestDist2 = d2;
            nearestPos = e.pos;
          }
        }
        p.applyHoming(dt, nearestPos);
      }
      if (!p.update(dt)) this.projectiles.release(p);
    });
    this.enemyProjectiles.forEachActive((p) => {
      if (!p.update(dt)) this.enemyProjectiles.release(p);
    });
    this.essences.forEachActive((e) => {
      if (!e.update(dt, this.player.pos)) this.essences.release(e);
    });

    // Update enemies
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

    if (this.boss && this.boss.active) {
      this.boss.update(dt, this.player.pos);
      // Dispatch boss fire requests as EnemyProjectiles.
      for (const req of this.boss.fireRequests) {
        const p = this.enemyProjectiles.acquire();
        if (!p) break;
        p.fire(req.from, req.direction, req.speed, req.damage);
        if (!this.enemyProjectileLayer.children.includes(p.view)) {
          this.enemyProjectileLayer.addChild(p.view);
        }
      }
      // Dispatch boss summon requests by spawning Husks at random angles, 800px from player.
      for (let i = 0; i < this.boss.summonRequests; i++) {
        const angle = Math.random() * Math.PI * 2;
        const dist = 800;
        const at = new Vec2(
          this.player.pos.x + Math.cos(angle) * dist,
          this.player.pos.y + Math.sin(angle) * dist,
        );
        this.onSpawn('husk', at);
      }
      if (this.boss.phaseChangedThisTick) {
        TimeScale.pulse(0.3, 0.25);
        Audio.play('boss-phase-change', { volume: 1.0 });
        Audio.triggerDuck(0.2, 0.4);
        this.shake.pulse(15);
      }
    }

    // Build active projectile list once per frame.
    const activeProjectiles: Projectile[] = [];
    this.projectiles.forEachActive((p) => activeProjectiles.push(p));

    // Projectile vs enemies
    this.handleProjectileHits(this.husks, 0xc04060, activeProjectiles);
    this.handleProjectileHits(this.motes, 0xff8888, activeProjectiles);
    this.handleProjectileHits(this.splinters, 0xc060c0, activeProjectiles, (pos) => this.spawnMotesAt(pos));
    this.handleProjectileHits(this.effigies, 0x804040, activeProjectiles);
    this.handleProjectileHits(this.echoes, 0xff6060, activeProjectiles);

    // Enemy melee vs player
    this.handleEnemyHitsOnPlayer(this.husks);
    this.handleEnemyHitsOnPlayer(this.motes);
    this.handleEnemyHitsOnPlayer(this.splinters);
    this.handleEnemyHitsOnPlayer(this.effigies);

    // Enemy projectiles vs player
    this.handleEnemyProjectileHitsOnPlayer();
    this.handleProjectileHitsOnBoss(activeProjectiles);
    this.handleBossHitsOnPlayer();
    this.handleEssenceAbsorption();

    // HP-driven FX: chromatic aberration on world + vignette on UI.
    const fxIntensity = hpToIntensity(this.player.health.fraction());
    const px = fxIntensity * 6;
    this.chromaFilter.red = { x: px, y: 0 };
    this.chromaFilter.green = { x: -px * 0.5, y: 0 };
    this.vignette.setIntensity(fxIntensity);

    // HUD
    this.hud.setHpFraction(this.player.health.fraction());
    this.hud.setRunTime(this.runTime);
    this.hud.setCastCooldown(this.player.primary.cooldownFraction(this.currentPlan.cooldown));
    this.hud.setEssenceProgress(this.essenceTracker.getCount(), this.essenceTracker.threshold);
    this.hud.setActiveMutations(this.activeMutations.map((m) => m.color));
    this.hud.setBossHp(this.boss && this.boss.active && !this.boss.health.isDead() ? this.boss.health.fraction() : null);
    const controller = Gamepad.controllerType();
    let castPrompt = 'LMB';
    if (controller !== 'none' && Input.gamepadActive()) {
      if (controller === 'xbox') castPrompt = 'A';
      else if (controller === 'ps') castPrompt = 'X';
      else castPrompt = 'BTN';
    }
    this.hud.setCastPrompt(castPrompt);

    // Debug FX keys retained (handy for testing without combat)
    if (Input.wasPressed('KeyJ')) this.shake.pulse(20);
    if (Input.wasPressed('KeyK')) this.particles.burst(new Vec2(0, 0), 25);
  }

  render(alpha: number): void {
    this.player.render(alpha);
    this.projectiles.forEachActive((p) => p.render(alpha));
    this.enemyProjectiles.forEachActive((p) => p.render(alpha));
    this.essences.forEachActive((e) => e.render(alpha));
    this.husks.forEachActive((h) => h.render(alpha));
    this.motes.forEachActive((m) => m.render(alpha));
    this.splinters.forEachActive((s) => s.render(alpha));
    this.effigies.forEachActive((e) => e.render(alpha));
    this.echoes.forEachActive((e) => e.render(alpha));
    if (this.boss) this.boss.render(alpha);

    const o = this.shake.currentOffset();
    // Camera follow: keep the interpolated player visually centered on screen.
    const camX = this.baseX - this.player.view.position.x + o.x;
    const camY = this.baseY - this.player.view.position.y + o.y;
    this.world.position.set(camX, camY);

    if (Input.gamepadActive()) {
      const playerScreen = new Vec2(this.baseX, this.baseY);
      const aim = Input.aimVector(playerScreen);
      const CROSSHAIR_DIST = 80;
      this.crosshair.position.set(
        this.baseX + aim.x * CROSSHAIR_DIST - camX,
        this.baseY + aim.y * CROSSHAIR_DIST - camY,
      );
    } else {
      const m = Input.mousePos();
      this.crosshair.position.set(m.x - camX, m.y - camY);
    }

    // Off-screen boss indicator: only visible when boss is active and off-screen.
    const bossPos = this.boss && this.boss.active ? this.boss.pos : null;
    this.bossIndicator.update(bossPos, this.player.pos, window.innerWidth, window.innerHeight);
  }
}
