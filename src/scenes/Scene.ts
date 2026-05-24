import { Container } from 'pixi.js';

export interface Scene {
  readonly root: Container;
  enter(): void | Promise<void>;
  exit(): void;
  update(dt: number): void;
  render(alpha: number): void;
}
