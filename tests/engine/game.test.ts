import { describe, expect, test } from 'vitest';
import { allLegalPositions } from '../../src/engine/cards';
import { legalMoves } from '../../src/engine/moves';
import {
  DEFAULT_SETTINGS,
  HIGHEST_MIN_TARGET_DISTANCE,
  LOWEST_MIN_TARGET_DISTANCE,
  applyAction,
  createGame,
  replay,
} from '../../src/engine/game';
import { distance, optimalCost, solve } from '../../src/engine/solver';
import type { Action, GameState, Level, Settings } from '../../src/engine/types';

const LEVELS: readonly Level[] = [1, 2, 3];

function start(settings: Partial<Settings> = {}, seed = 42): GameState {
  return createGame({ ...DEFAULT_SETTINGS, ...settings }, seed);
}

function play(state: GameState, ...actions: Action[]): GameState {
  return actions.reduce((current, action) => {
    const result = applyAction(current, action);
    if (!result.ok) throw new Error(`${action.type}: ${result.reason}`);
    return result.state;
  }, state);
}

function expectRejected(state: GameState, action: Action): void {
  expect(applyAction(state, action)).toEqual({ ok: false, reason: expect.any(String) });
}

function optimalBid(state: GameState): Action {
  const { startBoard, target } = state.round;
  return { type: 'bid', value: optimalCost(startBoard, target, state.settings.level) };
}

/** The solver's plan for the current round, as actions. */
function plan(state: GameState): Action[] {
  const { transformOps, moves } = solve(state.board, state.round.card, state.settings.level);
  return [
    ...transformOps.map((op): Action => ({ type: 'transform', op })),
    ...moves.map(({ piece, to }): Action => ({ type: 'move', piece, to })),
  ];
}

/** A move there and back: costs 2 and changes nothing. */
function wastedMoves(state: GameState): Action[] {
  const { piece, from, to } = legalMoves(state.board)[0]!;
  return [
    { type: 'move', piece, to },
    { type: 'move', piece, to: from },
  ];
}

describe('createGame', () => {
  test('sets up the board for free and starts studying a target', () => {
    const state = start();
    expect(state.phase).toBe('studying');
    expect(state.score).toBe(0);
    expect(state.round.startBoard).toEqual(state.board);
    expect(state.round.steps).toEqual([]);
    expect(state.round.result).toBeNull();
    expect(optimalCost(state.board, state.round.target, 1)).toBeGreaterThanOrEqual(3);
  });

  test('rejects settings that cannot work', () => {
    const bad: Partial<Settings>[] = [
      { targetPoints: 0 },
      { maxCards: 1.5 },
      { studyTimerSeconds: 0 },
      { minTargetDistance: LOWEST_MIN_TARGET_DISTANCE - 1 },
      { minTargetDistance: HIGHEST_MIN_TARGET_DISTANCE + 1 },
      { difficulty: 'other' as Settings['difficulty'] },
      { difficulty: 'easy', minTargetDistance: LOWEST_MIN_TARGET_DISTANCE + 1 },
      { level: 4 as Level },
      { mode: 'other' as Settings['mode'] },
    ];
    for (const settings of bad) expect(() => start(settings)).toThrow();
    expect(() => start({}, Number.NaN)).toThrow();
  });

  test('never allows targets closer than 3, RULES §6', () => {
    expect(LOWEST_MIN_TARGET_DISTANCE).toBe(3);
  });

  test('can always find a target at the highest minimum distance', { timeout: 30_000 }, () => {
    // Checked for every board once; a sample keeps the test fast. Level 3 is the
    // hardest case, because extra transforms only bring targets closer.
    const boards = allLegalPositions().filter((_, index) => index % 160 === 0);
    const stuck = boards.filter(
      (board) =>
        !allLegalPositions().some(
          (target) => optimalCost(board, target, 3) >= HIGHEST_MIN_TARGET_DISTANCE,
        ),
    );
    expect(stuck).toEqual([]);
  });
});

