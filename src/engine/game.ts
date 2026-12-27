import { PIECES, SQUARES, encodePosition, isLegalPosition } from './board';
import { DIFFICULTY_BANDS, drawCard } from './cards';
import { applyMove, legalMoves } from './moves';
import { optimalCost } from './solver';
import { ALLOWED_OPS, applyTransform } from './transforms';
import type {
  Action,
  GameState,
  Piece,
  Position,
  Puzzle,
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
  difficulty: 'any',
  puzzle: null,
  cards: null,
};

/** How far above the optimal count a bid may be and still score, RULES §5. */
export const MAX_BID_ABOVE_OPTIMAL = 1;

/** Allowed range for `minTargetDistance`. RULES §6 rejects anything closer than 3. */
export const LOWEST_MIN_TARGET_DISTANCE = 3;
/** At every level, every board has a target at least this far away. */
export const HIGHEST_MIN_TARGET_DISTANCE = 8;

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

function isPosition(value: Position): boolean {
  return (
    typeof value === 'object' &&
    value !== null &&
    PIECES.every((piece) => SQUARES.includes(value[piece])) &&
    isLegalPosition(value)
  );
}

function puzzleProblem(puzzle: Puzzle): string | null {
  if (typeof puzzle !== 'object' || puzzle === null) return 'a puzzle must be an object';
  if (!isPosition(puzzle.from) || !isPosition(puzzle.target)) return 'puzzle positions must be legal';
  if (encodePosition(puzzle.from) === encodePosition(puzzle.target)) return 'puzzle is already solved';
  return null;
}

function givenCardsProblem({ puzzle, cards, maxCards }: Settings): string | null {
  if (puzzle !== null && cards !== null) return 'puzzle and cards cannot be combined';
  if (puzzle !== null) {
    return puzzleProblem(puzzle) ?? (maxCards === 1 ? null : 'maxCards must be 1 with a puzzle');
  }
  if (cards === null) return null;
  if (!Array.isArray(cards)) return 'cards must be a list or null';
  if (maxCards !== cards.length) return 'maxCards must be the number of cards';
  for (const card of cards as readonly Puzzle[]) {
    const problem = puzzleProblem(card);
    if (problem) return problem;
  }
  return null;
}

/**
 * Why these settings can't be used, or null if they can. Checks even what the types
 * promise, because saved games and share links arrive as untyped data.
 */
export function settingsProblem(settings: Settings): string | null {
  if (typeof settings !== 'object' || settings === null) return 'settings must be an object';
  const { level, mode, studyTimerSeconds, targetPoints, maxCards, minTargetDistance, difficulty } =
    settings;
  const isPositiveInteger = (value: number) => Number.isInteger(value) && value >= 1;
  if (![1, 2, 3].includes(level)) return 'level must be 1, 2 or 3';
  if (!['practice', 'challenge'].includes(mode)) return 'mode must be practice or challenge';
  if (studyTimerSeconds !== null && !(Number.isFinite(studyTimerSeconds) && studyTimerSeconds > 0)) {
    return 'studyTimerSeconds must be positive or null';
  }
  if (!isPositiveInteger(targetPoints)) return 'targetPoints must be a positive integer';
  if (!isPositiveInteger(maxCards)) return 'maxCards must be a positive integer';
  if (
    !Number.isInteger(minTargetDistance) ||
    minTargetDistance < LOWEST_MIN_TARGET_DISTANCE ||
    minTargetDistance > HIGHEST_MIN_TARGET_DISTANCE
  ) {
    return `minTargetDistance must be an integer from ${LOWEST_MIN_TARGET_DISTANCE} to ${HIGHEST_MIN_TARGET_DISTANCE}`;
  }
  if (!Object.keys(DIFFICULTY_BANDS).includes(difficulty)) {
    return 'difficulty must be any, easy, medium or hard';
  }
  // A higher minimum could leave a band without cards.
  if (difficulty !== 'any' && minTargetDistance !== LOWEST_MIN_TARGET_DISTANCE) {
    return `minTargetDistance must be ${LOWEST_MIN_TARGET_DISTANCE} with a difficulty band`;
  }
  return givenCardsProblem(settings);
}

