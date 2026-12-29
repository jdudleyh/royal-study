import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { PIECES, SQUARES } from '../../src/engine/board';
import { DEFAULT_SETTINGS, createGame } from '../../src/engine/game';
import { legalMoves } from '../../src/engine/moves';
import { solve } from '../../src/engine/solver';
import type { GameState, Square } from '../../src/engine/types';
import { App } from '../../src/ui/App';
import { PIECE_NAMES, squareName } from '../../src/ui/notation';

// Presses faster than any person; tests/ui/accidentalTaps.test.tsx covers the real thing.
vi.mock('../../src/ui/useSettled', () => ({ useSettled: () => true }));

const SEED = 42;
const LEVEL_NAMES = { 1: /^1:/, 2: /^2:/, 3: /^3:/ } as const;

beforeEach(() => localStorage.clear());
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const press = (name: RegExp | string) => fireEvent.click(screen.getByRole('button', { name }));
const square = (at: Square) =>
  screen.getByRole('button', { name: new RegExp(`^${squareName(at)},`) });
const boardLabels = () => SQUARES.map((at) => square(at).getAttribute('aria-label'));
const stat = (name: string) => screen.getByText(name, { selector: 'dt' }).nextSibling?.textContent;

/** Starts a game through the settings screen and returns the same game from the engine. */
function startGame(level: 1 | 2 | 3 = 1, choose: RegExp[] = []): GameState {
  render(<App />);
  fireEvent.click(screen.getByRole('radio', { name: LEVEL_NAMES[level] }));
  for (const name of choose) fireEvent.click(screen.getByRole('radio', { name }));
  fireEvent.change(screen.getByRole('textbox'), { target: { value: String(SEED) } });
  press('Start game');
  return createGame({ ...DEFAULT_SETTINGS, level }, SEED);
}

function bidExactly(bid: number): void {
  while (Number(screen.getByRole('status').textContent) < bid) press('One more');
  while (Number(screen.getByRole('status').textContent) > bid) press('One less');
  press('Lock in bid');
}

function makeFirstMove(game: GameState): void {
  const move = legalMoves(game.board)[0]!;
  fireEvent.click(square(move.from));
  fireEvent.click(square(move.to));
}

describe('a round', () => {
  test('goes from bid to moves to a scored result, then to the next card', () => {
    const game = startGame();
    const { cost, moves } = solve(game.board, game.round.target, 1);
    expect(screen.queryByText('Optimal')).toBeNull();
    bidExactly(cost);
    for (const { from, to } of moves) {
      fireEvent.click(square(from));
      fireEvent.click(square(to));
    }
    const result = within(screen.getByRole('region', { name: 'Round result' }));
    expect(result.getByText('Solved: 1 point')).toBeTruthy();
    expect(result.getByText(/Perfect read/)).toBeTruthy();
    expect(stat('Score')).toBe('1/6');

    press('Next card');
    expect(stat('Card')).toBe('2/10');
    expect(stat('Bid')).toBe('–');
  });

  test('a bid too far above optimal scores nothing and says why', () => {
    const game = startGame();
    const { cost, moves } = solve(game.board, game.round.target, 1);
    bidExactly(cost + 2);
    for (const { from, to } of moves) {
      fireEvent.click(square(from));
      fireEvent.click(square(to));
    }
    expect(screen.getByText('Solved, but your bid was too high')).toBeTruthy();
    expect(stat('Score')).toBe('0/6');
  });

  test('pieces cannot be picked up before the bid', () => {
    const game = startGame();
    fireEvent.click(square(game.board.K));
    expect(square(game.board.K).getAttribute('aria-pressed')).toBe('false');
  });

  test('giving up needs a confirmation', () => {
    startGame();
    press('Lock in bid');
    press('Give up');
    press('Keep playing');
    expect(screen.queryByRole('region', { name: 'Round result' })).toBeNull();
    press('Give up');
    press('Yes, give up');
    expect(screen.getByText('Card given up')).toBeTruthy();
  });
});

