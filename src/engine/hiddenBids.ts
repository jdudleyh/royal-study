import { encodePosition } from './board';
import { drawCard } from './cards';
import { otherPlayer } from './duel';
import type { Player } from './duel';
import { applyMove, legalMoves } from './moves';
import { int } from './rng';
import { optimalCost } from './solver';
import { ALLOWED_OPS, applyTransform } from './transforms';
import type { Difficulty, Level, Piece, Position, Square, Step, TransformOp } from './types';

/** Two players on one device, RULES §5 "hidden bids". */
export type HiddenSettings = Readonly<{
  level: Level;
  difficulty: Difficulty;
  /** First to this many points wins. */
  targetPoints: number;
  /** Study time for each player. The UI runs the timer and dispatches `timeout`. */
  studySeconds: number;
}>;

export type HiddenAction =
  /** The device goes to the player whose turn it is. */
  | Readonly<{ type: 'handOver' }>
  /** Shows the card and starts the player's study time. */
  | Readonly<{ type: 'study'; player: Player }>
  /** `ms` is how long the player took, as measured by the UI. */
  | Readonly<{ type: 'bid'; player: Player; value: number; ms: number }>
  | Readonly<{ type: 'pass'; player: Player }>
  | Readonly<{ type: 'timeout' }>
  | Readonly<{ type: 'move'; player: Player; piece: Piece; to: Square }>
  | Readonly<{ type: 'transform'; player: Player; op: TransformOp }>
  | Readonly<{ type: 'giveUp'; player: Player }>
  | Readonly<{ type: 'nextRound' }>;

/** ready: a player is about to study; neither may see the card. */
export type HiddenPhase = 'ready' | 'studying' | 'executing' | 'roundOver' | 'gameOver';

/** What a player decided about a card. */
export type Answer =
  | Readonly<{ player: Player; type: 'bid'; value: number; ms: number }>
  | Readonly<{ player: Player; type: 'pass' | 'timeout' }>;

export type HiddenBid = Extract<Answer, { type: 'bid' }>;

export type HiddenResult = Readonly<{
  /** null when neither player bid. */
  winner: Player | null;
  outcome: 'matched' | 'overBid' | 'gaveUp' | 'noBids';
  movesUsed: number;
  optimal: number;
}>;

export type HiddenRound = Readonly<{
  startBoard: Position;
  target: Position;
  /** The card as currently rotated and flipped. */
  card: Position;
  /** Who studies the card first. */
  first: Player;
  /** In the order given. The UI must not show the first one before there are two. */
  answers: readonly Answer[];
  steps: readonly Step[];
  /** null until the round is over, so the optimal count can't leak early. */
  result: HiddenResult | null;
}>;

/** Plain JSON-safe data, fully determined by (settings, seed, actionLog). */
export type HiddenState = Readonly<{
  settings: HiddenSettings;
  seed: number;
  rng: number;
  phase: HiddenPhase;
  board: Position;
  /** Who has the device. */
  holder: Player;
  scores: readonly [number, number];
  round: HiddenRound;
  /** Finished rounds, including the current one once it is over. */
  history: readonly HiddenRound[];
  actionLog: readonly HiddenAction[];
}>;

export type HiddenActionResult =
  | Readonly<{ ok: true; state: HiddenState }>
  | Readonly<{ ok: false; reason: string }>;

/** 'any' has one time for every card, so the clock doesn't give away how hard the card is. */
export const STUDY_SECONDS: Readonly<Record<Difficulty, number>> = {
  any: 40,
  easy: 30,
  medium: 40,
  hard: 50,
};

export const DEFAULT_HIDDEN_SETTINGS: HiddenSettings = {
  level: 1,
  difficulty: 'any',
  targetPoints: 6,
  studySeconds: STUDY_SECONDS.any,
};

/**
 * The bid that plays: the lower one, then the faster one, then the first player's.
 * null until both players have answered, or if neither bid.
 */
export function playingBid({ answers }: HiddenRound): HiddenBid | null {
  if (answers.length < 2) return null;
  const [first, second] = answers.filter((answer): answer is HiddenBid => answer.type === 'bid');
  if (!first || !second) return first ?? null;
  const secondPlays =
    second.value < first.value || (second.value === first.value && second.ms < first.ms);
  return secondPlays ? second : first;
}

