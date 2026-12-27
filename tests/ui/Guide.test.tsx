import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { DEFAULT_SETTINGS, createGame } from '../../src/engine/game';
import { encodePuzzle } from '../../src/engine/serialize';
import { App } from '../../src/ui/App';

// Presses faster than any person; tests/ui/accidentalTaps.test.tsx covers the real thing.
vi.mock('../../src/ui/useSettled', () => ({ useSettled: () => true }));

const { board: from, round } = createGame(DEFAULT_SETTINGS, 5);
const HASH = `#puzzle=${encodePuzzle(1, { from, target: round.target })}`;
const OFFER = 'New to Royal Study?';

beforeEach(() => localStorage.clear());
afterEach(() => {
  cleanup();
  window.history.replaceState(null, '', '/');
});

const press = (name: RegExp | string) => fireEvent.click(screen.getByRole('button', { name }));

function openLink() {
  window.history.replaceState(null, '', `/${HASH}`);
  render(<App />);
}

test('goes through every step from the start screen, and back', () => {
  render(<App />);
  press('How to play');
  const titles = ['Match the card', 'How pieces move', 'Bid first', 'Scoring'];
  for (const title of titles) {
    expect(screen.getByRole('dialog', { name: title })).toBeTruthy();
    if (title !== 'Scoring') press('Next');
  }
  press('Back');
  expect(screen.getByRole('dialog', { name: 'Bid first' })).toBeTruthy();
  press('Next');
  press('Done');
  expect(screen.queryByRole('dialog')).toBeNull();
});

test('pieces can be tried out', () => {
  render(<App />);
  press('How to play');
  press('Next');
  press('a1, rook');
  expect(screen.getByRole('status').textContent).toMatch(/^The rook/);
  press('c1, can move here');
  expect(screen.getByRole('button', { name: 'c1, rook' })).toBeTruthy();
});

test('opens from the menu, and its keys do not reach the game', () => {
  render(<App />);
  press('Start game');
  press('Menu');
  press('How to play');
  fireEvent.keyDown(document.body, { key: 'Enter' });
  fireEvent.keyDown(document.body, { key: 'Escape' });
  expect(screen.getByRole('dialog', { name: 'Menu' })).toBeTruthy();
  press('Back to the board');
  expect(screen.getByRole('button', { name: 'Lock in bid' })).toBeTruthy();
});

test('is offered once to someone new who opens a shared puzzle', () => {
  openLink();
  expect(screen.getByText(OFFER)).toBeTruthy();
  fireEvent.keyDown(document.body, { key: 'Enter' }); // must not bid behind the offer
  expect(screen.getByRole('button', { name: 'Lock in bid' })).toBeTruthy();
  press('How to play');
  press('Close');
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(screen.getByRole('button', { name: 'Lock in bid' })).toBeTruthy();
  cleanup();
  openLink();
  expect(screen.queryByText(OFFER)).toBeNull();
});

test('is not offered again after saying no, nor to someone who has played', () => {
  openLink();
  press('Go to the puzzle');
  cleanup();
  openLink();
  expect(screen.queryByText(OFFER)).toBeNull();
  cleanup();

  localStorage.clear();
  window.history.replaceState(null, '', '/');
  render(<App />);
  expect(screen.queryByText(OFFER)).toBeNull();
  press('Start game');
  cleanup();
  openLink();
  expect(screen.queryByText(OFFER)).toBeNull();
});

test('is not offered when a link opens in the same tab after reading it', () => {
  render(<App />);
  press('How to play');
  press('Close');
  window.history.replaceState(null, '', `/${HASH}`);
  fireEvent(window, new HashChangeEvent('hashchange'));
  expect(screen.getByRole('button', { name: 'Lock in bid' })).toBeTruthy();
  expect(screen.queryByText(OFFER)).toBeNull();
});