describe('card difficulty', () => {
  const targetLabel = () =>
    screen.getByRole('img', { name: /^Target card/ }).getAttribute('aria-label')!;

  test('is used for the cards and remembered', () => {
    startGame(1, [/^Hard$/]);
    const { round } = createGame({ ...DEFAULT_SETTINGS, difficulty: 'hard' }, SEED);
    for (const piece of PIECES) {
      expect(targetLabel()).toContain(`${PIECE_NAMES[piece]} ${squareName(round.target[piece])}`);
    }
    cleanup();
    render(<App />);
    expect(screen.getByRole<HTMLInputElement>('radio', { name: 'Hard' }).checked).toBe(true);
  });

  test('games and settings saved before it existed still load', () => {
    startGame(2);
    press('Lock in bid');
    const target = targetLabel();
    cleanup();
    for (const key of ['royal-study/game', 'royal-study/prefs']) {
      const saved = JSON.parse(localStorage.getItem(key)!) as { settings: object };
      const settings = { ...saved.settings, difficulty: undefined };
      localStorage.setItem(key, JSON.stringify({ ...saved, settings }));
    }
    render(<App />);
    expect(screen.getByRole<HTMLInputElement>('radio', { name: 'Any' }).checked).toBe(true);
    expect(screen.getByRole<HTMLInputElement>('radio', { name: /^2:/ }).checked).toBe(true);
    press(/Resume game/);
    expect(targetLabel()).toBe(target);
  });
});

describe('appearance', () => {
  const chosen = (name: string) =>
    screen.getByRole<HTMLInputElement>('radio', { name }).checked;
  const pick = (name: string) => fireEvent.click(screen.getByRole('radio', { name }));

  test('changes at once, from the start screen or during a game, and is remembered', () => {
    startGame();
    press('Lock in bid');
    const board = boardLabels();
    press('Menu');
    expect(chosen('Auto')).toBe(true);
    pick('Dark');
    expect(document.documentElement.dataset.theme).toBe('dark');
    press('Back to the board');
    expect(boardLabels()).toEqual(board);

    cleanup();
    render(<App />);
    expect(chosen('Dark')).toBe(true);
    pick('Auto');
    expect(document.documentElement.dataset.theme).toBe('light'); // jsdom has no dark mode
  });
});

describe('show solution', () => {
  const steps = () => screen.getByRole('status').textContent;

  test('steps through an optimal solution, only after the round', () => {
    const game = startGame(3);
    expect(screen.queryByRole('button', { name: 'Show solution' })).toBeNull();
    press('Lock in bid');
    makeFirstMove(game);
    expect(screen.queryByRole('button', { name: 'Show solution' })).toBeNull();
    press('Give up');
    press('Yes, give up');
    const boardAtEnd = boardLabels();
    const optimal = Number(stat('Optimal'));

    press('Show solution');
    expect(steps()).toBe(`Step 0 of ${optimal}Start`);
    expect(square(game.board.K).getAttribute('aria-label')).toMatch(/king$/);
    for (let step = 1; step <= optimal; step++) press('Next step');
    expect(steps()).toMatch(new RegExp(`^Step ${optimal} of ${optimal}`));
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Next step' }).disabled).toBe(true);
    const card = screen.getByRole('img', { name: /^Target card/ }).getAttribute('aria-label')!;
    for (const piece of PIECES) {
      const [, at] = new RegExp(`${PIECE_NAMES[piece]} (\\w\\d)`).exec(card)!;
      expect(screen.getByRole('button', { name: `${at}, ${PIECE_NAMES[piece]}` })).toBeTruthy();
    }

    // Watching changes nothing: the pieces are back, and the next card follows on.
    press('Done');
    expect(boardLabels()).toEqual(boardAtEnd);
    press('Next card');
    expect(boardLabels()).toEqual(boardAtEnd);
  });

  test('arrow keys step and Escape closes, without starting the next card', () => {
    startGame();
    press('Lock in bid');
    press('Give up');
    press('Yes, give up');
    press('Show solution');
    const key = (name: string) => fireEvent.keyDown(document.body, { key: name });
    key('ArrowLeft');
    expect(steps()).toMatch(/^Step 0/);
    key('ArrowRight');
    key('ArrowRight');
    expect(steps()).toMatch(/^Step 2/);
    key('ArrowLeft');
    expect(steps()).toMatch(/^Step 1/);
    key('Enter');
    expect(steps()).toMatch(/^Step 1/);
    key('Escape');
    expect(screen.getByRole('button', { name: 'Next card' })).toBeTruthy();
  });
});

