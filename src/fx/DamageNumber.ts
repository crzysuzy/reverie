import { Container, Text } from 'pixi.js';
import { Vec2 } from '../util/Vec2';
import { Pool, Poolable } from '../util/Pool';

const DMG_NUM_LIFE = 0.8;
const DMG_NUM_RISE = -80; // px/s — negative = upward
const DMG_NUM_FRICTION = 0.92;

class DmgNum implements Poolable {
  active = false;
  x = 0;
  y = 0;
  vy = 0;
  life = 0;
  readonly text: Text;

  constructor() {
    this.text = new Text({
      text: '0',
      style: {
        fill: 0xffffff,
        fontSize: 18,
        fontFamily: 'Arial',
        fontWeight: 'bold',
        stroke: { color: 0x000000, width: 3 },
      },
    });
    this.text.anchor.set(0.5);
    this.text.visible = false;
  }
}

export class DamageNumberSystem {
  readonly container = new Container();
  private pool: Pool<DmgNum>;

  constructor(size = 40) {
    this.pool = new Pool<DmgNum>(size, () => {
      const n = new DmgNum();
      this.container.addChild(n.text);
      return n;
    });
  }

  spawn(at: Vec2, amount: number, color = 0xffffff): void {
    const n = this.pool.acquire();
    if (!n) return;
    n.x = at.x + (Math.random() - 0.5) * 20;
    n.y = at.y - 10;
    n.vy = DMG_NUM_RISE;
    n.life = 0;
    n.text.text = String(Math.round(amount));
    n.text.style.fill = color;
    n.text.position.set(n.x, n.y);
    n.text.visible = true;
    n.text.alpha = 1;
  }

  update(dt: number): void {
    this.pool.forEachActive((n) => {
      n.life += dt;
      if (n.life >= DMG_NUM_LIFE) {
        n.text.visible = false;
        this.pool.release(n);
        return;
      }
      n.y += n.vy * dt;
      n.vy *= DMG_NUM_FRICTION;
      n.text.position.set(n.x, n.y);
      n.text.alpha = 1 - n.life / DMG_NUM_LIFE;
    });
  }
}
