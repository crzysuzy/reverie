import { Container, Graphics, Text } from 'pixi.js';

const BTN_WIDTH = 240;
const BTN_HEIGHT = 52;
const BTN_GAP = 16;
const BTN_RADIUS = 8;
const TITLE_OFFSET_Y = -160;
const COLOR_BONE = 0xf0e8d8;
const COLOR_PALE_YELLOW = 0xf4d878;
const COLOR_INK = 0x1a0e26;

export type PauseAction = 'resume' | 'restart' | 'quit';

interface ButtonInst {
  key: PauseAction;
  label: string;
  rect: { x: number; y: number; w: number; h: number };
  graphics: Graphics;
  text: Text;
}

/**
 * In-game pause overlay. Dim + title + 3 buttons (Resume / Restart / Quit to Title).
 * Owner (GameScene) drives open/close and reads `hitTest(mouseX, mouseY)` on click.
 */
export class PauseOverlay {
  readonly container = new Container();
  private dim: Graphics;
  private titleText: Text;
  private buttons: ButtonInst[] = [];

  constructor() {
    this.dim = new Graphics();
    this.titleText = new Text({
      text: 'PAUSED',
      style: {
        fill: COLOR_BONE,
        fontSize: 56,
        fontFamily: 'Arial',
        fontWeight: 'bold',
        letterSpacing: 8,
      },
    });
    this.titleText.anchor.set(0.5);

    this.buttons = (['resume', 'restart', 'quit'] as const).map((key) => ({
      key,
      label: key === 'resume' ? 'RESUME' : key === 'restart' ? 'RESTART' : 'QUIT TO TITLE',
      rect: { x: 0, y: 0, w: BTN_WIDTH, h: BTN_HEIGHT },
      graphics: new Graphics(),
      text: new Text({
        text: '',
        style: { fill: COLOR_INK, fontSize: 20, fontFamily: 'Arial', fontWeight: 'bold', letterSpacing: 3 },
      }),
    }));
    for (const b of this.buttons) {
      b.text.text = b.label;
      b.text.anchor.set(0.5);
    }

    this.container.addChild(this.dim, this.titleText);
    for (const b of this.buttons) this.container.addChild(b.graphics, b.text);
    this.container.visible = false;
  }

  open(viewportWidth: number, viewportHeight: number): void {
    this.container.visible = true;

    this.dim.clear();
    this.dim.rect(0, 0, viewportWidth, viewportHeight).fill({ color: 0x000000, alpha: 0.65 });

    const cx = viewportWidth / 2;
    const cy = viewportHeight / 2;
    this.titleText.position.set(cx, cy + TITLE_OFFSET_Y);

    const totalH = BTN_HEIGHT * this.buttons.length + BTN_GAP * (this.buttons.length - 1);
    const startY = cy - totalH / 2 + 40;
    for (let i = 0; i < this.buttons.length; i++) {
      const b = this.buttons[i]!;
      const x = cx - BTN_WIDTH / 2;
      const y = startY + i * (BTN_HEIGHT + BTN_GAP);
      b.rect = { x, y, w: BTN_WIDTH, h: BTN_HEIGHT };
      b.graphics.clear();
      b.graphics.roundRect(x, y, BTN_WIDTH, BTN_HEIGHT, BTN_RADIUS).fill({ color: COLOR_PALE_YELLOW });
      b.text.position.set(x + BTN_WIDTH / 2, y + BTN_HEIGHT / 2);
    }
  }

  close(): void {
    this.container.visible = false;
  }

  isOpen(): boolean {
    return this.container.visible;
  }

  hitTest(mx: number, my: number): PauseAction | null {
    if (!this.container.visible) return null;
    for (const b of this.buttons) {
      const r = b.rect;
      if (mx >= r.x && mx <= r.x + r.w && my >= r.y && my <= r.y + r.h) return b.key;
    }
    return null;
  }

  /** Test helper. */
  getButtonRect(key: PauseAction): { x: number; y: number; w: number; h: number } {
    const b = this.buttons.find((x) => x.key === key)!;
    return b.rect;
  }

  resize(width: number, height: number): void {
    if (!this.container.visible) return;
    this.open(width, height);
  }
}