/** Whose turn it is. If that player isn't the holder, the device must change hands. */
export function turnOf({ phase, round, holder }: HiddenState): Player {
  if (phase === 'ready' || phase === 'studying') {
    return round.answers.length === 0 ? round.first : otherPlayer(round.first);
  }
  if (phase === 'executing') return playingBid(round)?.player ?? holder;
  return holder;
}

/** The last card, if the player about to study hasn't seen how it ended; or null. */
export function unseenRound({ phase, round, history }: HiddenState): HiddenRound | null {
  // Whoever had the device when it ended goes first now, so only the second player missed it.
  return phase === 'ready' && round.answers.length === 1 ? (history.at(-1) ?? null) : null;
}

export function isHiddenDecided({ settings, scores }: HiddenState): boolean {
  return Math.max(...scores) >= settings.targetPoints;
}

function reject(reason: string): HiddenActionResult {
  return { ok: false, reason };
}

function accept(state: HiddenState): HiddenActionResult {
  return { ok: true, state };
}

const isCount = (value: number) => Number.isInteger(value) && value >= 1;

/** Why this game can't be set up, or null. Saved games arrive as untyped data. */
function setupProblem(settings: HiddenSettings, seed: number): string | null {
  if (typeof settings !== 'object' || settings === null) return 'settings must be an object';
  const { level, difficulty, targetPoints, studySeconds } = settings;
  if (![1, 2, 3].includes(level)) return 'level must be 1, 2 or 3';
  if (!['any', 'easy', 'medium', 'hard'].includes(difficulty)) return 'unknown difficulty';
  if (!isCount(targetPoints)) return 'targetPoints must be a positive integer';
  if (!isCount(studySeconds)) return 'studySeconds must be a positive integer';
  return Number.isInteger(seed) ? null : 'seed must be an integer';
}

function drawRound(
  { level, difficulty }: HiddenSettings,
  rng: number,
  startBoard: Position,
  first: Player,
): [HiddenRound, number] {
  const [target, after] = drawCard(rng, { from: startBoard, level, difficulty });
  const round = { startBoard, target, card: target, first, answers: [], steps: [], result: null };
  return [round, after];
}

/** Throws on unusable settings; use `replayHidden` for untrusted data. */
export function createHidden(settings: HiddenSettings, seed: number): HiddenState {
  const problem = setupProblem(settings, seed);
  if (problem) throw new Error(problem);
  const [coin, afterCoin] = int(seed, 2);
  const first: Player = coin === 0 ? 0 : 1;
  const [board, afterBoard] = drawCard(afterCoin);
  const [round, rng] = drawRound(settings, afterBoard, board, first);
  return {
    settings,
    seed,
    rng,
    phase: 'ready',
    board,
    holder: first,
    scores: [0, 0],
    round,
    history: [],
    actionLog: [],
  };
}

function endRound(state: HiddenState, outcome: HiddenResult['outcome']): HiddenState {
  const { startBoard, target, steps } = state.round;
  const bidder = playingBid(state.round)?.player ?? null;
  const winner = bidder === null || outcome === 'matched' ? bidder : otherPlayer(bidder);
  const optimal = optimalCost(startBoard, target, state.settings.level);
  const round: HiddenRound = {
    ...state.round,
    result: { winner, outcome, movesUsed: steps.length, optimal },
  };
  const [zero, one] = state.scores;
  return {
    ...state,
    phase: 'roundOver',
    scores: [zero + (winner === 0 ? 1 : 0), one + (winner === 1 ? 1 : 0)],
    round,
    history: [...state.history, round],
  };
}

function answer(state: HiddenState, given: Answer): HiddenActionResult {
  const answers = [...state.round.answers, given];
  const next: HiddenState = { ...state, round: { ...state.round, answers } };
  if (answers.length < 2) return accept({ ...next, phase: 'ready' });
  if (!playingBid(next.round)) return accept(endRound(next, 'noBids'));
  return accept({ ...next, phase: 'executing' });
}

