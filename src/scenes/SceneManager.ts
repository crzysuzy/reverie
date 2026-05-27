import { Container } from 'pixi.js';
import { Scene } from './Scene';

/**
 * Owns the active scene. `setInitial` mounts the first scene on cold start;
 * `transition` swaps to a new scene (exit old, enter new). Update/render
 * delegate to the current scene. Fade transitions wired in M8.4.
 */
export class SceneManager {
  current: Scene | null = null;

  constructor(private host: Container) {}

  async setInitial(scene: Scene): Promise<void> {
    this.current = scene;
    this.host.addChild(scene.root);
    await scene.enter();
  }

  async transition(next: Scene): Promise<void> {
    if (this.current) {
      this.current.exit();
      this.host.removeChild(this.current.root);
    }
    this.current = next;
    this.host.addChild(next.root);
    await next.enter();
  }

  update(dt: number): void {
    this.current?.update(dt);
  }

  render(alpha: number): void {
    this.current?.render(alpha);
  }

  onResize(width: number, height: number): void {
    this.current?.onResize?.(width, height);
  }
}