describe('a full game', () => {
  test('draws every card from the chosen difficulty band', () => {
    let state = start({ level: 3, difficulty: 'hard' });
    for (let card = 1; card <= 5; card++) {
      expect(distance(state.board, state.round.target)).toBeGreaterThanOrEqual(9);
      state = play(state, optimalBid(state), ...plan(state), { type: 'nextRound' });
    }
  });

  test.each(LEVELS)('played with solver plans scores every round at level %i', (level) => {
    let state = start({ level });
    for (let round = 1; round <= 6; round++) {
      state = play(state, optimalBid(state), ...plan(state));
      expect(state.phase).toBe('roundOver');
      expect(state.score).toBe(round);
      expect(state.round.result).toMatchObject({
        outcome: 'matched',
        movesUsed: state.round.bid,
        optimal: state.round.bid,
        point: true,
        perfectRead: true,
      });
      state = play(state, { type: 'nextRound' });
    }
    expect(state.phase).toBe('gameOver');
    expect(state.history).toHaveLength(6);
    expectRejected(state, { type: 'nextRound' });
  });

  test('ends after the last card when the points are not reached', () => {
    let state = start();
    for (let card = 1; card <= 10; card++) {
      expect(state.phase).toBe('studying');
      state = play(state, { type: 'bid', value: 5 }, { type: 'giveUp' }, { type: 'nextRound' });
    }
    expect(state.phase).toBe('gameOver');
    expect(state.score).toBe(0);
    expect(state.history).toHaveLength(10);
  });
});

describe('bids', () => {
  test.each(LEVELS)('may be 1 above optimal and still score, but not 2, at level %i', (level) => {
    const state = start({ level });
    const optimal = optimalCost(state.board, state.round.target, level);
    const outcome = (bid: number) => play(state, { type: 'bid', value: bid }, ...plan(state));

    const close = outcome(optimal + 1);
    expect(close.score).toBe(1);
    expect(close.round.result).toEqual({
      outcome: 'matched',
      movesUsed: optimal,
      optimal,
      point: true,
      bidTooHigh: false,
      perfectRead: false,
    });

    const tooHigh = outcome(optimal + 2);
    expect(tooHigh.score).toBe(0);
    expect(tooHigh.round.result).toMatchObject({ outcome: 'matched', point: false, bidTooHigh: true });
  });

  test('a bid that is too high gives no hint before the round ends', () => {
    const state = start();
    const result = applyAction(state, { type: 'bid', value: 99 });
    expect(result.ok && result.state.round.result).toBeNull();
  });

  test('an impossible bid is accepted, and passing it costs the point but not the round', () => {
    const state = start();
    const actions = plan(state);
    const nearlyDone = play(state, { type: 'bid', value: 1 }, ...actions.slice(0, -1));
    expect(nearlyDone.round.steps.length).toBeGreaterThan(1);
    expect(nearlyDone.phase).toBe('executing');
    expect(nearlyDone.round.result).toBeNull();
    const done = play(nearlyDone, ...actions.slice(-1));
    expect(done.phase).toBe('roundOver');
    expect(done.score).toBe(0);
    expect(done.round.result).toMatchObject({ outcome: 'matched', point: false });
  });

  test('must be positive whole numbers, once per round', () => {
    const state = start();
    for (const value of [0, -1, 2.5, Number.NaN, Infinity]) {
      expectRejected(state, { type: 'bid', value });
    }
    expectRejected(play(state, { type: 'bid', value: 5 }), { type: 'bid', value: 6 });
  });
});

