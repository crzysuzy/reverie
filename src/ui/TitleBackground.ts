import { Container, Sprite, TilingSprite, Texture } from 'pixi.js';

const ESSENCE_COUNT = 30;
const ESSENCE_DRIFT_MIN = 10; // px/s
const ESSENCE_DRIFT_MAX = 20; // px/s
const ESSENCE_HEIGHT = 18;
const ESSENCE_TINT = 0xc0a0ff;
const ESSENCE_ALPHA = 0.35;
const BG_EXTENT = 10000;

interface EssenceInst {
  sprite: Sprite;
  speed: number;
}

/**
 * Title screen animated background: paper-grain TilingSprite + slowly drifting
 * essence sprites that wrap to top when leaving the bottom.
 */
export class TitleBackground {
  readonly container = new Container();
  private essences: EssenceInst[] = [];
  private viewportHeight: number;

  constructor(width: number, height: number) {
    this.viewportHeight = height;

    const bg = new TilingSprite({
      texture: Texture.from('/assets/art/raw/bg-paper.png'),
      width: BG_EXTENT,
      height: BG_EXTENT,
    });
    bg.position.set(-BG_EXTENT / 2, -BG_EXTENT / 2);
    bg.alpha = 0.4;
    this.container.addChild(bg);

    for (let i = 0; i < ESSENCE_COUNT; i++) {
      const s = Sprite.from('/assets/art/raw/essence.png');
      s.anchor.set(0.5, 0.5);
      s.height = ESSENCE_HEIGHT;
      s.scale.x = s.scale.y;
      s.tint = ESSENCE_TINT;
      s.alpha = ESSENCE_ALPHA;
      s.position.set(Math.random() * width, Math.random() * height);
      const speed = ESSENCE_DRIFT_MIN + Math.random() * (ESSENCE_DRIFT_MAX - ESSENCE_DRIFT_MIN);
      this.essences.push({ sprite: s, speed });
      this.container.addChild(s);
    }
  }

  /** Advance drift positions; wrap essences leaving the bottom to above the top. */
  update(dt: number): void {
    for (const e of this.essences) {
      e.sprite.position.y += e.speed * dt;
      if (e.sprite.position.y > this.viewportHeight + ESSENCE_HEIGHT) {
        e.sprite.position.y = -ESSENCE_HEIGHT;
      }
    }
  }

  resize(width: number, height: number): void {
    this.viewportHeight = height;
    // Re-distribute x positions evenly on resize to keep coverage.
    for (const e of this.essences) {
      e.sprite.position.x = Math.random() * width;
    }
  }

  /** Test helper: read positions. */
  essencePositions(): { x: number; y: number }[] {
    return this.essences.map((e) => ({ x: e.sprite.position.x, y: e.sprite.position.y }));
  }

  /** Test helper: pin one essence to a specific position. */
  forcePosition(index: number, x: number, y: number): void {
    const e = this.essences[index];
    if (e) e.sprite.position.set(x, y);
  }
}
