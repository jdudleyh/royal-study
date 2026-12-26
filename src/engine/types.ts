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
