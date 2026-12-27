import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { computerPlan } from '../../src/engine/computer';
import type { Skill } from '../../src/engine/computer';
import { DEFAULT_DUEL_SETTINGS, applyDuelAction, createDuel } from '../../src/engine/duel';
import type { DuelAction } from '../../src/engine/duel';
import { solve } from '../../src/engine/solver';
import { App } from '../../src/ui/App';
import { loadComputerRecord } from '../../src/ui/computerRecord';
import { squareName } from '../../src/ui/notation';
import { saveDuel } from '../../src/ui/persistence';
import { SKILL_NAMES } from '../../src/ui/skills';

// Presses faster than any person; tests/ui/accidentalTaps.test.tsx covers the real thing.
vi.mock('../../src/ui/useSettled', () => ({ useSettled: () => true }));

const SEED = 42;
const duel = createDuel(DEFAULT_DUEL_SETTINGS, SEED);
const { cost, moves } = solve(duel.board, duel.round.target, 1);

beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const press = (name: RegExp | string) => fireEvent.click(screen.getByRole('button', { name }));
const stat = (name: string) => screen.getByText(name, { selector: 'dt' }).nextSibling?.textContent;
const wait = (seconds: number) => act(() => void vi.advanceTimersByTime(seconds * 1000));

function startMatch(skill: Skill) {
  render(<App />);
  fireEvent.click(screen.getByRole('radio', { name: SKILL_NAMES[skill] }));
  fireEvent.change(screen.getByRole('textbox'), { target: { value: String(SEED) } });
  press('Start match');
  return computerPlan(duel, skill, 1);
}

function setBid(bid: number) {
  while (Number(screen.getByRole('status').textContent) < bid) press('One more');
  while (Number(screen.getByRole('status').textContent) > bid) press('One less');
}

function solveCard() {
  for (const { from, to } of moves) {
    press(new RegExp(`^${squareName(from)},`));
    press(new RegExp(`^${squareName(to)},`));
  }
}

/** Lets the computer make its moves; each one waits for the one before. */
function watch() {
  for (let i = 0; i < 20 && !screen.queryByRole('region', { name: 'Round result' }); i++) wait(1.1);
}

test('the computer calls when it is ready, and plays its number if you pass', () => {
  const { estimate, thinkSeconds } = startMatch('club');
  wait(thinkSeconds - 1);
  expect(stat('Bid')).toBe('–');
  wait(1.1);
  expect(stat('Its bid')).toBe(String(estimate));
  expect(stat('Time')).toBe('1:00');
  expect(screen.getByText(`The computer calls ${estimate}`)).toBeTruthy();
  press('Pass');
  watch();
  expect(screen.getByText('Computer’s point')).toBeTruthy();
  expect(stat('Computer')).toBe('1/6');
  expect(stat('Optimal')).toBe(String(cost));
  press('Next card');
  expect(stat('Bid')).toBe('–');
});

test('it plays by itself when your time to answer runs out', () => {
  const { thinkSeconds } = startMatch('novice');
  wait(thinkSeconds + 0.1);
  wait(59);
  expect(screen.getByRole('button', { name: 'Pass' })).toBeTruthy();
  wait(2);
  press('Skip');
  expect(screen.getByText('Computer’s point')).toBeTruthy();
});

test('you can challenge with a lower number only, and win by keeping it', () => {
  const { estimate, thinkSeconds } = startMatch('novice');
  wait(thinkSeconds + 0.1);
  expect(Number(screen.getAllByRole('status')[0]!.textContent)).toBe(estimate - 1);
  expect(screen.getByRole<HTMLButtonElement>('button', { name: 'One more' }).disabled).toBe(true);
  setBid(cost);
  press('Challenge');
  expect(stat('Your bid')).toBe(String(cost));
  solveCard();
  expect(screen.getByText('Your point')).toBeTruthy();
  expect(stat('You')).toBe('1/6');
});

