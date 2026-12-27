import { decodePosition, encodePosition } from './board';
import type { GameState, Level, Mode, Puzzle } from './types';

/** For example "1-65401-01457": level, starting position, target card. */
export function encodePuzzle(level: Level, { from, target }: Puzzle): string {
  return `${level}-${encodePosition(from)}-${encodePosition(target)}`;
}

/** null if the code is malformed, illegal or already solved. */
export function decodePuzzle(code: string): Readonly<{ level: Level; puzzle: Puzzle }> | null {
  const [, level, from, target] = /^([123])-(\d{5})-(\d{5})$/.exec(code) ?? [];
  if (!level || !from || !target || from === target) return null;
  try {
    const puzzle = { from: decodePosition(from), target: decodePosition(target) };
    return { level: Number(level) as Level, puzzle };
  } catch {
    return null;
  }
}

/** What it takes to play someone else's game again. */
export type SharedGame = Readonly<{
  level: Level;
  mode: Mode;
  studyTimerSeconds: number | null;
  cards: readonly Puzzle[];
}>;

/** The game as played so far. A game that was itself shared keeps all its cards. */
export function sharedGame({ settings, history }: GameState): SharedGame {
  const { level, mode, studyTimerSeconds } = settings;
  const cards = settings.cards ?? history.map(({ startBoard, target }) => ({ from: startBoard, target }));
  return { level, mode, studyTimerSeconds, cards };
}

/** For example "1p0-6540101457": level, mode, timer, then start and target of each card. */
export function encodeGame({ level, mode, studyTimerSeconds, cards }: SharedGame): string {
  const positions = cards.map(({ from, target }) => encodePosition(from) + encodePosition(target));
  return `${level}${mode === 'practice' ? 'p' : 'c'}${studyTimerSeconds ?? 0}-${positions.join('')}`;
}

/** null if the code is malformed or holds a card that is illegal or already solved. */
export function decodeGame(code: string): SharedGame | null {
  const [, level, mode, timer, digits] = /^([123])([pc])(\d{1,4})-((?:\d{10}){1,50})$/.exec(code) ?? [];
  if (!level || !mode || !timer || !digits) return null;
  const cards: Puzzle[] = [];
  for (const [card] of digits.matchAll(/\d{10}/g)) {
    const decoded = decodePuzzle(`${level}-${card.slice(0, 5)}-${card.slice(5)}`);
    if (!decoded) return null;
    cards.push(decoded.puzzle);
  }
  return {
    level: Number(level) as Level,
    mode: mode === 'p' ? 'practice' : 'challenge',
    studyTimerSeconds: Number(timer) || null,
    cards,
  };
}
