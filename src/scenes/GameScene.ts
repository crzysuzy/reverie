import { Container } from 'pixi.js';
import { Scene } from './Scene';
import { Player } from '../entities/Player';

export class GameScene implements Scene {
  readonly root = new Container();
  private player = new Player();

  enter(): void {
    this.root.addChild(this.player.view);
    // center player on screen by translating the root
    this.root.position.set(window.innerWidth / 2, window.innerHeight / 2);
    window.addEventListener('resize', () => {
      this.root.position.set(window.innerWidth / 2, window.innerHeight / 2);
    });
  }

  exit(): void {
    this.root.removeChildren();
  }

  update(dt: number): void {
    this.player.update(dt);
  }

  render(alpha: number): void {
    this.player.render(alpha);
  }
}
