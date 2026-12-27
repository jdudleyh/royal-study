import { encodePosition } from './board';
import { drawCard } from './cards';
import { applyMove, legalMoves } from './moves';
import { optimalCost } from './solver';
import { ALLOWED_OPS, applyTransform } from './transforms';
import type { Difficulty, Level, Piece, Position, Square, Step, TransformOp } from './types';

/** Two-player rules, RULES §5. Who or what controls each player is not decided here. */
export type Player = 0 | 1;

export type DuelSettings = Readonly<{
  level: Level;
  difficulty: Difficulty;
  /** First to this many points wins. */
  targetPoints: number;
  /** Time to answer a call. The UI runs the timer and dispatches `timeout`. */
  answerSeconds: number;
}>;

export type DuelAction =
  | Readonly<{ type: 'call'; player: Player; value: number }>
  | Readonly<{ type: 'challenge'; player: Player; value: number }>
  | Readonly<{ type: 'pass'; player: Player }>
  | Readonly<{ type: 'timeout' }>
  | Readonly<{ type: 'move'; player: Player; piece: Piece; to: Square }>
  | Readonly<{ type: 'transform'; player: Player; op: TransformOp }>
  | Readonly<{ type: 'giveUp'; player: Player }>
  | Readonly<{ type: 'nextRound' }>;

/** studying: nobody has called yet. answering: the other player may challenge. */
export type DuelPhase = 'studying' | 'answering' | 'executing' | 'roundOver' | 'gameOver';

export type Bid = Readonly<{ player: Player; value: number }>;

export type DuelResult = Readonly<{
  winner: Player;
  outcome: 'matched' | 'overBid' | 'gaveUp';
  movesUsed: number;
  optimal: number;
}>;

export type DuelRound = Readonly<{
  startBoard: Position;
  target: Position;
  /** The card as currently rotated and flipped. */
  card: Position;
  call: Bid | null;
  challenge: Bid | null;
  steps: readonly Step[];
  /** null until the round is over, so the optimal count can't leak early. */
  result: DuelResult | null;
}>;

/** Plain JSON-safe data, fully determined by (settings, seed, actionLog). */
export type DuelState = Readonly<{
  settings: DuelSettings;
  seed: number;
  rng: number;
  phase: DuelPhase;
  board: Position;
  scores: readonly [number, number];
  round: DuelRound;
  /** Finished rounds, including the current one once it is over. */
  history: readonly DuelRound[];
  actionLog: readonly DuelAction[];
}>;

export type DuelActionResult =
  | Readonly<{ ok: true; state: DuelState }>
  | Readonly<{ ok: false; reason: string }>;

export const DEFAULT_DUEL_SETTINGS: DuelSettings = {
  level: 1,
  difficulty: 'any',
  targetPoints: 6,
  answerSeconds: 60,
};

export function otherPlayer(player: Player): Player {
  return player === 0 ? 1 : 0;
}

/** The bid being executed: the challenge if there is one, or else the call. */
export function activeBid({ call, challenge }: DuelRound): Bid | null {
  return challenge ?? call;
}

function reject(reason: string): DuelActionResult {
  return { ok: false, reason };
}

function accept(state: DuelState): DuelActionResult {
  return { ok: true, state };
}

const isCount = (value: number) => Number.isInteger(value) && value >= 1;

/** Why this game can't be set up, or null. Saved games arrive as untyped data. */
function setupProblem(settings: DuelSettings, seed: number): string | null {
  if (typeof settings !== 'object' || settings === null) return 'settings must be an object';
  const { level, difficulty, targetPoints, answerSeconds } = settings;
  if (![1, 2, 3].includes(level)) return 'level must be 1, 2 or 3';
  if (!['any', 'easy', 'medium', 'hard'].includes(difficulty)) return 'unknown difficulty';
  if (!isCount(targetPoints)) return 'targetPoints must be a positive integer';
  if (!(Number.isFinite(answerSeconds) && answerSeconds > 0)) return 'answerSeconds must be positive';
  return Number.isInteger(seed) ? null : 'seed must be an integer';
}

function drawRound(
  { level, difficulty }: DuelSettings,
  rng: number,
  startBoard: Position,
): [DuelRound, number] {
  const [target, after] = drawCard(rng, { from: startBoard, level, difficulty });
  const round: DuelRound = {
    startBoard,
    target,
    card: target,
    call: null,
    challenge: null,
    steps: [],
    result: null,
  };
  return [round, after];
}

/** Throws on unusable settings; use `replayDuel` for untrusted data. */
export function createDuel(settings: DuelSettings, seed: number): DuelState {
  const problem = setupProblem(settings, seed);
  if (problem) throw new Error(problem);
  const [board, afterBoard] = drawCard(seed);
  const [round, rng] = drawRound(settings, afterBoard, board);
  return {
    settings,
    seed,
    rng,
    phase: 'studying',
    board,
    scores: [0, 0],
    round,
    history: [],
    actionLog: [],
  };
}