describe('moves and transforms', () => {
  test('are rejected before the bid', () => {
    const state = start({ level: 3 });
    const { piece, to } = legalMoves(state.board)[0]!;
    expectRejected(state, { type: 'move', piece, to });
    expectRejected(state, { type: 'transform', op: 'rotCW' });
    expectRejected(state, { type: 'giveUp' });
  });

  test('an illegal move is rejected', () => {
    const state = play(start(), { type: 'bid', value: 5 });
    expectRejected(state, { type: 'move', piece: 'K', to: state.board.Q });
  });

  test('transforms depend on the level and cost 1 each, even wasted ones', () => {
    const bid: Action = { type: 'bid', value: 5 };
    const flip: Action = { type: 'transform', op: 'flipH' };
    const rotate: Action = { type: 'transform', op: 'rotCW' };
    expectRejected(play(start({ level: 1 }), bid), rotate);
    expectRejected(play(start({ level: 2 }), bid), flip);
    expect(play(start({ level: 2 }), bid, rotate).round.steps).toHaveLength(1);
    const flippedTwice = play(start({ level: 3 }), bid, flip, flip);
    expect(flippedTwice.round.steps).toHaveLength(2);
    expect(flippedTwice.round.card).toEqual(flippedTwice.round.target);
  });
});

describe('mixing moves and transforms', () => {
  /** A level 3 game whose first optimal plan has both transforms and 2 or more moves. */
  function mixedGame(): { state: GameState; transforms: Action[]; moves: Action[] } {
    for (let seed = 1; seed <= 100; seed++) {
      const state = start({ level: 3 }, seed);
      const actions = plan(state);
      const transforms = actions.filter((action) => action.type === 'transform');
      const moves = actions.filter((action) => action.type === 'move');
      if (transforms.length > 0 && moves.length > 1) return { state, transforms, moves };
    }
    throw new Error('No mixed plan found');
  }

  test('a round can end on a transform', () => {
    const { state, transforms, moves } = mixedGame();
    const nearlyDone = play(state, optimalBid(state), ...moves, ...transforms.slice(0, -1));
    expect(nearlyDone.phase).toBe('executing');
    const done = play(nearlyDone, ...transforms.slice(-1));
    expect(done.phase).toBe('roundOver');
    expect(done.round.result).toMatchObject({ outcome: 'matched', point: true });
  });

  test('transforms can come between moves', () => {
    const { state, transforms, moves } = mixedGame();
    const done = play(
      state,
      optimalBid(state),
      ...moves.slice(0, 1),
      ...transforms,
      ...moves.slice(1),
    );
    expect(done.round.result).toMatchObject({ outcome: 'matched', point: true });
  });
});

describe('undo', () => {
  test('takes back moves and transforms, lowering the counter', () => {
    const before = play(start({ level: 3 }), { type: 'bid', value: 9 });
    const steps: Action[] = [
      { type: 'transform', op: 'rotCW' },
      { type: 'transform', op: 'rotCCW' },
      { type: 'transform', op: 'flipH' },
      { type: 'transform', op: 'flipV' },
      wastedMoves(before)[0]!,
    ];
    for (const step of steps) {
      const after = play(before, step);
      expect(after.round.steps).toHaveLength(1);
      const undone = play(after, { type: 'undo' });
      expect(undone.board).toEqual(before.board);
      expect(undone.round).toEqual({ ...before.round, usedUndo: true });
    }
  });

  test('means the round cannot score', () => {
    const state = start();
    const done = play(
      state,
      optimalBid(state),
      wastedMoves(state)[0]!,
      { type: 'undo' },
      ...plan(state),
    );
    expect(done.round.result).toMatchObject({ outcome: 'matched', point: false, perfectRead: true });
    expect(done.score).toBe(0);
    expect(play(done, { type: 'nextRound' }).round.usedUndo).toBe(false);
  });

  test('is rejected with nothing to undo, and always in challenge mode', () => {
    expectRejected(play(start(), { type: 'bid', value: 5 }), { type: 'undo' });
    const challenge = start({ mode: 'challenge' });
    const moved = play(challenge, { type: 'bid', value: 5 }, wastedMoves(challenge)[0]!);
    expectRejected(moved, { type: 'undo' });
  });
});