test('master lets the optimal call stand but beats a higher one', () => {
  startMatch('master');
  setBid(cost);
  press('Call it');
  expect(screen.getByText(/The computer is deciding/)).toBeTruthy();
  wait(15);
  const turn = `Your turn: ${cost} moves`;
  expect(screen.getByRole('status').textContent).toBe(turn);
  expect(screen.getByText('The computer passes').nextSibling?.textContent).toBe(turn);
  solveCard();
  expect(screen.getByText('Your point')).toBeTruthy();

  cleanup();
  localStorage.clear();
  startMatch('master');
  setBid(cost + 1);
  press('Call it');
  wait(15);
  expect(stat('Its bid')).toBe(String(cost));
});

test('running out of moves loses the round; there is no undo', () => {
  startMatch('master');
  setBid(1);
  press('Call it');
  wait(15);
  expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull();
  const { from, to } = moves[0]!;
  press(new RegExp(`^${squareName(from)},`));
  press(new RegExp(`^${squareName(to)},`));
  expect(screen.getByText('You didn’t solve it in 1.')).toBeTruthy();
  expect(stat('Computer')).toBe('1/6');
});

test('a match survives a reload, beside a solo game', () => {
  startMatch('novice');
  setBid(cost);
  press('Call it');
  wait(15);
  cleanup();
  render(<App />);
  press(/^Resume match.*Novice, 0–0$/);
  expect(stat('Your bid')).toBe(String(cost));
  press('Menu');
  press(/^Leave/);
  fireEvent.click(screen.getByRole('radio', { name: 'Solo' }));
  press('Start game');
  press('Menu');
  press(/^Leave/);
  expect(screen.getByRole('button', { name: /Resume game/ })).toBeTruthy();
  expect(screen.getByRole('button', { name: /Resume match/ })).toBeTruthy();
});

test('ends at 6 points, and counts as one loss, even when reopened', () => {
  startMatch('novice');
  for (let card = 1; card <= 6; card++) {
    setBid(1);
    press('Call it');
    wait(15);
    press('Give up');
    press('Yes, give up');
    if (card < 6) press('Next card');
  }
  expect(loadComputerRecord().novice).toEqual({ won: 0, lost: 1 });
  cleanup();
  render(<App />);
  press(/^Resume match/);
  press('See final score');
  expect(screen.getByText('The computer wins')).toBeTruthy();
  expect(screen.getByText('0–6')).toBeTruthy();
  press('New game');
  expect(screen.queryByRole('button', { name: /Resume match/ })).toBeNull();
  expect(loadComputerRecord().novice).toEqual({ won: 0, lost: 1 });
  expect(screen.getByRole('region', { name: 'Your matches against the computer' })).toBeTruthy();
  expect(screen.getByRole('row', { name: 'Novice 0 1' })).toBeTruthy();
  expect(screen.queryByRole('row', { name: /^Club/ })).toBeNull();
});

test('beating the computer counts as a win', () => {
  startMatch('master');
  let state = duel;
  const apply = (action: DuelAction) => {
    const next = applyDuelAction(state, action);
    if (next.ok) state = next.state;
    return next.ok;
  };
  // Five wins, played by the engine and saved; the last one is played here.
  while (state.scores[0] < 5) {
    const plan = solve(state.board, state.round.target, 1);
    expect(apply({ type: 'call', player: 0, value: plan.cost })).toBe(true);
    expect(apply({ type: 'pass', player: 1 })).toBe(true);
    for (const { piece, to } of plan.moves) apply({ type: 'move', player: 0, piece, to });
    expect(apply({ type: 'nextRound' })).toBe(true);
  }
  cleanup();
  saveDuel({ state, skill: 'master', deadline: null });
  render(<App />);
  press(/^Resume match/);
  const plan = solve(state.board, state.round.target, 1);
  setBid(plan.cost);
  press('Call it');
  wait(15);
  expect(loadComputerRecord().master).toEqual({ won: 0, lost: 0 });
  for (const { from, to } of plan.moves) {
    press(new RegExp(`^${squareName(from)},`));
    press(new RegExp(`^${squareName(to)},`));
  }
  expect(loadComputerRecord().master).toEqual({ won: 1, lost: 0 });
});
