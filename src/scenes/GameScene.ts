import { Container, Graphics } from 'pixi.js';
import { Scene } from './Scene';
import { Player } from '../entities/Player';
import { ScreenShake } from '../fx/ScreenShake';
import { ParticleSystem } from '../fx/Particles';
import { HitFlash } from '../fx/HitFlash';
import { Input } from '../input/Input';
import { Vec2 } from '../util/Vec2';

export class GameScene implements Scene {
  readonly root = new Container();
  private player = new Player();
  private shake = new ScreenShake();
  private particles = new ParticleSystem(300);
  private debugEnemy: Graphics;
  private crosshair: Graphics;
  private baseX = 0;
  private baseY = 0;

  constructor() {
    // Paint as white geometry so HitFlash's tint=white actually shows.
    // Apply the pink "enemy" color via tint so it can be overridden by HitFlash.
    this.debugEnemy = new Graphics().circle(0, 0, 20).fill(0xffffff);
    this.debugEnemy.tint = 0xc04060;
    this.debugEnemy.position.set(120, 0);
    this.crosshair = new Graphics()
      .moveTo(-8, 0).lineTo(8, 0)
      .moveTo(0, -8).lineTo(0, 8)
      .stroke({ color: 0xffe066, width: 2, alpha: 0.7 });
  }

  enter(): void {
    this.root.addChild(this.debugEnemy);
    this.root.addChild(this.player.view);
    this.root.addChild(this.particles.container);
    this.root.addChild(this.crosshair);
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

  update(dt: number): void {
    this.player.update(dt);
    this.shake.update(dt);
    this.particles.update(dt);
    HitFlash.update(dt);

    if (Input.wasPressed('KeyJ')) this.shake.pulse(20);
    if (Input.wasPressed('KeyK')) this.particles.burst(new Vec2(0, 0), 25);
    if (Input.wasPressed('KeyL')) HitFlash.flash(this.debugEnemy);
  }

  render(alpha: number): void {
    this.player.render(alpha);
    const o = this.shake.currentOffset();
    this.root.position.set(this.baseX + o.x, this.baseY + o.y);
    // Crosshair lives in world coords (sibling of player). Convert screen→world
    // using the unshaken base so the crosshair doesn't wobble during shake.
    const m = Input.mousePos();
    this.crosshair.position.set(m.x - this.baseX, m.y - this.baseY);
  }
}
