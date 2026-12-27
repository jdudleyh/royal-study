import { decodePosition, encodePosition } from './board';
import type { Level, Puzzle } from './types';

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
