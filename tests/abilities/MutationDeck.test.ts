import { describe, it, expect } from 'vitest';
import { MutationDeck } from '../../src/abilities/MutationDeck';
import { MutationId } from '../../src/abilities/Mutation';

const ALL: MutationId[] = ['multishot', 'pierce', 'bigger', 'rapid', 'homing', 'split', 'lifesteal', 'detonate'];

describe('MutationDeck', () => {
  it('starts with all mutations available', () => {
    const deck = new MutationDeck(ALL);
    expect(deck.remaining()).toBe(8);
    expect(deck.isEmpty()).toBe(false);
  });

  it('draw(3) returns 3 unique ids', () => {
    const deck = new MutationDeck(ALL);
    const drawn = deck.draw(3);
    expect(drawn.length).toBe(3);
    expect(new Set(drawn).size).toBe(3); // no duplicates within a draw
  });

  it('draw(N) returns at most remaining()', () => {
    const small = new MutationDeck(['multishot', 'pierce']);
    const drawn = small.draw(5);
    expect(drawn.length).toBe(2);
  });

  it('drawing does not remove from the deck', () => {
    const deck = new MutationDeck(ALL);
    deck.draw(3);
    expect(deck.remaining()).toBe(8);
  });

  it('take(id) removes the mutation from the pool', () => {
    const deck = new MutationDeck(ALL);
    deck.take('multishot');
    expect(deck.remaining()).toBe(7);
    const drawn = deck.draw(8);
    expect(drawn).not.toContain('multishot');
  });

  it('take on a non-existent id is a no-op', () => {
    const deck = new MutationDeck(['multishot']);
    deck.take('pierce');
    expect(deck.remaining()).toBe(1);
  });

  it('isEmpty() is true after all taken', () => {
    const deck = new MutationDeck(['multishot', 'pierce']);
    deck.take('multishot');
    deck.take('pierce');
    expect(deck.isEmpty()).toBe(true);
    expect(deck.remaining()).toBe(0);
  });

  it('draw on empty deck returns empty array', () => {
    const deck = new MutationDeck([]);
    expect(deck.draw(3)).toEqual([]);
  });
});
