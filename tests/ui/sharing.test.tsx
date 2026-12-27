import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { DEFAULT_SETTINGS, createGame } from '../../src/engine/game';
import { decodeGame, encodeGame, encodePuzzle } from '../../src/engine/serialize';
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

describe('a shared game', () => {
  const second = createGame(DEFAULT_SETTINGS, 9);
  const cards = [puzzle, { from: second.board, target: second.round.target }];
  const link = (studyTimerSeconds: number | null = null) =>
    `#game=${encodeGame({ level: 1, mode: 'challenge', studyTimerSeconds, cards })}`;
  const boardLabels = () =>
    within(screen.getByRole('group', { name: 'Board' }))
      .getAllByRole('button')
      .map((square) => square.getAttribute('aria-label'));

  test('is offered on the final score, with every card played', async () => {
    render(<App />);
    fireEvent.click(screen.getByRole('radio', { name: '5' }));
    startNormalGame(5);
    for (let card = 1; card <= 5; card++) {
      giveUp();
      press(card < 5 ? 'Next card' : 'See final score');
    }
    await act(async () => press('Share this game'));
    const [[url]] = writeText.mock.calls as unknown as [[string]];
    expect(url.startsWith(`${window.location.origin}/#game=`)).toBe(true);
    const shared = decodeGame(url.split('#game=')[1]!);
    expect(shared?.cards).toHaveLength(5);
    expect(shared?.cards[0]).toEqual(puzzle);
  });

  test('starts from an invitation and leaves stats and the seed out', () => {
    openLink(link());
    expect(stat('Cards')).toBe('2');
    expect(stat('Mode')).toBe('Challenge');
    press('Start game');
    expect(stat('Card')).toBe('1/2');
    giveUp();
    press('Next card');
    const { board } = second;
    expect(boardLabels()[board.K]).toBe(`${squareName(board.K)}, king`);
    expect(boardLabels()[board.N]).toBe(`${squareName(board.N)}, knight`);
    giveUp();
    press('See final score');
    expect(screen.getByText('from 2 cards')).toBeTruthy();
    expect(screen.queryByText('Seed')).toBeNull();
    press('New game');
    expect(window.location.hash).toBe('');
    expect(loadStats().all.rounds).toBe(0);
  });

  test('the study timer waits for Start', () => {
    openLink(link(30));
    expect(stat('Study timer')).toBe('30 s');
    expect(screen.queryByText('Time')).toBeNull();
    press('Start game');
    expect(stat('Time')).toBe('0:30');
  });

  test('continues after a reload or after leaving, and keeps your own game', () => {
    render(<App />);
    startNormalGame(77);
    cleanup();
    openLink(link());
    press('Start game');
    giveUp();
    press('Next card');
    cleanup();
    render(<App />);
    expect(stat('Card')).toBe('2/2');
    press('Menu');
    press(/^Leave/);
    expect(screen.getByRole('button', { name: /Resume game/ })).toBeTruthy();
    cleanup();
    openLink(link());
    expect(stat('Card')).toBe('2/2');
  });

  test('can be declined, and a broken link says so', () => {
    openLink(link());
    press('Not now');
    expect(screen.getByRole('radio', { name: 'Solo' })).toBeTruthy();
    expect(window.location.hash).toBe('');
    cleanup();
    openLink(link().slice(0, -3));
    expect(screen.getByRole('alert').textContent).toMatch(/link doesn’t work/);
  });
});
