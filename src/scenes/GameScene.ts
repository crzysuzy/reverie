import { Container } from 'pixi.js';
import { Scene } from './Scene';
import { Player } from '../entities/Player';
import { ScreenShake } from '../fx/ScreenShake';
import { Input } from '../input/Input';

export class GameScene implements Scene {
  readonly root = new Container();
  private player = new Player();
  private shake = new ScreenShake();
  private baseX = 0;
  private baseY = 0;

  enter(): void {
    this.root.addChild(this.player.view);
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
    // DEBUG: press J to trigger shake
    if (Input.wasPressed('KeyJ')) this.shake.pulse(20);
  }

  render(alpha: number): void {
    this.player.render(alpha);
    const o = this.shake.currentOffset();
    this.root.position.set(this.baseX + o.x, this.baseY + o.y);
  }
}
