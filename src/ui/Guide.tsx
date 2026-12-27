import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { decodePosition } from '../engine/board';
import { DEFAULT_DUEL_SETTINGS } from '../engine/duel';
import { DEFAULT_SETTINGS, MAX_BID_ABOVE_OPTIMAL } from '../engine/game';
import { applyMove, legalMoves } from '../engine/moves';
import { applyTransform } from '../engine/transforms';
import type { Piece, Position, Square } from '../engine/types';
import { Board } from './Board';
import { MiniBoard } from './MiniBoard';
import { describePosition } from './notation';
import { markGuideSeen } from './persistence';
import { useModalKeys } from './useModalKeys';
import { usePieceSelection } from './usePieceSelection';
import { useSettled } from './useSettled';

const START = decodePosition('54601');
/** One rook move away from START. */
const CARD = decodePosition('54801');
/** Every piece has good moves to show, and the bishop and queen can go a long way. */
const PRACTICE = decodePosition('32706');

const PIECE_MOVES: Readonly<Record<Piece, string>> = {
  K: 'The king moves one square in any direction.',
  Q: 'The queen moves any distance in a straight line or diagonally.',
  R: 'The rook moves any distance in a straight line, but not diagonally.',
  B: 'The bishop moves any distance diagonally.',
  N: 'The knight moves in an L: two squares one way, then one to the side. It can jump over pieces.',
};

function Figure({ label, position }: { label: string; position: Position }) {
  return (
    <figure>
      <div className="card" role="img" aria-label={`${label}: ${describePosition(position)}`}>
        <MiniBoard position={position} />
      </div>
      <figcaption>{label}</figcaption>
    </figure>
  );
}

function Goal() {
  return (
    <>
      <div className="guide-figures">
        <Figure label="Your board" position={START} />
        <Figure label="The card" position={CARD} />
      </div>
      <div className="guide-text">
        <p>
          Move the pieces on your board until they stand exactly as on the card, in as few moves as
          you can.
        </p>
        <p>Here it takes one move: the rook goes from the left corner to the right.</p>
      </div>
    </>
  );
}

function Moves() {
  const [board, setBoard] = useState(PRACTICE);
  const pieces = usePieceSelection(board, true, (piece: Piece, to: Square) => {
    const move = legalMoves(board).find((legal) => legal.piece === piece && legal.to === to);
    if (move) setBoard(applyMove(board, move));
  });
  return (
    <>
      <Board
        position={board}
        active
        selected={pieces.selected}
        destinations={pieces.destinations}
        onTap={pieces.tap}
        onSelect={pieces.select}
        onDrop={pieces.drop}
      />
      <div className="guide-text">
        <p>Pieces move as in chess, but never capture. Only the knight can pass over others.</p>
        <p className="guide-try" role="status">
          {pieces.selected
            ? PIECE_MOVES[pieces.selected]
            : 'Try it: tap a piece to see where it can go, then tap a dot to move it.'}
        </p>
      </div>
    </>
  );
}

function Bidding() {
  return (
    <>
      <div className="guide-text">
        <p>
          Before you touch a piece, study the card and <strong>bid</strong>: say how many moves you
          need. Then play it out.
        </p>
        <p>
          At Level 2 you can also rotate the card, and at Level 3 flip it horizontally or vertically
          too. Each rotation or flip costs one move, so count it in your bid.
        </p>
      </div>
      <div className="guide-figures turns">
        <Figure label="The card" position={CARD} />
        <Figure label="Rotated" position={applyTransform(CARD, 'rotCW')} />
        <Figure label="Flipped horizontally" position={applyTransform(CARD, 'flipH')} />
        <Figure label="Flipped vertically" position={applyTransform(CARD, 'flipV')} />
      </div>
    </>
  );
}

/** Examples for a card that can be solved in this many moves. */
const FEWEST = 6;
const HIGHEST_BID = FEWEST + MAX_BID_ABOVE_OPTIMAL;
const EXAMPLES: readonly { bid: number; used: number; result: string; scores: boolean }[] = [
  { bid: FEWEST, used: FEWEST, result: 'Point', scores: true },
  { bid: HIGHEST_BID, used: HIGHEST_BID, result: 'Point', scores: true },
  { bid: FEWEST, used: FEWEST + 1, result: 'Over your bid', scores: false },
  { bid: HIGHEST_BID + 1, used: FEWEST, result: 'Bid too high', scores: false },
];

function Scoring() {
  return (
    <>
      <table className="guide-examples">
        <caption>If the fewest possible is {FEWEST}</caption>
        <thead>
          <tr>
            <th scope="col">Bid</th>
            <th scope="col">Moves</th>
            <th scope="col">Result</th>
          </tr>
        </thead>
        <tbody>
          {EXAMPLES.map(({ bid, used, result, scores }) => (
            <tr key={result + bid} className={scores ? 'scores' : undefined}>
              <td>{bid}</td>
              <td>{used}</td>
              <td>{result}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="guide-text">
        <p>
          <strong>Solo:</strong> you get a point if you keep your bid, it was at most{' '}
          {MAX_BID_ABOVE_OPTIMAL} above the fewest possible, and you didn’t use undo. The next card
          starts from where your pieces stand. Reach {DEFAULT_SETTINGS.targetPoints} points before
          the cards run out.
        </p>
        <p>
          <strong>Against the computer:</strong> the first to call a number has the bid. The other
          can challenge with a lower one, or pass. Keep your bid to win the point; miss it and the
          other player gets it. First to {DEFAULT_DUEL_SETTINGS.targetPoints} wins.
        </p>
        <p>
          <strong>Two players:</strong> pass one device back and forth. Each of you studies the card
          alone and bids in secret. The lower bid plays, or the faster one if they’re equal. Points
          work as against the computer.
        </p>
      </div>
    </>
  );
}

const STEPS: readonly { title: string; content: () => ReactNode }[] = [
  { title: 'Match the card', content: Goal },
  { title: 'How pieces move', content: Moves },
  { title: 'Bid first', content: Bidding },
  { title: 'Scoring', content: Scoring },
];

/** How to play. `note` warns about a clock that keeps running behind it. */
export function Guide({ note, onClose }: { note?: string; onClose: () => void }) {
  const [index, setIndex] = useState(0);
  const isLast = index === STEPS.length - 1;
  /** So a hurried second tap on Next doesn't close the guide. */
  const settled = useSettled(String(index));
  const { title, content: Content } = STEPS[index]!;

  useEffect(markGuideSeen, []);
  useModalKeys(onClose);

  return (
    <div className="overlay">
      <section className="guide" role="dialog" aria-modal="true" aria-labelledby="guide-title">
        <header>
          <h2 id="guide-title">{title}</h2>
          <button type="button" className="icon-button" aria-label="Close" onClick={onClose}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </header>
        {note && <p className="guide-note">{note}</p>}
        <div key={index} className="guide-body">
          <Content />
        </div>
        <footer>
          <button type="button" disabled={index === 0} onClick={() => setIndex(index - 1)}>
            Back
          </button>
          <span>
            {index + 1} of {STEPS.length}
          </span>
          <button
            type="button"
            className="primary"
            autoFocus
            disabled={isLast && !settled}
            onClick={() => (isLast ? onClose() : setIndex(index + 1))}
          >
            {isLast ? 'Done' : 'Next'}
          </button>
        </footer>
      </section>
    </div>
  );
}
