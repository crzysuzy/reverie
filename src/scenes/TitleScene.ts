import { Container, Graphics, Sprite, Text } from 'pixi.js';
import { Scene } from './Scene';
import { Input } from '../input/Input';
import { TitleBackground } from '../ui/TitleBackground';

const TITLE_FONT_SIZE = 96;
const TAGLINE_FONT_SIZE = 22;
const BTN_WIDTH = 240;
const BTN_HEIGHT = 64;
const BTN_RADIUS = 8;
const SILHOUETTE_HEIGHT = 360;
const COLOR_BONE = 0xf0e8d8;
const COLOR_PALE_YELLOW = 0xf4d878;
const COLOR_INK = 0x1a0e26;

export class TitleScene implements Scene {
  readonly root = new Container();
  private bg!: TitleBackground;
  private silhouette!: Sprite;
  private titleText!: Text;
  private taglineText!: Text;
  private btn!: Graphics;
  private btnLabel!: Text;
  private btnPos = { x: 0, y: 0, w: BTN_WIDTH, h: BTN_HEIGHT };
  private onBegin: () => void;
  private viewportWidth = window.innerWidth;
  private viewportHeight = window.innerHeight;
  private clicked = false;

  constructor(onBegin: () => void) {
    this.onBegin = onBegin;
  }

  enter(): void {
    this.bg = new TitleBackground(this.viewportWidth, this.viewportHeight);
    this.root.addChild(this.bg.container);

    this.silhouette = Sprite.from('/assets/art/raw/player.png');
    this.silhouette.anchor.set(0.5, 0.5);
    this.silhouette.height = SILHOUETTE_HEIGHT;
    this.silhouette.scale.x = this.silhouette.scale.y;
    this.silhouette.alpha = 0.5;
    this.root.addChild(this.silhouette);

    this.titleText = new Text({
      text: 'REVERIE',
      style: {
        fill: COLOR_BONE,
        fontSize: TITLE_FONT_SIZE,
        fontFamily: 'Arial',
        fontWeight: 'bold',
        letterSpacing: 12,
      },
    });
    this.titleText.anchor.set(0.5);
    this.root.addChild(this.titleText);

    this.taglineText = new Text({
      text: 'a wound that dreams',
      style: {
        fill: COLOR_BONE,
        fontSize: TAGLINE_FONT_SIZE,
        fontFamily: 'Arial',
        fontStyle: 'italic',
        letterSpacing: 3,
      },
    });
    this.taglineText.anchor.set(0.5);
    this.taglineText.alpha = 0.85;
    this.root.addChild(this.taglineText);

    this.btn = new Graphics();
    this.btnLabel = new Text({
      text: 'BEGIN',
      style: {
        fill: COLOR_INK,
        fontSize: 24,
        fontFamily: 'Arial',
        fontWeight: 'bold',
        letterSpacing: 4,
      },
    });
    this.btnLabel.anchor.set(0.5);
    this.root.addChild(this.btn, this.btnLabel);

    this.layout();
  }

  private layout(): void {
    const w = this.viewportWidth;
    const h = this.viewportHeight;
    const cx = w / 2;

    // Vertical layout: title (~25% from top), silhouette behind (centered),
    // tagline below title, button at ~75% from top.
    this.silhouette.position.set(cx, h * 0.5);
    this.titleText.position.set(cx, h * 0.28);
    this.taglineText.position.set(cx, h * 0.28 + TITLE_FONT_SIZE * 0.75);

    const btnX = cx - BTN_WIDTH / 2;
    const btnY = h * 0.78;
    this.btnPos = { x: btnX, y: btnY, w: BTN_WIDTH, h: BTN_HEIGHT };
    this.btn.clear();
    this.btn.roundRect(btnX, btnY, BTN_WIDTH, BTN_HEIGHT, BTN_RADIUS).fill({ color: COLOR_PALE_YELLOW });
    this.btnLabel.position.set(btnX + BTN_WIDTH / 2, btnY + BTN_HEIGHT / 2);
  }

  exit(): void {
    this.root.removeChildren();
  }

  update(dt: number): void {
    this.bg.update(dt);
    if (this.clicked) return;
    if (Input.wasPressed('Mouse0')) {
      const m = Input.mousePos();
      const inside =
        m.x >= this.btnPos.x &&
        m.x <= this.btnPos.x + this.btnPos.w &&
        m.y >= this.btnPos.y &&
        m.y <= this.btnPos.y + this.btnPos.h;
      if (inside) {
        this.clicked = true;
        this.onBegin();
      }
    }
  }

  render(): void {}

  onResize(width: number, height: number): void {
    this.viewportWidth = width;
    this.viewportHeight = height;
    this.bg.resize(width, height);
    this.layout();
  }
}
