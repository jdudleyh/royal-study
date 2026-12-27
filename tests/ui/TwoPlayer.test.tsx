import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { DEFAULT_SETTINGS } from '../../src/engine/game';
import { DEFAULT_HIDDEN_SETTINGS, createHidden } from '../../src/engine/hiddenBids';
import { solve } from '../../src/engine/solver';
import { App } from '../../src/ui/App';
import { squareName } from '../../src/ui/notation';
import { playerNames } from '../../src/ui/persistence';

const SEED = 42;
const match = createHidden(DEFAULT_HIDDEN_SETTINGS, SEED);
const { cost, moves } = solve(match.board, match.round.target, 1);
const NAMES = ['Ann', 'Bo'] as const;
const FIRST = NAMES[match.round.first];
const SECOND = NAMES[match.round.first === 0 ? 1 : 0];

beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const wait = (ms: number) => act(() => void vi.advanceTimersByTime(ms));
const press = (name: RegExp | string) => fireEvent.click(screen.getByRole('button', { name }));
/** Waits for the guard against accidental taps, then presses. */
const go = (name: string) => {
  wait(800);
  press(name);
};
const stat = (name: string) => screen.getByText(name, { selector: 'dt' }).nextSibling?.textContent;
const boards = () => document.querySelectorAll('.board, .mini-board').length;
const heading = () => screen.getByRole('heading').textContent;

function startMatch() {
  const view = render(<App />);
  fireEvent.click(screen.getByRole('radio', { name: 'Two players' }));
  fireEvent.change(screen.getByLabelText('Player 1'), { target: { value: NAMES[0] } });
  fireEvent.change(screen.getByLabelText('Player 2'), { target: { value: NAMES[1] } });
  fireEvent.change(screen.getByLabelText(/^Seed/), { target: { value: String(SEED) } });
  press('Start match');
  return view;
}

/** Whoever has the device says so. */
const ready = () => go(screen.getByRole('button', { name: / is ready$/ }).textContent!);

/** The player who has the device studies the card and bids, `ms` after seeing it. */
function studyAndBid(value: number, ms = 1000) {
  ready();
  const shown = () => Number(screen.getByRole('status').textContent);
  while (shown() < value) press('One more');
  while (shown() > value) press('One less');
  wait(ms);
  press('Bid');
}

function solveCard() {
  for (const { from, to } of moves) {
    press(new RegExp(`^${squareName(from)},`));
    press(new RegExp(`^${squareName(to)},`));
  }
}

test('the card stays hidden between turns, and the first bid stays secret', () => {
  startMatch();
  expect(heading()).toBe(`Are you ready, ${FIRST}?`);
  expect(boards()).toBe(0);
  studyAndBid(cost + 3);

  expect(boards()).toBe(0);
  go(`Hand over to ${SECOND}`);
  expect(heading()).toBe(`Are you ready, ${SECOND}?`);
  expect(boards()).toBe(0);
  ready();
  expect(boards()).toBe(2);
  expect(stat('Time')).toBe('0:40');
  expect(stat('Bid')).toBe('–');
  expect(screen.queryByText(new RegExp(`${cost + 3}|bid \\d|pass(ed)?$`))).toBeNull();
});

test.each([
  ['Easy', '30 s', '0:30'],
  ['Medium', '40 s', '0:40'],
  ['Hard', '50 s', '0:50'],
])('study time follows the difficulty: %s', (difficulty, label, time) => {
  // Saved by an earlier version, when 30 s was the default for every difficulty.
  const settings = { ...DEFAULT_SETTINGS, difficulty: 'any' };
  localStorage.setItem('royal-study/prefs', JSON.stringify({ settings, studySeconds: 30 }));
  render(<App />);
  fireEvent.click(screen.getByRole('radio', { name: 'Two players' }));
  fireEvent.click(screen.getByRole('radio', { name: difficulty }));
  expect(screen.getByRole<HTMLInputElement>('radio', { name: label }).checked).toBe(true);
  press('Start match');
  ready();
  expect(stat('Time')).toBe(time);
});

test('a longer study time is kept whatever the difficulty', () => {
  render(<App />);
  fireEvent.click(screen.getByRole('radio', { name: 'Two players' }));
  fireEvent.click(screen.getByRole('radio', { name: '2 min' }));
  fireEvent.click(screen.getByRole('radio', { name: 'Hard' }));
  press('Start match');
  ready();
  expect(stat('Time')).toBe('2:00');
});

