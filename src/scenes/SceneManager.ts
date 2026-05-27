import { Container } from 'pixi.js';
import { Scene } from './Scene';
import { FadeOverlay } from '../ui/FadeOverlay';

/**
 * Owns the active scene. `setInitial` mounts the first scene on cold start;
 * `transition` swaps to a new scene with a 200ms fade-out / fade-in via a
 * black FadeOverlay that lives at the host level (above all scene roots).
 * Update/render delegate to the current scene.
 */
export class SceneManager {
  current: Scene | null = null;
  private fade: FadeOverlay;
  private transitioning = false;

  constructor(private host: Container) {
    this.fade = new FadeOverlay();
  }

  async setInitial(scene: Scene): Promise<void> {
    this.current = scene;
    this.host.addChild(scene.root);
    await scene.enter();
    this.ensureFadeOnTop();
  }

  async transition(next: Scene): Promise<void> {
    if (this.transitioning) return;
    this.transitioning = true;
    this.ensureFadeOnTop();
    await this.fade.fadeOut();
    if (this.current) {
      this.current.exit();
      this.host.removeChild(this.current.root);
    }
    this.current = next;
    this.host.addChild(next.root);
    this.ensureFadeOnTop(); // re-promote above the new scene root
    await next.enter();
    await this.fade.fadeIn();
    this.transitioning = false;
  }

  private ensureFadeOnTop(): void {
    if (this.host.children.includes(this.fade.container)) {
      this.host.removeChild(this.fade.container);
    }
    this.host.addChild(this.fade.container);
  }

  update(dt: number): void {
    this.current?.update(dt);
  }

  render(alpha: number): void {
    this.current?.render(alpha);
  }

  onResize(width: number, height: number): void {
    this.current?.onResize?.(width, height);
    this.fade.resize(width, height);
  }
}
