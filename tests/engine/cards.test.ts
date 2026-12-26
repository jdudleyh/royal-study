import { describe, expect, test } from 'vitest';
import { encodePosition, isLegalPosition } from '../../src/engine/board';
import { allLegalPositions, drawCard } from '../../src/engine/cards';

function drawKeys(seed: number, count: number): string[] {
  const keys: string[] = [];
  let state = seed;
  for (let i = 0; i < count; i++) {
    const [card, after] = drawCard(state);
    keys.push(encodePosition(card));
    state = after;
  }
  return keys;
}

describe('allLegalPositions', () => {
  test('has exactly 7,560 distinct legal positions', () => {
    const all = allLegalPositions();
    expect(all.length).toBe(7560);
    expect(new Set(all.map(encodePosition)).size).toBe(7560);
    expect(all.every(isLegalPosition)).toBe(true);
  });

  test('is memoized', () => {
    expect(allLegalPositions()).toBe(allLegalPositions());
  });
});

describe('drawCard', () => {
  test('same seed gives the same sequence, another seed does not', () => {
    expect(drawKeys(123, 20)).toEqual(drawKeys(123, 20));
    expect(drawKeys(123, 20)).not.toEqual(drawKeys(124, 20));
  });

  test('never returns the board it is drawn from', () => {
    // Without `from`, this seed draws exactly this card.
    const [from] = drawCard(99);
    const [card] = drawCard(99, { from });
    expect(card).not.toEqual(from);
    expect(isLegalPosition(card)).toBe(true);
  });
});