describe('losing a round', () => {
  test('giving up fails it and reveals the optimal count', () => {
    const state = start();
    const done = play(state, { type: 'bid', value: 12 }, { type: 'giveUp' });
    expect(done.phase).toBe('roundOver');
    expect(done.round.result).toMatchObject({
      outcome: 'gaveUp',
      optimal: optimalCost(state.board, state.round.target, 1),
      point: false,
    });
  });

  test('a timeout fails it while studying, only if the timer is on', () => {
    const timed = start({ studyTimerSeconds: 60 });
    const done = play(timed, { type: 'timeout' });
    expect(done.round.result).toMatchObject({ outcome: 'timedOut', point: false, perfectRead: false });
    expectRejected(play(timed, { type: 'bid', value: 5 }), { type: 'timeout' });
    expectRejected(start(), { type: 'timeout' });
  });
});

describe('chaining', () => {
  test('keeps the pieces where they are, also after giving up', () => {
    const state = start();
    const moved = play(state, { type: 'bid', value: 5 }, wastedMoves(state)[0]!, { type: 'giveUp' });
    const next = play(moved, { type: 'nextRound' });
    expect(next.board).toEqual(moved.board);
    expect(next.board).not.toEqual(state.board);
    expect(next.round.startBoard).toEqual(next.board);
    expect(optimalCost(next.board, next.round.target, 1)).toBeGreaterThanOrEqual(3);
  });
});

describe('replay', () => {
  function playedGame(): GameState {
    let state = start({ level: 3 }, 7);
    state = play(state, optimalBid(state), ...plan(state), { type: 'nextRound' });
    state = play(state, { type: 'bid', value: 4 }, wastedMoves(state)[0]!, { type: 'undo' });
    return play(state, { type: 'giveUp' }, { type: 'nextRound' });
  }

  test('reproduces an identical state, also from saved JSON', () => {
    const state = playedGame();
    const saved = JSON.parse(JSON.stringify(state)) as GameState;
    expect(saved).toEqual(state);
    expect(replay(saved.settings, saved.seed, saved.actionLog)).toEqual({ ok: true, state });
  });

  test('same seed gives the same game, another seed does not', () => {
    expect(start({}, 7)).toEqual(start({}, 7));
    expect(start({}, 7).board).not.toEqual(start({}, 8).board);
  });

  test('reports an invalid log instead of throwing', () => {
    const { settings, seed, actionLog } = playedGame();
    expect(replay(settings, seed, actionLog.slice(1)).ok).toBe(false);
  });

  test('reports corrupt data instead of throwing', () => {
    const { settings, seed, actionLog } = playedGame();
    const rejected = { ok: false, reason: expect.any(String) };
    const badSettings: unknown[] = [
      null,
      {},
      { ...settings, level: 4 },
      { ...settings, level: '3' },
      { ...settings, mode: 'other' },
      { ...settings, studyTimerSeconds: '60' },
      { ...settings, maxCards: 0 },
      { ...settings, minTargetDistance: 1 },
    ];
    for (const bad of badSettings) {
      expect(replay(bad as Settings, seed, actionLog)).toEqual(rejected);
    }
    for (const bad of [null, '7', 1.5]) {
      expect(replay(settings, bad as number, actionLog)).toEqual(rejected);
    }
    expect(replay(settings, seed, null as unknown as Action[])).toEqual(rejected);
  });

  test('unknown or malformed actions are rejected', () => {
    const state = play(start({ level: 3 }), { type: 'bid', value: 5 });
    const badActions: unknown[] = [
      null,
      'undo',
      {},
      { type: 'other' },
      { type: 'move', piece: 'P', to: 0 },
      { type: 'move', piece: 'K', to: 99 },
      { type: 'transform', op: 'spin' },
    ];
    for (const bad of badActions) expectRejected(state, bad as Action);
    expectRejected(start(), { type: 'bid', value: '5' } as unknown as Action);
  });

  test('a rejected action leaves the state and its log untouched', () => {
    const state = start();
    const before = JSON.stringify(state);
    expectRejected(state, { type: 'undo' });
    play(state, { type: 'bid', value: 5 });
    expect(JSON.stringify(state)).toBe(before);
  });
});