test('the lower bid plays, wins the point, and that player goes on to the next card', () => {
  startMatch();
  studyAndBid(cost + 1);
  go(`Hand over to ${SECOND}`);
  studyAndBid(cost);
  expect(heading()).toBe(`${SECOND}, you play`);
  const bids = screen.getAllByRole('listitem').map((item) => item.textContent);
  expect(bids).toEqual([
    `${FIRST}${cost + 1} moves in 1.0 s`,
    `${SECOND}${cost} moves in 1.0 s`,
  ]);
  ready();
  solveCard();
  expect(screen.getByText(`${SECOND}’s point`)).toBeTruthy();
  expect(stat(SECOND)).toBe('1/6');
  go('Next card');
  expect(heading()).toBe(`Are you ready, ${SECOND}?`);
});

test('of two equal bids, the faster one plays, after another handover', () => {
  startMatch();
  studyAndBid(cost, 2000);
  go(`Hand over to ${SECOND}`);
  studyAndBid(cost, 5000);
  expect(heading()).toBe(`${FIRST} plays`);
  expect(boards()).toBe(0);
  go(`Hand over to ${FIRST}`);
  expect(heading()).toBe(`${FIRST}, you play`);
  ready();
  expect(screen.getByText(`${FIRST}: ${cost} moves`)).toBeTruthy();
});

test('the player who missed a result sees it first, with the moves, before the clock starts', () => {
  startMatch();
  studyAndBid(cost);
  go(`Hand over to ${SECOND}`);
  ready();
  go('Pass');
  go(`Hand over to ${FIRST}`);
  ready();
  solveCard();
  go('Next card');
  ready();
  go('Pass');
  go(`Hand over to ${SECOND}`);
  expect(screen.getByText(`Last card: ${FIRST}’s point`)).toBeTruthy();
  expect(screen.queryByText('Time')).toBeNull();
  press('Show moves');
  expect(screen.getByText(`Step 0 of ${cost}`)).toBeTruthy();
  for (let step = 0; step < cost; step++) press('Next step');
  expect(screen.getByText(`Step ${cost} of ${cost}`)).toBeTruthy();
  press('Done');
  wait(60_000);
  go(`${SECOND} is ready`);
  expect(stat('Time')).toBe('0:40');
});

test('running out of time counts as a pass, even with the app closed', () => {
  const { unmount } = startMatch();
  ready();
  wait(10_000);
  unmount();
  vi.setSystemTime(Date.now() + 5000);
  render(<App />);
  press(/Resume two-player match/);
  expect(stat('Time')).toBe('0:25');
  wait(25_100);
  expect(heading()).toBe('Time’s up');
  go(`Hand over to ${SECOND}`);
  ready();
  go('Pass');
  expect(screen.getByText('No point')).toBeTruthy();
  expect(stat(FIRST)).toBe('0/6');
  expect(stat(SECOND)).toBe('0/6');
});

test('a second tap does not carry on to the next screen', () => {
  startMatch();
  press(`${FIRST} is ready`);
  expect(boards()).toBe(0);
  ready();
  press('Bid');
  press('Pass');
  expect(boards()).toBe(2); // still studying
});

test('a match can be played to the end and looked back on', () => {
  startMatch();
  for (let turns = 0; turns < 100 && !screen.queryByText(/ wins!$/); turns++) {
    wait(800);
    const names = screen.getAllByRole('button').map((b) => b.textContent ?? '');
    const label = [/^Hand over/, /^Yes, give up/, /^Give up/, /^Bid$/, / is ready$/, /^See final/, /^Next card/]
      .map((pattern) => names.find((name) => pattern.test(name)))
      .find((name) => name !== undefined);
    press(label!);
  }
  expect(screen.getByText(/ wins!$/)).toBeTruthy();
  expect(localStorage.getItem('royal-study/two-player')).toBeNull();
  press('Look back at the last card');
  expect(screen.getByRole('region', { name: 'Round result' })).toBeTruthy();
  go('See final score');
  press('New game');
  expect(screen.queryByText(/Resume/)).toBeNull();
});

test('the computer opponents are grouped apart from the other choices', () => {
  render(<App />);
  const group = screen.getByRole('group', { name: 'Against the computer' });
  const names = within(group).getAllByRole('radio').map((radio) => radio.parentElement?.textContent);
  expect(names).toEqual(['Novice', 'Club', 'Master']);
});

test('names are never empty or the same', () => {
  expect(playerNames(['', ' '])).toEqual(['Player 1', 'Player 2']);
  expect(playerNames([' Sam ', 'sam'])).toEqual(['Sam', 'sam (2)']);
});
