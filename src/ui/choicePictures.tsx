import type { Difficulty, Level, Piece } from '../engine/types';
import { Character } from './Character';
import { Shape } from './Pieces';

/** The pieces who stand for a choice: asleep, until it is chosen. */
export const portrait = (...pieces: readonly Piece[]) =>
  function Portrait(chosen: boolean) {
    return (
      <i className="stage">
        {pieces.map((piece, index) => (
          <Character key={index} piece={piece} awake={chosen} />
        ))}
      </i>
    );
  };

const TURN = 'M52 7a21 21 0 0 1 9 17M56 20l5 5 4-6';
const FLIP = 'M20 50h30M25 45l-5 5 5 5M45 45l5 5-5 5';

/** What a level lets you do: move a piece, turn the card, or turn and flip it. */
export const levelPicture = (level: Level) =>
  function LevelPicture() {
    return (
      <svg className="level-picture" viewBox="0 0 70 58" aria-hidden="true">
        {level === 1 ? (
          <>
            <g className="character" transform="translate(-4 6)">
              <Shape piece="N" />
              <rect x="11" y="37" width="26" height="5" rx="1.5" />
            </g>
            <path className="arrow" d="M40 30h24M57 23l7 7-7 7" />
          </>
        ) : (
          <>
            <g className={`turning level-${level}`}>
              <rect className="paper" x="18" y="6" width="34" height="34" rx="4" />
              <g className="ink" transform="translate(18.2 6.5) scale(0.7)">
                <Shape piece="N" plain />
                <rect x="11" y="37" width="26" height="5" rx="1.5" />
              </g>
            </g>
            <path className="arrow" d={TURN} />
            {level === 3 && <path className="arrow" d={FLIP} />}
          </>
        )}
      </svg>
    );
  };

const PIPS: Readonly<Record<Difficulty, number>> = { any: 0, easy: 1, medium: 2, hard: 3 };

/** One to three filled squares, or three half-filled ones for "any". */
export const difficultyPicture = (difficulty: Difficulty) =>
  function DifficultyPicture() {
    return (
      <svg className="pips" viewBox="0 0 38 12" aria-hidden="true">
        {[0, 1, 2].map((index) => {
          const x = 1 + index * 13;
          return (
            <g key={index}>
              {difficulty === 'any' && <path className="filled" d={`M${x} 11V1h10z`} />}
              <rect
                className={index < PIPS[difficulty] ? 'filled' : undefined}
                x={x}
                y="1"
                width="10"
                height="10"
              />
            </g>
          );
        })}
      </svg>
    );
  };
