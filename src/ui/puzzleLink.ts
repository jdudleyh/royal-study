import { DEFAULT_SETTINGS, createGame } from '../engine/game';
import { decodePuzzle, encodePuzzle } from '../engine/serialize';
import type { Level, Mode, Puzzle } from '../engine/types';
import { loadPuzzleGame } from './persistence';
import type { SavedGame } from './persistence';

const PREFIX = '#puzzle=';

export function puzzleUrl(level: Level, puzzle: Puzzle): string {
  const { origin, pathname } = window.location;
  return `${origin}${pathname}${PREFIX}${encodePuzzle(level, puzzle)}`;
}

/** The puzzle in the address bar, continued if it was already started. */
export function openPuzzleLink(mode: Mode): SavedGame | 'none' | 'broken' {
  const { hash } = window.location;
  if (!hash.startsWith(PREFIX)) return 'none';
  const code = hash.slice(PREFIX.length);
  const link = decodePuzzle(code);
  if (!link) return 'broken';
  const { level, puzzle } = link;
  const started = loadPuzzleGame(code);
  if (started) return started;
  // No study timer: whoever opens a link may not be ready for it.
  const settings = { ...DEFAULT_SETTINGS, level, mode, targetPoints: 1, maxCards: 1, puzzle };
  return { state: createGame(settings, 0), deadline: null };
}

export function clearPuzzleLink(): void {
  const { hash, pathname, search } = window.location;
  if (hash.startsWith(PREFIX)) window.history.replaceState(null, '', pathname + search);
}
