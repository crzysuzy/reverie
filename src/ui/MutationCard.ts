import { Container, Graphics, Sprite, Text } from 'pixi.js';
import { Mutation } from '../abilities/Mutation';

const CARD_WIDTH = 200;
const CARD_HEIGHT = 300;
const BORDER_THICKNESS = 4;
const NAME_FONT_SIZE = 20;
const DESC_FONT_SIZE = 13;
const ORB_HEIGHT = 110;

export class MutationCard {
  readonly container = new Container();
  readonly mutation: Mutation;
  private bg: Graphics;
  private border: Graphics;
  private orb: Sprite;
  private nameText: Text;
  private descText: Text;

  constructor(mutation: Mutation) {
    this.mutation = mutation;

    this.bg = new Graphics()
      .rect(0, 0, CARD_WIDTH, CARD_HEIGHT)
      .fill({ color: 0x0a0612, alpha: 0.95 });

    this.border = new Graphics()
      .rect(0, 0, CARD_WIDTH, CARD_HEIGHT)
      .stroke({ color: mutation.color, width: BORDER_THICKNESS });

    this.nameText = new Text({
      text: mutation.name.toUpperCase(),
      style: {
        fill: mutation.color,
        fontSize: NAME_FONT_SIZE,
        fontFamily: 'Arial',
        fontWeight: 'bold',
        align: 'center',
      },
    });
    this.nameText.anchor.set(0.5, 0);
    this.nameText.position.set(CARD_WIDTH / 2, 24);

    this.orb = Sprite.from('/assets/art/raw/mutation-orb.png');
    this.orb.anchor.set(0.5, 0.5);
    this.orb.height = ORB_HEIGHT;
    this.orb.scale.x = this.orb.scale.y;
    this.orb.tint = mutation.color;
    this.orb.position.set(CARD_WIDTH / 2, 120);

    this.descText = new Text({
      text: mutation.description,
      style: {
        fill: 0xffffff,
        fontSize: DESC_FONT_SIZE,
        fontFamily: 'Arial',
        align: 'center',
        wordWrap: true,
        wordWrapWidth: CARD_WIDTH - 24,
      },
    });
    this.descText.anchor.set(0.5, 0);
    this.descText.position.set(CARD_WIDTH / 2, 200);

    this.container.addChild(this.bg, this.border, this.orb, this.nameText, this.descText);
  }

  /** Test if a screen point is inside this card (using container's screen position). */
  contains(x: number, y: number): boolean {
    const cx = this.container.position.x;
    const cy = this.container.position.y;
    return x >= cx && x <= cx + CARD_WIDTH && y >= cy && y <= cy + CARD_HEIGHT;
  }
}

export const CARD_W = CARD_WIDTH;
export const CARD_H = CARD_HEIGHT;
