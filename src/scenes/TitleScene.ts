import { Container, Graphics, Text } from 'pixi.js';
import { Scene } from './Scene';
import { Input } from '../input/Input';

export class TitleScene implements Scene {
  readonly root = new Container();
  private onBegin: () => void;

  constructor(onBegin: () => void) {
    this.onBegin = onBegin;
  }

  enter(): void {
    // Placeholder: simple "Press any key to start" text until M8.2 fills this in.
    const dim = new Graphics()
      .rect(0, 0, window.innerWidth, window.innerHeight)
      .fill({ color: 0x0a0612 });
    const label = new Text({
      text: 'REVERIE — press LMB to begin',
      style: { fill: 0xf0e8d8, fontSize: 36, fontFamily: 'Arial' },
    });
    label.anchor.set(0.5);
    label.position.set(window.innerWidth / 2, window.innerHeight / 2);
    this.root.addChild(dim, label);
  }

  exit(): void {
    this.root.removeChildren();
  }

  update(): void {
    if (Input.wasPressed('Mouse0')) this.onBegin();
  }

  render(): void {}
}
