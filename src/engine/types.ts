export type Piece = 'K' | 'Q' | 'R' | 'B' | 'N';

/** Row-major board index; row 0 is the top row. */
export type Square = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

export type Position = Readonly<Record<Piece, Square>>;

export type Move = Readonly<{ piece: Piece; from: Square; to: Square }>;

export type TransformOp = 'rotCW' | 'rotCCW' | 'flipH' | 'flipV';

/** The 8 ways a card can end up facing (dihedral group D4). rot90 is clockwise. */
export type Orientation =
  | 'identity'
  | 'rot90'
  | 'rot180'
  | 'rot270'
  | 'flipH'
  | 'flipV'
  | 'transpose'
  | 'antiTranspose';

export type Level = 1 | 2 | 3;

export type Mode = 'practice' | 'challenge';

/** How far away target cards are, RULES §6. 'any' has no band. */
export type Difficulty = 'any' | 'easy' | 'medium' | 'hard';

/** One given card, instead of cards drawn from the seed. */
export type Puzzle = Readonly<{ from: Position; target: Position }>;

export type Settings = Readonly<{
  level: Level;
  mode: Mode;
  /** null = no study timer. The UI runs the timer and dispatches `timeout`. */
  studyTimerSeconds: number | null;
  /** The game ends at this many points or this many target cards, whichever is first. */
  targetPoints: number;
  maxCards: number;
  /** Lowest optimal cost a target card may have. */
  minTargetDistance: number;
  difficulty: Difficulty;
  /** A shared puzzle to play as a one-card game, or null for a normal game. */
  puzzle: Puzzle | null;
  /** The cards of a shared game, each with its own starting position, or null. */
  cards: readonly Puzzle[] | null;
}>;

export type Action =
  | Readonly<{ type: 'bid'; value: number }>
  | Readonly<{ type: 'move'; piece: Piece; to: Square }>
  | Readonly<{ type: 'transform'; op: TransformOp }>
  | Readonly<{ type: 'undo' }>
  | Readonly<{ type: 'giveUp' }>
  | Readonly<{ type: 'timeout' }>
  | Readonly<{ type: 'nextRound' }>;

export type Phase = 'studying' | 'executing' | 'roundOver' | 'gameOver';

/** One paid step of a round. */
export type Step =
  | Readonly<{ type: 'move'; move: Move }>
  | Readonly<{ type: 'transform'; op: TransformOp }>;

export type RoundResult = Readonly<{
  outcome: 'matched' | 'gaveUp' | 'timedOut';
  movesUsed: number;
  optimal: number;
  point: boolean;
  /** The bid was too far above the optimal count to score. */
  bidTooHigh: boolean;
  /** The bid equaled the optimal count. */
  perfectRead: boolean;
}>;

export type Round = Readonly<{
  startBoard: Position;
  /** The card as drawn. */
  target: Position;
  /** The card as currently rotated and flipped. */
  card: Position;
  bid: number | null;
  /** Steps taken and not undone; their number is the move counter. */
  steps: readonly Step[];
  usedUndo: boolean;
  /** null until the round is over, so the optimal count can't leak early. */
  result: RoundResult | null;
}>;

/** Plain JSON-safe data, fully determined by (settings, seed, actionLog). */
export type GameState = Readonly<{
  settings: Settings;
  seed: number;
  rng: number;
  phase: Phase;
  board: Position;
  score: number;
  round: Round;
  /** Finished rounds, including the current one once it is over. */
  history: readonly Round[];
  actionLog: readonly Action[];
}>;
