import { encodePosition } from './board';
import { drawCard } from './cards';
import { applyMove, legalMoves } from './moves';
import { optimalCost } from './solver';
import { ALLOWED_OPS, applyTransform } from './transforms';
import type {
  Action,
  GameState,
  Piece,
  Position,
  Round,
  RoundResult,
  Settings,
  Square,
  Step,
  TransformOp,
} from './types';

export const DEFAULT_SETTINGS: Settings = {
  level: 1,
  mode: 'practice',
  studyTimerSeconds: null,
  targetPoints: 6,
  maxCards: 10,
  minTargetDistance: 3,
};

/** At every level, every board has a target at least this far away. */
export const MAX_MIN_TARGET_DISTANCE = 8;

/** Invalid actions never throw: they return a reason and leave the game unchanged. */
export type ActionResult =
  | Readonly<{ ok: true; state: GameState }>
  | Readonly<{ ok: false; reason: string }>;

const INVERSE_OP: Readonly<Record<TransformOp, TransformOp>> = {
  rotCW: 'rotCCW',
  rotCCW: 'rotCW',
  flipH: 'flipH',
  flipV: 'flipV',
};

function reject(reason: string): ActionResult {
  return { ok: false, reason };
}

function accept(state: GameState): ActionResult {
  return { ok: true, state };
}

function checkSettings(settings: Settings): void {
  const { studyTimerSeconds, targetPoints, maxCards, minTargetDistance } = settings;
  const isPositiveInteger = (value: number) => Number.isInteger(value) && value >= 1;
  if (studyTimerSeconds !== null && !(studyTimerSeconds > 0)) {
    throw new Error('studyTimerSeconds must be positive or null');
  }
  if (!isPositiveInteger(targetPoints)) throw new Error('targetPoints must be a positive integer');
  if (!isPositiveInteger(maxCards)) throw new Error('maxCards must be a positive integer');
  if (!isPositiveInteger(minTargetDistance) || minTargetDistance > MAX_MIN_TARGET_DISTANCE) {
    throw new Error(`minTargetDistance must be an integer from 1 to ${MAX_MIN_TARGET_DISTANCE}`);
  }
}

function drawRound(settings: Settings, rng: number, board: Position): [Round, number] {
  const [target, after] = drawCard(rng, {
    from: board,
    level: settings.level,
    minDistance: settings.minTargetDistance,
  });
  const round: Round = {
    startBoard: board,
    target,
    card: target,
    bid: null,
    steps: [],
    usedUndo: false,
    result: null,
  };
  return [round, after];
}

/** Starts a solo game, RULES §5: one card sets up the board, the next is the target. */
export function createGame(settings: Settings, seed: number): GameState {
  checkSettings(settings);
  const [board, afterBoard] = drawCard(seed);
  const [round, rng] = drawRound(settings, afterBoard, board);
  return {
    settings,
    seed,
    rng,
    phase: 'studying',
    board,
    score: 0,
    round,
    history: [],
    actionLog: [],
  };
}

function endRound(state: GameState, outcome: RoundResult['outcome']): GameState {
  const { startBoard, target, bid, steps, usedUndo } = state.round;
  const optimal = optimalCost(startBoard, target, state.settings.level);
  const movesUsed = steps.length;
  const point = outcome === 'matched' && bid !== null && movesUsed <= bid && !usedUndo;
  const round: Round = {
    ...state.round,
    result: { outcome, movesUsed, optimal, point, perfectRead: bid === optimal },
  };
  return {
    ...state,
    phase: 'roundOver',
    score: state.score + (point ? 1 : 0),
    round,
    history: [...state.history, round],
  };
}

/** Records a paid step, and ends the round if the board now matches the card. */
function takeStep(state: GameState, step: Step, board: Position, card: Position): GameState {
  const next: GameState = {
    ...state,
    board,
    round: { ...state.round, card, steps: [...state.round.steps, step] },
  };
  return encodePosition(board) === encodePosition(card) ? endRound(next, 'matched') : next;
}

