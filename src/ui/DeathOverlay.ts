import { Container, Graphics, Text } from 'pixi.js';
import { Input } from '../input/Input';

const BTN_WIDTH = 220;
const BTN_HEIGHT = 56;
const BTN_RADIUS = 8;
const TITLE_OFFSET_Y = -80;

/**
 * Death-screen overlay. Shown when the player dies. `update()` returns true
 * exactly once — on the frame the Play Again button is clicked.
 */
export class DeathOverlay {
  readonly container = new Container();
  private dim: Graphics;
  private titleText: Text;
  private btn: Graphics;
  private btnLabel: Text;
  private btnPos = { x: 0, y: 0 };

  constructor() {
    this.dim = new Graphics();
    this.titleText = new Text({
      text: 'YOU DIED',
      style: { fill: 0xc02040, fontSize: 48, fontFamily: 'Arial', fontWeight: 'bold', letterSpacing: 6 },
    });
    this.titleText.anchor.set(0.5);

    this.btn = new Graphics();
    this.btnLabel = new Text({
      text: 'PLAY AGAIN',
      style: { fill: 0xffffff, fontSize: 20, fontFamily: 'Arial', fontWeight: 'bold', letterSpacing: 2 },
    });
    this.btnLabel.anchor.set(0.5);

    this.container.addChild(this.dim, this.titleText, this.btn, this.btnLabel);
    this.container.visible = false;
  }

  open(viewportWidth: number, viewportHeight: number): void {
    this.container.visible = true;

    this.dim.clear();
    this.dim.rect(0, 0, viewportWidth, viewportHeight).fill({ color: 0x000000, alpha: 0.6 });

    const cx = viewportWidth / 2;
    const cy = viewportHeight / 2;
    this.titleText.position.set(cx, cy + TITLE_OFFSET_Y);

    const btnX = cx - BTN_WIDTH / 2;
    const btnY = cy + 20;
    this.btnPos = { x: btnX, y: btnY };
    this.btn.clear();
    this.btn.roundRect(btnX, btnY, BTN_WIDTH, BTN_HEIGHT, BTN_RADIUS).fill({ color: 0xc02040 });
    this.btnLabel.position.set(btnX + BTN_WIDTH / 2, btnY + BTN_HEIGHT / 2);
  }

  close(): void {
    this.container.visible = false;
  }

  update(): boolean {
    if (!this.container.visible) return false;
    if (!Input.wasPressed('Mouse0')) return false;
    const m = Input.mousePos();
    return (
      m.x >= this.btnPos.x &&
      m.x <= this.btnPos.x + BTN_WIDTH &&
      m.y >= this.btnPos.y &&
      m.y <= this.btnPos.y + BTN_HEIGHT
    );
  }

  resize(width: number, height: number): void {
    if (!this.container.visible) return;
    this.open(width, height);
  }
}