function takeStep(state: HiddenState, bid: HiddenBid, step: Step): HiddenActionResult {
  const board = step.type === 'move' ? applyMove(state.board, step.move) : state.board;
  const card =
    step.type === 'transform' ? applyTransform(state.round.card, step.op) : state.round.card;
  const steps = [...state.round.steps, step];
  const next: HiddenState = { ...state, board, round: { ...state.round, card, steps } };
  if (encodePosition(board) === encodePosition(card)) return accept(endRound(next, 'matched'));
  return accept(steps.length >= bid.value ? endRound(next, 'overBid') : next);
}

function execute(
  state: HiddenState,
  action: Extract<HiddenAction, { type: 'move' | 'transform' | 'giveUp' }>,
): HiddenActionResult {
  const bid = playingBid(state.round);
  if (state.phase !== 'executing' || !bid) return reject('Nobody is executing');
  if (action.player !== bid.player) return reject('Only the player with the bid executes');
  if (state.holder !== bid.player) return reject('The device must be handed over first');
  if (action.type === 'giveUp') return accept(endRound(state, 'gaveUp'));
  if (action.type === 'transform') {
    const { op } = action;
    if (!ALLOWED_OPS[state.settings.level].includes(op)) {
      return reject('That transform is not allowed at this level');
    }
    return takeStep(state, bid, { type: 'transform', op });
  }
  const move = legalMoves(state.board).find((m) => m.piece === action.piece && m.to === action.to);
  return move ? takeStep(state, bid, { type: 'move', move }) : reject('Illegal move');
}

function reduce(state: HiddenState, action: HiddenAction): HiddenActionResult {
  const { phase, settings, holder } = state;
  const turn = turnOf(state);
  if ('player' in action && action.player !== 0 && action.player !== 1) {
    return reject('Unknown player');
  }
  switch (action.type) {
    case 'handOver':
      if (holder === turn) return reject('The right player has the device');
      return accept({ ...state, holder: turn });
    case 'study':
      if (phase !== 'ready') return reject('There is no card to study');
      if (action.player !== turn || holder !== turn) return reject('It is not your turn');
      return accept({ ...state, phase: 'studying' });
    case 'bid': {
      const { player, value, ms } = action;
      if (phase !== 'studying' || player !== turn) return reject('It is not your turn to bid');
      if (!isCount(value)) return reject('A bid must be a whole number above 0');
      if (!Number.isInteger(ms) || ms < 0 || ms > settings.studySeconds * 1000) {
        return reject('A bid must be made within the study time');
      }
      return answer(state, { player, type: 'bid', value, ms });
    }
    case 'pass':
      if (phase !== 'studying' || action.player !== turn) return reject('It is not your turn to pass');
      return answer(state, { player: action.player, type: 'pass' });
    case 'timeout':
      if (phase !== 'studying') return reject('The timer only runs while studying');
      return answer(state, { player: turn, type: 'timeout' });
    case 'move':
    case 'transform':
    case 'giveUp':
      return execute(state, action);
    case 'nextRound': {
      if (phase !== 'roundOver') return reject('The round is not over');
      if (isHiddenDecided(state)) return accept({ ...state, phase: 'gameOver' });
      const [round, rng] = drawRound(settings, state.rng, state.board, holder);
      return accept({ ...state, phase: 'ready', rng, round });
    }
    default: {
      const unknownAction: never = action; // compile error if a case is missing
      return reject(`Unknown action: ${JSON.stringify(unknownAction)}`);
    }
  }
}

/** Applies one action. Invalid ones never throw and are not logged. */
export function applyHiddenAction(state: HiddenState, action: HiddenAction): HiddenActionResult {
  if (typeof action !== 'object' || action === null) return reject('An action must be an object');
  const result = reduce(state, action);
  if (!result.ok) return result;
  return accept({ ...result.state, actionLog: [...state.actionLog, action] });
}

/** Rebuilds a game from its action log. Safe for untrusted data. */
export function replayHidden(
  settings: HiddenSettings,
  seed: number,
  actions: readonly HiddenAction[],
): HiddenActionResult {
  const problem = setupProblem(settings, seed);
  if (problem) return reject(problem);
  if (!Array.isArray(actions)) return reject('The action log must be a list');
  let state = createHidden(settings, seed);
  for (const [index, action] of actions.entries()) {
    const result = applyHiddenAction(state, action);
    if (!result.ok) return reject(`Action ${index}: ${result.reason}`);
    state = result.state;
  }
  return accept(state);
}
