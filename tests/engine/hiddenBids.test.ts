import { describe, expect, test } from 'vitest';
import { otherPlayer } from '../../src/engine/duel';
import type { Player } from '../../src/engine/duel';
import {
  DEFAULT_HIDDEN_SETTINGS,
  applyHiddenAction,
  createHidden,
  playingBid,
  replayHidden,
  turnOf,
  unseenRound,
} from '../../src/engine/hiddenBids';
import type { HiddenAction, HiddenSettings, HiddenState } from '../../src/engine/hiddenBids';
import { legalMoves } from '../../src/engine/moves';
import { solutionFrames, stepFrames } from '../../src/engine/solutionFrames';
import type { Level } from '../../src/engine/types';

const start = (settings: Partial<HiddenSettings> = {}, seed = 42) =>
  createHidden({ ...DEFAULT_HIDDEN_SETTINGS, ...settings }, seed);

function play(state: HiddenState, ...actions: HiddenAction[]): HiddenState {
  return actions.reduce((current, action) => {
    const result = applyHiddenAction(current, action);
    if (!result.ok) throw new Error(`${action.type}: ${result.reason}`);
    return result.state;
  }, state);
}

function expectRejected(state: HiddenState, action: unknown): void {
  const result = applyHiddenAction(state, action as HiddenAction);
  expect(result, JSON.stringify(action)).toEqual({ ok: false, reason: expect.any(String) });
}

const handOverIfNeeded = (state: HiddenState) =>
  state.holder === turnOf(state) ? state : play(state, { type: 'handOver' });

type Reply = readonly [value: number, ms: number] | 'pass' | 'timeout';

/** The player whose turn it is gets the device, studies, and answers. */
function reply(state: HiddenState, given: Reply): HiddenState {
  const player = turnOf(state);
  const studying = play(handOverIfNeeded(state), { type: 'study', player });
  if (given === 'timeout') return play(studying, { type: 'timeout' });
  if (given === 'pass') return play(studying, { type: 'pass', player });
  return play(studying, { type: 'bid', player, value: given[0], ms: given[1] });
}

/** Both answer, first player first, and the device goes to whoever plays. */
const bidBoth = (state: HiddenState, first: Reply, second: Reply) =>
  handOverIfNeeded(reply(reply(state, first), second));

function solution({ round, settings }: HiddenState, player: Player): HiddenAction[] {
  return solutionFrames(round.startBoard, round.target, settings.level).flatMap(
    ({ step }): HiddenAction[] => {
      if (!step) return [];
      if (step.type === 'transform') return [{ type: 'transform', player, op: step.op }];
      return [{ type: 'move', player, piece: step.move.piece, to: step.move.to }];
    },
  );
}

describe('bidding, RULES §5 hidden bids', () => {
  test('a random player goes first', () => {
    const firsts = Array.from({ length: 50 }, (_, seed) => start({}, seed).round.first);
    expect(new Set(firsts)).toEqual(new Set([0, 1]));
    const state = start();
    expect(state.holder).toBe(state.round.first);
  });

  test.each<[string, Reply, Reply, 'first' | 'second']>([
    ['the lower bid plays', [7, 100], [6, 9000], 'second'],
    ['the lower bid plays, whoever made it', [5, 9000], [6, 100], 'first'],
    ['the faster of two equal bids plays', [6, 5000], [6, 4999], 'second'],
    ['the first of two equally fast bids plays', [6, 5000], [6, 5000], 'first'],
    ['a pass leaves the other bid to play', 'pass', [9, 100], 'second'],
    ['running out of time counts as a pass', [9, 100], 'timeout', 'first'],
  ])('%s', (_name, first, second, expected) => {
    const state = bidBoth(start(), first, second);
    const { round } = state;
    const player = expected === 'first' ? round.first : otherPlayer(round.first);
    expect(state).toMatchObject({ phase: 'executing', holder: player });
    expect(playingBid(round)?.player).toBe(player);
    expectRejected(state, { type: 'giveUp', player: otherPlayer(player) });
  });

  test('if neither bids, nobody scores and a new card is drawn for the same board', () => {
    const state = bidBoth(start(), 'pass', 'timeout');
    expect(state).toMatchObject({ phase: 'roundOver', scores: [0, 0] });
    expect(state.round.result).toMatchObject({ winner: null, outcome: 'noBids', movesUsed: 0 });
    const next = play(state, { type: 'nextRound' });
    expect(next.board).toEqual(state.board);
    expect(next.round.target).not.toEqual(state.round.target);
    expect(next.round.first).toBe(otherPlayer(state.round.first));
  });

  test('only the player with the device and the turn may act', () => {
    const state = start();
    const { first } = state.round;
    const second = otherPlayer(first);
    expectRejected(state, { type: 'handOver' });
    expectRejected(state, { type: 'study', player: second });
    expectRejected(state, { type: 'bid', player: first, value: 5, ms: 1 }); // hasn't seen it
    const answered = reply(state, [5, 1]);
    expectRejected(answered, { type: 'study', player: second }); // not handed over yet
    expectRejected(answered, { type: 'study', player: first });
    const studying = play(answered, { type: 'handOver' }, { type: 'study', player: second });
    expectRejected(studying, { type: 'bid', player: first, value: 4, ms: 1 });
    const done = play(studying, { type: 'pass', player: second });
    const { piece, to } = legalMoves(done.board)[0]!;
    const move = { type: 'move', player: first, piece, to };
    expectRejected(done, move); // still with the second player
    play(done, { type: 'handOver' }, move as HiddenAction);
  });

  test('a bid must be a whole number, made in time', () => {
    const state = start({ studySeconds: 30 });
    const player = state.round.first;
    const studying = play(state, { type: 'study', player });
    for (const value of [0, -1, 1.5, null]) {
      expectRejected(studying, { type: 'bid', player, value, ms: 1 });
    }
    for (const ms of [-1, 0.5, 30_001, undefined]) {
      expectRejected(studying, { type: 'bid', player, value: 5, ms });
    }
    play(studying, { type: 'bid', player, value: 5, ms: 30_000 });
  });
});