describe('tapping', () => {
  test('a square that is not highlighted moves nothing and deselects', () => {
    const game = startGame();
    press('Lock in bid');
    const reachable = new Set(legalMoves(game.board).filter((m) => m.piece === 'K').map((m) => m.to));
    const occupied = new Set(PIECES.map((piece) => game.board[piece]));
    const blocked = SQUARES.find((at) => !reachable.has(at) && !occupied.has(at))!;
    const before = boardLabels();

    fireEvent.click(square(game.board.K));
    expect(square(game.board.K).getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(square(blocked));
    expect(boardLabels()).toEqual(before);
    expect(stat('Moves')).toBe('0');
  });

  test('undo takes a move back in practice, and is missing in challenge', () => {
    const game = startGame();
    press('Lock in bid');
    const before = boardLabels();
    makeFirstMove(game);
    expect(stat('Moves')).toBe('1');
    press('Undo');
    expect(boardLabels()).toEqual(before);
    expect(stat('Moves')).toBe('0');

    cleanup();
    localStorage.clear();
    startGame(1, [/Challenge/]);
    press('Lock in bid');
    expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull();
  });
});

describe('card buttons', () => {
  test.each([
    [1, 0, 0],
    [2, 2, 0],
    [3, 2, 2],
  ] as const)('level %i shows %i rotate and %i flip buttons', (level, rotates, flips) => {
    startGame(level);
    expect(screen.queryAllByRole('button', { name: /^Rotate card/ })).toHaveLength(rotates);
    expect(screen.queryAllByRole('button', { name: /^Flip card/ })).toHaveLength(flips);
  });

  test('turn the card and cost a move', () => {
    startGame(3);
    press('Lock in bid');
    const label = () => screen.getByRole('img', { name: /^Target card/ }).getAttribute('aria-label');
    const before = label();
    press(/^Flip card left/);
    expect(label()).not.toBe(before);
    expect(stat('Moves')).toBe('1');
  });
});

describe('keyboard', () => {
  test('Enter confirms the bid even with a stepper button focused; R rotates', () => {
    startGame(2);
    fireEvent.keyDown(screen.getByRole('button', { name: 'One more' }), { key: 'Enter' });
    expect(stat('Bid')).toBe('6');
    fireEvent.keyDown(document.body, { key: 'r' });
    expect(stat('Moves')).toBe('1');
    fireEvent.keyDown(document.body, { key: 'r', ctrlKey: true });
    expect(stat('Moves')).toBe('1');
  });
});

describe('saving', () => {
  test('choices are kept without starting a game, but just looking saves nothing', () => {
    const { unmount } = render(<App />);
    expect(localStorage.getItem('royal-study/prefs')).toBeNull();
    for (const name of [/^2:/, /^Hard$/, /^Master$/]) {
      fireEvent.click(screen.getByRole('radio', { name }));
    }
    unmount();
    render(<App />);
    for (const name of [/^2:/, /^Hard$/, /^Master$/]) {
      expect(screen.getByRole<HTMLInputElement>('radio', { name }).checked).toBe(true);
    }
  });

  test('a reload offers the game back exactly as it was', () => {
    const game = startGame();
    press('Lock in bid');
    makeFirstMove(game);
    const before = boardLabels();

    cleanup();
    render(<App />);
    press(/Resume game/);
    expect(boardLabels()).toEqual(before);
    expect(stat('Moves')).toBe('1');
    expect(stat('Bid')).toBe('6');
  });

  test('corrupt data is ignored', () => {
    for (const data of ['{', 'null', '{"settings":{"level":9},"seed":1,"actionLog":[]}']) {
      localStorage.setItem('royal-study/game', data);
      localStorage.setItem('royal-study/prefs', data);
      render(<App />);
      expect(screen.queryByRole('button', { name: /Resume game/ })).toBeNull();
      expect(screen.getByRole('button', { name: 'Start game' })).toBeTruthy();
      cleanup();
    }
  });

  test('the game works when storage is blocked', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    const game = startGame();
    press('Lock in bid');
    makeFirstMove(game);
    expect(stat('Moves')).toBe('1');
    press('Menu');
    press(/^Leave/);
    expect(screen.getByRole('button', { name: /Resume game/ })).toBeTruthy();
  });
});

