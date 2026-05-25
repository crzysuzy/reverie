import { Container, Graphics } from 'pixi.js';
import { Mutation, MutationId } from '../abilities/Mutation';
import { MutationCard, CARD_W, CARD_H } from './MutationCard';
import { ALL_MUTATIONS } from '../content/mutations';
import { Input } from '../input/Input';

const CARD_GAP = 40;

/**
 * Overlay shown when the player must pick a mutation. Manages 3 cards and the
 * dim background. `update()` returns the picked MutationId once the player
 * clicks one; null otherwise.
 */
export class MutationPicker {
  readonly container = new Container();
  private dim: Graphics;
  private cardRow = new Container();
  private cards: MutationCard[] = [];

  constructor() {
    this.dim = new Graphics();
    this.container.addChild(this.dim);
    this.container.addChild(this.cardRow);
    this.container.visible = false;
  }

  /** Show 3 cards for the given mutation ids. */
  open(ids: MutationId[], viewportWidth: number, viewportHeight: number): void {
    this.container.visible = true;

    // Dim layer covering the screen.
    this.dim.clear();
    this.dim.rect(0, 0, viewportWidth, viewportHeight).fill({ color: 0x000000, alpha: 0.7 });

    // Reset cards.
    this.cardRow.removeChildren();
    this.cards = [];

    const mutations: Mutation[] = ids.map((id) => {
      const m = ALL_MUTATIONS.find((x) => x.id === id);
      if (!m) throw new Error(`Unknown mutation id: ${id}`);
      return m;
    });

    const totalWidth = mutations.length * CARD_W + (mutations.length - 1) * CARD_GAP;
    const startX = (viewportWidth - totalWidth) / 2;
    const y = (viewportHeight - CARD_H) / 2;

    for (let i = 0; i < mutations.length; i++) {
      const card = new MutationCard(mutations[i]!);
      card.container.position.set(startX + i * (CARD_W + CARD_GAP), y);
      this.cardRow.addChild(card.container);
      this.cards.push(card);
    }
  }

  close(): void {
    this.container.visible = false;
    this.cardRow.removeChildren();
    this.cards = [];
  }

  /**
   * Poll for a click. Returns the picked MutationId if a card was clicked this
   * frame; null otherwise. Caller is responsible for calling close().
   */
  update(): MutationId | null {
    if (!this.container.visible) return null;
    if (!Input.wasPressed('Mouse0')) return null;
    const m = Input.mousePos();
    for (const card of this.cards) {
      if (card.contains(m.x, m.y)) {
        return card.mutation.id;
      }
    }
    return null;
  }

  resize(width: number, height: number): void {
    if (!this.container.visible) return;
    // Re-layout: redraw dim + reposition cards using the same mutation ids.
    const ids = this.cards.map((c) => c.mutation.id);
    this.open(ids, width, height);
  }
}