function endRound(state: DuelState, bid: Bid, outcome: DuelResult['outcome']): DuelState {
  const { startBoard, target, steps } = state.round;
  const winner = outcome === 'matched' ? bid.player : otherPlayer(bid.player);
  const optimal = optimalCost(startBoard, target, state.settings.level);
  const round: DuelRound = {
    ...state.round,
    result: { winner, outcome, movesUsed: steps.length, optimal },
  };
  const [first, second] = state.scores;
  return {
    ...state,
    phase: 'roundOver',
    scores: winner === 0 ? [first + 1, second] : [first, second + 1],
    round,
    history: [...state.history, round],
  };
}

function takeStep(state: DuelState, bid: Bid, step: Step, board: Position, card: Position) {
  const steps = [...state.round.steps, step];
  const next: DuelState = { ...state, board, round: { ...state.round, card, steps } };
  if (encodePosition(board) === encodePosition(card)) return endRound(next, bid, 'matched');
  // [HOUSE] The round ends as soon as the bid can no longer be kept.
  return steps.length >= bid.value ? endRound(next, bid, 'overBid') : next;
}

function execute(
  state: DuelState,
  action: Extract<DuelAction, { type: 'move' | 'transform' | 'giveUp' }>,
): DuelActionResult {
  const bid = activeBid(state.round);
  if (state.phase !== 'executing' || !bid) return reject('Nobody is executing');
  if (action.player !== bid.player) return reject('Only the player with the bid executes');
  if (action.type === 'giveUp') return accept(endRound(state, bid, 'gaveUp'));
  const { board, round } = state;
  if (action.type === 'transform') {
    const { op } = action;
    if (!ALLOWED_OPS[state.settings.level].includes(op)) {
      return reject('That transform is not allowed at this level');
    }
    return accept(
      takeStep(state, bid, { type: 'transform', op }, board, applyTransform(round.card, op)),
    );
  }
  const move = legalMoves(board).find((m) => m.piece === action.piece && m.to === action.to);
  if (!move) return reject('Illegal move');
  return accept(takeStep(state, bid, { type: 'move', move }, applyMove(board, move), round.card));
}

function reduce(state: DuelState, action: DuelAction): DuelActionResult {
  const { phase, round } = state;
  if ('player' in action && action.player !== 0 && action.player !== 1) {
    return reject('Unknown player');
  }
  switch (action.type) {
    case 'call': {
      const { player, value } = action;
      if (phase !== 'studying') return reject('Somebody has already called');
      if (!isCount(value)) return reject('A call must be a whole number above 0');
      return accept({ ...state, phase: 'answering', round: { ...round, call: { player, value } } });
    }
    case 'challenge': {
      const { player, value } = action;
      if (phase !== 'answering' || !round.call) return reject('There is no call to challenge');
      if (player === round.call.player) return reject('The caller may not bid again');
      if (!isCount(value)) return reject('A challenge must be a whole number above 0');
      if (value >= round.call.value) return reject('A challenge must be lower than the call');
      return accept({
        ...state,
        phase: 'executing',
        round: { ...round, challenge: { player, value } },
      });
    }
    case 'pass':
      if (phase !== 'answering') return reject('There is no call to answer');
      if (action.player === round.call?.player) return reject('Only the other player can pass');
      return accept({ ...state, phase: 'executing' });
    case 'timeout':
      if (phase !== 'answering') return reject('The timer only runs after a call');
      return accept({ ...state, phase: 'executing' });
    case 'move':
    case 'transform':
    case 'giveUp':
      return execute(state, action);
    case 'nextRound': {
      if (phase !== 'roundOver') return reject('The round is not over');
      if (isDuelDecided(state)) return accept({ ...state, phase: 'gameOver' });
      const [nextRound, rng] = drawRound(state.settings, state.rng, state.board);
      return accept({ ...state, phase: 'studying', rng, round: nextRound });
    }
    default: {
      const unknownAction: never = action; // compile error if a case is missing
      return reject(`Unknown action: ${JSON.stringify(unknownAction)}`);
    }
  }
}

export function isDuelDecided({ settings, scores }: DuelState): boolean {
  return Math.max(...scores) >= settings.targetPoints;
}

/** Applies one action. Invalid ones never throw and are not logged. */
export function applyDuelAction(state: DuelState, action: DuelAction): DuelActionResult {
  if (typeof action !== 'object' || action === null) return reject('An action must be an object');
  const result = reduce(state, action);
  if (!result.ok) return result;
  return accept({ ...result.state, actionLog: [...state.actionLog, action] });
}

/** Rebuilds a game from its action log. Safe for untrusted data. */
export function replayDuel(
  settings: DuelSettings,
  seed: number,
  actions: readonly DuelAction[],
): DuelActionResult {
  const problem = setupProblem(settings, seed);
  if (problem) return reject(problem);
  if (!Array.isArray(actions)) return reject('The action log must be a list');
  let state = createDuel(settings, seed);
  for (const [index, action] of actions.entries()) {
    const result = applyDuelAction(state, action);
    if (!result.ok) return reject(`Action ${index}: ${result.reason}`);
    state = result.state;
  }
  return accept(state);
}