describe('stats', () => {
  const row = (label: string) =>
    within(screen.getByRole('row', { name: new RegExp(`^${label}`) }))
      .getAllByRole('cell')
      .map((cell) => cell.textContent);

  test('appear after a round, and reopening the round does not count it twice', () => {
    startGame();
    expect(screen.queryByText('Your stats')).toBeNull();
    press('Lock in bid');
    press('Give up');
    press('Yes, give up');
    for (let reload = 0; reload < 2; reload++) {
      cleanup();
      render(<App />);
      expect(row('Cards played')).toEqual(['1']);
      expect(row('Points scored')).toEqual(['0%']);
      expect(row('Moves above optimal')).toEqual(['–']);
      expect(row('Games finished')).toEqual(['0']);
      press(/Resume game/);
    }
  });

  test('count a finished game once', () => {
    startGame(2, [/^5$/]);
    for (let card = 1; card <= 5; card++) {
      press('Lock in bid');
      press('Give up');
      press('Yes, give up');
      press(card < 5 ? 'Next card' : 'See final score');
    }
    press('New game');
    expect(screen.getByRole('columnheader', { name: 'Level 2' })).toBeTruthy();
    expect(row('Games finished')).toEqual(['1']);
    expect(row('Cards played')).toEqual(['5']);
  });
});

describe('study timer', () => {
  test('ends the round when it runs out', () => {
    vi.useFakeTimers();
    startGame(1, [/^60 s/]);
    expect(stat('Time')).toBe('1:00');
    act(() => vi.advanceTimersByTime(30_000));
    expect(stat('Time')).toBe('0:30');
    act(() => vi.advanceTimersByTime(30_500));
    expect(screen.getByText('Time ran out')).toBeTruthy();
  });

  test('keeps running while the page is closed', () => {
    vi.useFakeTimers();
    startGame(1, [/^60 s/]);
    cleanup();
    vi.setSystemTime(Date.now() + 61_000);
    render(<App />);
    press(/Resume game/);
    expect(screen.getByText('Time ran out')).toBeTruthy();
  });

  test('stops at the bid', () => {
    vi.useFakeTimers();
    startGame(1, [/^60 s/]);
    press('Lock in bid');
    act(() => vi.advanceTimersByTime(90_000));
    expect(screen.queryByText('Time ran out')).toBeNull();
  });
});

describe('game over', () => {
  test('shows the totals after the last card and is not offered again', () => {
    startGame(1, [/^5$/]);
    for (let card = 1; card <= 5; card++) {
      press('Lock in bid');
      press('Give up');
      press('Yes, give up');
      press(card < 5 ? 'Next card' : 'See final score');
    }
    expect(screen.getByRole('heading', { name: 'Game over' })).toBeTruthy();
    press('New game');
    expect(screen.queryByRole('button', { name: /Resume game/ })).toBeNull();
  });
});
