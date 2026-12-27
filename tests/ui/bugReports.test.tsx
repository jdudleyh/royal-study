import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { DEFAULT_SETTINGS, createGame, replay } from '../../src/engine/game';
import { solve } from '../../src/engine/solver';
import { createDuel, DEFAULT_DUEL_SETTINGS, replayDuel } from '../../src/engine/duel';
import type { DuelAction, DuelSettings } from '../../src/engine/duel';
import type { Action, Settings } from '../../src/engine/types';
import { App } from '../../src/ui/App';
import { loadBugReports } from '../../src/ui/bugReports';
import { squareName } from '../../src/ui/notation';

// Presses faster than any person; tests/ui/accidentalTaps.test.tsx covers the real thing.
vi.mock('../../src/ui/useSettled', () => ({ useSettled: () => true }));

const solver = vi.hoisted(() => ({ error: 0 }));

// Lets a test make the solver overestimate, so that good play beats "optimal".
vi.mock('../../src/engine/solver', async (importOriginal) => {
  const original = await importOriginal<typeof import('../../src/engine/solver')>();
  return {
    ...original,
    optimalCost: (...args: Parameters<typeof original.optimalCost>) =>
      original.optimalCost(...args) + solver.error,
  };
});

const fetchMock = vi.fn(() => Promise.resolve(new Response(null, { status: 204 })));

beforeEach(() => {
  localStorage.clear();
  fetchMock.mockClear();
  vi.stubGlobal('fetch', fetchMock);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const press = (name: RegExp | string) => fireEvent.click(screen.getByRole('button', { name }));

/** Plays the first card of a seeded game with a truly shortest solution. */
function solveFirstCard(seed: number): number {
  const game = createGame(DEFAULT_SETTINGS, seed);
  const { moves } = solve(game.board, game.round.target, 1);
  render(<App />);
  fireEvent.change(screen.getByRole('textbox'), { target: { value: String(seed) } });
  press('Start game');
  press('Lock in bid');
  for (const { from, to } of moves) {
    press(new RegExp(`^${squareName(from)},`));
    press(new RegExp(`^${squareName(to)},`));
  }
  return moves.length;
}

test('a round solved in the optimal count is not logged', () => {
  solver.error = 0;
  solveFirstCard(42);
  expect(screen.getByText('Optimal')).toBeTruthy();
  expect(loadBugReports()).toEqual([]);
  expect(fetchMock).not.toHaveBeenCalled();
});

test('beating "optimal" is logged once, with everything needed to replay it', () => {
  solver.error = 1;
  const movesUsed = solveFirstCard(43);
  expect(screen.getByText(/That is a bug, and it was logged/)).toBeTruthy();

  const reports = loadBugReports();
  expect(reports).toHaveLength(1);
  const report = reports[0]!;
  expect(report).toMatchObject({ seed: 43, card: 1, movesUsed, optimal: movesUsed + 1 });
  const replayed = replay(
    report.settings as Settings,
    report.seed,
    report.actionLog as readonly Action[],
  );
  expect(replayed.ok && replayed.state.round.result?.movesUsed).toBe(movesUsed);

  expect(fetchMock).toHaveBeenCalledTimes(1);
  expect(fetchMock).toHaveBeenCalledWith(
    '/__bug-report',
    expect.objectContaining({ method: 'POST', body: JSON.stringify(report) }),
  );

  // Reopening the finished round doesn't log it again; the start screen lists it.
  cleanup();
  render(<App />);
  expect(screen.getByText('Solver bugs logged: 1')).toBeTruthy();
  expect(screen.getByText(/^Seed 43, level 1, card 1/)).toBeTruthy();
  press(/Resume game/);
  expect(loadBugReports()).toHaveLength(1);
  expect(fetchMock).toHaveBeenCalledTimes(1);
});

test('beating "optimal" in a match is logged too', () => {
  vi.useFakeTimers();
  solver.error = 1;
  const { board, round } = createDuel(DEFAULT_DUEL_SETTINGS, 44);
  const { moves } = solve(board, round.target, 1);
  render(<App />);
  fireEvent.click(screen.getByRole('radio', { name: 'Novice' }));
  fireEvent.change(screen.getByRole('textbox'), { target: { value: '44' } });
  press('Start match');
  while (Number(screen.getByRole('status').textContent) < moves.length) press('One more');
  while (Number(screen.getByRole('status').textContent) > moves.length) press('One less');
  press('Call it');
  act(() => void vi.advanceTimersByTime(15_000));
  for (const { from, to } of moves) {
    press(new RegExp(`^${squareName(from)},`));
    press(new RegExp(`^${squareName(to)},`));
  }
  vi.useRealTimers();
  expect(screen.getByText(/That is a bug, and it was logged/)).toBeTruthy();
  const [report] = loadBugReports();
  expect(report).toMatchObject({ seed: 44, card: 1, movesUsed: moves.length });
  const { settings, seed, actionLog } = report!;
  expect(replayDuel(settings as DuelSettings, seed, actionLog as readonly DuelAction[]).ok).toBe(true);
});