function placeBid(state: GameState, value: number): ActionResult {
  if (state.phase !== 'studying') return reject('Bids are only allowed while studying');
  if (!Number.isInteger(value) || value < 1) return reject('A bid must be a whole number above 0');
  // RULES §5: an impossibly low bid is accepted without comment.
  return accept({ ...state, phase: 'executing', round: { ...state.round, bid: value } });
}

function movePiece(state: GameState, piece: Piece, to: Square): ActionResult {
  if (state.phase !== 'executing') return reject('Pieces only move after the bid');
  const move = legalMoves(state.board).find((m) => m.piece === piece && m.to === to);
  if (!move) return reject('Illegal move');
  const board = applyMove(state.board, move);
  return accept(takeStep(state, { type: 'move', move }, board, state.round.card));
}

function transformCard(state: GameState, op: TransformOp): ActionResult {
  if (state.phase !== 'executing') return reject('The card only turns after the bid');
  if (!ALLOWED_OPS[state.settings.level].includes(op)) {
    return reject('That transform is not allowed at this level');
  }
  const card = applyTransform(state.round.card, op);
  return accept(takeStep(state, { type: 'transform', op }, state.board, card));
}

/** RULES §3: practice only; takes back one step, and the round can no longer score. */
function undo(state: GameState): ActionResult {
  if (state.settings.mode !== 'practice') return reject('Undo is only allowed in practice mode');
  if (state.phase !== 'executing') return reject('Undo is only allowed while executing');
  const last = state.round.steps.at(-1);
  if (!last) return reject('Nothing to undo');
  const round: Round = {
    ...state.round,
    steps: state.round.steps.slice(0, -1),
    usedUndo: true,
  };
  if (last.type === 'move') {
    return accept({ ...state, board: { ...state.board, [last.move.piece]: last.move.from }, round });
  }
  return accept({
    ...state,
    round: { ...round, card: applyTransform(round.card, INVERSE_OP[last.op]) },
  });
}

function giveUp(state: GameState): ActionResult {
  if (state.phase !== 'executing') return reject('Giving up is only allowed while executing');
  return accept(endRound(state, 'gaveUp'));
}

function timeOut(state: GameState): ActionResult {
  if (state.settings.studyTimerSeconds === null) return reject('The study timer is off');
  if (state.phase !== 'studying') return reject('The study timer only runs while studying');
  return accept(endRound(state, 'timedOut'));
}

/** Goes to the next card, or to gameOver if the round just finished was the last. */
function nextRound(state: GameState): ActionResult {
  if (state.phase !== 'roundOver') return reject('The round is not over');
  const { settings, score, history } = state;
  if (score >= settings.targetPoints || history.length >= settings.maxCards) {
    return accept({ ...state, phase: 'gameOver' });
  }
  const [round, rng] = drawRound(settings, state.rng, state.board);
  return accept({ ...state, phase: 'studying', rng, round });
}

function reduce(state: GameState, action: Action): ActionResult {
  switch (action.type) {
    case 'bid':
      return placeBid(state, action.value);
    case 'move':
      return movePiece(state, action.piece, action.to);
    case 'transform':
      return transformCard(state, action.op);
    case 'undo':
      return undo(state);
    case 'giveUp':
      return giveUp(state);
    case 'timeout':
      return timeOut(state);
    case 'nextRound':
      return nextRound(state);
  }
}

/** Applies one action. Only accepted actions are added to the action log. */
export function applyAction(state: GameState, action: Action): ActionResult {
  const result = reduce(state, action);
  if (!result.ok) return result;
  return accept({ ...result.state, actionLog: [...state.actionLog, action] });
}

/** Rebuilds a game from its action log. Stops at the first action that is invalid. */
export function replay(
  settings: Settings,
  seed: number,
  actions: readonly Action[],
): ActionResult {
  let state = createGame(settings, seed);
  for (const [index, action] of actions.entries()) {
    const result = applyAction(state, action);
    if (!result.ok) return reject(`Action ${index} (${action.type}): ${result.reason}`);
    state = result.state;
  }
  return accept(state);
}