function setupProblem(settings: Settings, seed: number): string | null {
  return settingsProblem(settings) ?? (Number.isInteger(seed) ? null : 'seed must be an integer');
}

function newRound(startBoard: Position, target: Position): Round {
  return { startBoard, target, card: target, bid: null, steps: [], usedUndo: false, result: null };
}

function drawRound(settings: Settings, rng: number, board: Position): [Round, number] {
  const [target, after] = drawCard(rng, {
    from: board,
    level: settings.level,
    minDistance: settings.minTargetDistance,
    difficulty: settings.difficulty,
  });
  return [newRound(board, target), after];
}

/**
 * Starts a solo game, RULES §5: one card sets up the board, the next is the target.
 * A shared puzzle or game brings both itself.
 * Throws on unusable settings; use `replay` for untrusted data.
 */
export function createGame(settings: Settings, seed: number): GameState {
  const problem = setupProblem(settings, seed);
  if (problem) throw new Error(problem);
  const puzzle = settings.puzzle ?? settings.cards?.[0];
  const [board, afterBoard] = puzzle ? [puzzle.from, seed] : drawCard(seed);
  const [round, rng] = puzzle
    ? [newRound(board, puzzle.target), afterBoard]
    : drawRound(settings, afterBoard, board);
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
  const bidTooHigh = bid !== null && bid > optimal + MAX_BID_ABOVE_OPTIMAL;
  const keptBid = outcome === 'matched' && bid !== null && movesUsed <= bid;
  const point = keptBid && !bidTooHigh && !usedUndo;
  const round: Round = {
    ...state.round,
    result: { outcome, movesUsed, optimal, point, bidTooHigh, perfectRead: bid === optimal },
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

/** Whether enough points or cards have been reached to end the game, RULES §5. */
export function isGameDecided({ settings, score, history }: GameState): boolean {
  return score >= settings.targetPoints || history.length >= settings.maxCards;
}

/** Goes to the next card, or to gameOver if the round just finished was the last. */
function nextRound(state: GameState): ActionResult {
  if (state.phase !== 'roundOver') return reject('The round is not over');
  if (isGameDecided(state)) return accept({ ...state, phase: 'gameOver' });
  const given = state.settings.cards?.[state.history.length];
  if (given) {
    // RULES §6: a shared game doesn't chain; everyone starts this card from here.
    return accept({
      ...state,
      phase: 'studying',
      board: given.from,
      round: newRound(given.from, given.target),
    });
  }
  const [round, rng] = drawRound(state.settings, state.rng, state.board);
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
    default: {
      const unknownAction: never = action; // compile error if a case is missing
      return reject(`Unknown action: ${JSON.stringify(unknownAction)}`);
    }
  }
}

/** Applies one action. Only accepted actions are added to the action log. */
export function applyAction(state: GameState, action: Action): ActionResult {
  if (typeof action !== 'object' || action === null) return reject('An action must be an object');
  const result = reduce(state, action);
  if (!result.ok) return result;
  return accept({ ...result.state, actionLog: [...state.actionLog, action] });
}

/**
 * Rebuilds a game from its action log. Safe for untrusted data: bad settings, or the
 * first invalid action, give a reason instead of throwing.
 */
export function replay(
  settings: Settings,
  seed: number,
  actions: readonly Action[],
): ActionResult {
  const problem = setupProblem(settings, seed);
  if (problem) return reject(problem);
  if (!Array.isArray(actions)) return reject('The action log must be a list');
  let state = createGame(settings, seed);
  for (const [index, action] of actions.entries()) {
    const result = applyAction(state, action);
    if (!result.ok) return reject(`Action ${index}: ${result.reason}`);
    state = result.state;
  }
  return accept(state);
}
