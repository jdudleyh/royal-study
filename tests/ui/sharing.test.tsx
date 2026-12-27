import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { DEFAULT_SETTINGS, createGame } from '../../src/engine/game';
import { encodePuzzle } from '../../src/engine/serialize';
import { solve } from '../../src/engine/solver';
import { App } from '../../src/ui/App';
import { squareName } from '../../src/ui/notation';
import { loadStats } from '../../src/ui/stats';

// Presses faster than any person; tests/ui/accidentalTaps.test.tsx covers the real thing.
vi.mock('../../src/ui/useSettled', () => ({ useSettled: () => true }));

const { board: from, round } = createGame(DEFAULT_SETTINGS, 5);
const puzzle = { from, target: round.target };
const { cost, moves } = solve(from, round.target, 1);
const HASH = `#puzzle=${encodePuzzle(1, puzzle)}`;

const writeText = vi.fn(() => Promise.resolve());

beforeEach(() => {
  localStorage.clear();
  writeText.mockClear();
  vi.stubGlobal('navigator', Object.assign(Object.create(navigator), { clipboard: { writeText } }));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  window.history.replaceState(null, '', '/');
});

const press = (name: RegExp | string) => fireEvent.click(screen.getByRole('button', { name }));
const stat = (name: string) => screen.getByText(name, { selector: 'dt' }).nextSibling?.textContent;

function openLink(hash = HASH) {
  window.history.replaceState(null, '', `/${hash}`);
  render(<App />);
}

function giveUp() {
  press('Lock in bid');
  press('Give up');
  press('Yes, give up');
}

function startNormalGame(seed: number) {
  fireEvent.change(screen.getByRole('textbox'), { target: { value: String(seed) } });
  press(/^Start/);
}

test('Share copies a link to the finished card, without its optimal count', async () => {
  render(<App />);
  startNormalGame(5);
  expect(screen.queryByRole('button', { name: 'Share' })).toBeNull();
  giveUp();
  await act(async () => press('Share'));
  expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/${HASH}`);
  expect(screen.getByRole('button', { name: 'Link copied' })).toBeTruthy();
});

test('shows the link when it cannot be copied', async () => {
  writeText.mockRejectedValueOnce(new Error('blocked'));
  openLink();
  giveUp();
  await act(async () => press('Share'));
  const field = screen.getByRole<HTMLInputElement>('textbox', { name: 'Copy this link' });
  expect(field.value).toContain(HASH);
});

test('a link opens as a one-card game that leaves stats alone', () => {
  openLink();
  expect(stat('Card')).toBe('1/1');
  while (Number(screen.getByRole('status').textContent) < cost) press('One more');
  while (Number(screen.getByRole('status').textContent) > cost) press('One less');
  press('Lock in bid');
  for (const { from, to } of moves) {
    press(new RegExp(`^${squareName(from)},`));
    press(new RegExp(`^${squareName(to)},`));
  }
  expect(screen.getByText('Solved: 1 point')).toBeTruthy();
  press('Done');
  expect(screen.getByRole('button', { name: 'Start game' })).toBeTruthy();
  expect(window.location.hash).toBe('');
  expect(loadStats().all.rounds).toBe(0);
});

test('a reload continues the puzzle; after Done the link starts afresh', () => {
  openLink();
  press('Lock in bid');
  cleanup();
  render(<App />);
  expect(stat('Bid')).toBe('6');
  press('Give up');
  press('Yes, give up');
  press('Done');
  cleanup();
  openLink();
  expect(stat('Bid')).toBe('–');
});

test('opening a link during a game keeps that game', () => {
  render(<App />);
  startNormalGame(77);
  press('Lock in bid');
  window.history.replaceState(null, '', `/${HASH}`);
  fireEvent(window, new HashChangeEvent('hashchange'));
  expect(stat('Card')).toBe('1/1');
  giveUp();
  press('Done');
  press(/Resume game/);
  expect(stat('Card')).toBe('1/10');
  expect(stat('Bid')).toBe('6');
});

test('a broken link says so and goes away once a game starts', () => {
  openLink('#puzzle=1-123');
  expect(screen.getByRole('alert').textContent).toMatch(/link doesn’t work/);
  startNormalGame(5);
  expect(window.location.hash).toBe('');
});