describe('playing the bid', () => {
  test.each([1, 2, 3] as Level[])('keeping it wins the point at level %i', (level) => {
    const state = start({ level });
    const player = otherPlayer(state.round.first);
    const plan = solution(state, player);
    const end = play(bidBoth(state, 'pass', [plan.length, 1]), ...plan);
    expect(end.scores[player]).toBe(1);
    expect(end.round.result).toEqual({
      winner: player,
      outcome: 'matched',
      movesUsed: plan.length,
      optimal: plan.length,
    });
  });

  test('it is lost as soon as it cannot be kept, even to a player who passed', () => {
    const state = start();
    const player = state.round.first;
    const plan = solution(state, player);
    const short = play(bidBoth(state, [plan.length - 1, 1], 'pass'), ...plan.slice(0, -2));
    expect(short.phase).toBe('executing');
    const over = play(short, plan.at(-2)!);
    expect(over.round.result).toMatchObject({ winner: otherPlayer(player), outcome: 'overBid' });
  });
});

describe('from card to card', () => {
  test('whoever has the device goes first, and the other sees the result before the card', () => {
    const state = start();
    const second = otherPlayer(state.round.first);
    const over = play(bidBoth(state, [9, 1], [8, 1]), { type: 'giveUp', player: second });
    expect(over.holder).toBe(second);
    const next = play(over, { type: 'nextRound' });
    expect(next.round.first).toBe(second);
    expect(unseenRound(state)).toBeNull();
    expect(unseenRound(next)).toBeNull();
    const waiting = reply(next, 'pass');
    expect(unseenRound(waiting)).toEqual(over.round);
    expect(unseenRound(reply(start(), 'pass'))).toBeNull(); // no card before the first
  });

  test('the next card starts from where the pieces stand', () => {
    const state = bidBoth(start(), [9, 1], 'pass');
    const player = state.holder;
    const { piece, to } = legalMoves(state.board)[0]!;
    const moved = play(state, { type: 'move', player, piece, to }, { type: 'giveUp', player });
    expect(play(moved, { type: 'nextRound' }).round.startBoard).toEqual(moved.board);
    const { startBoard, target, steps } = moved.round;
    expect(stepFrames(startBoard, target, steps).at(-1)?.board).toEqual(moved.board);
  });

  test('the first to 6 points wins, and the game can be replayed', () => {
    let state = start();
    while (state.phase !== 'gameOver') {
      state = bidBoth(state, [9, 1], [9, 2]);
      state = play(state, { type: 'giveUp', player: state.holder }, { type: 'nextRound' });
    }
    expect(Math.max(...state.scores)).toBe(6);
    expectRejected(state, { type: 'nextRound' });
    expect(replayHidden(state.settings, state.seed, state.actionLog)).toEqual({ ok: true, state });
  });
});

test('corrupt data is reported, not thrown', () => {
  const good = DEFAULT_HIDDEN_SETTINGS;
  const bad: unknown[] = [
    null,
    {},
    { ...good, level: 4 },
    { ...good, difficulty: 'x' },
    { ...good, studySeconds: 0 },
    { ...good, targetPoints: 0 },
  ];
  for (const settings of bad) {
    expect(replayHidden(settings as HiddenSettings, 1, []).ok).toBe(false);
  }
  expect(replayHidden(good, 1.5, []).ok).toBe(false);
  expect(replayHidden(good, 1, null as unknown as HiddenAction[]).ok).toBe(false);
  for (const action of [null, 'x', {}, { type: 'study', player: 2 }]) expectRejected(start(), action);
});
