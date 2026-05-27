import { Container } from 'pixi.js';

export interface Scene {
  readonly root: Container;
  enter(): void | Promise<void>;
  exit(): void;
  update(dt: number): void;
  render(alpha: number): void;
  /** Optional viewport resize hook — manager broadcasts on window resize. */
  onResize?(width: number, height: number): void;
}
