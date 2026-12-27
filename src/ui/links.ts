import { DEFAULT_SETTINGS, createGame } from '../engine/game';
import { decodeGame, decodePuzzle, encodeGame, encodePuzzle } from '../engine/serialize';
import type { SharedGame } from '../engine/serialize';
import type { Level, Mode, Puzzle, Settings } from '../engine/types';
import { loadPuzzleGame, loadSharedGame } from './persistence';
import type { SavedGame } from './persistence';

const PUZZLE_PREFIX = '#puzzle=';
const GAME_PREFIX = '#game=';

/** What the address bar holds: a game to go straight into, or one to be invited to first. */
export type OpenedLink =
  | 'none'
  | 'broken'
  | Readonly<{ game: SavedGame }>
  | Readonly<{ invitation: Settings }>;

const pageUrl = () => window.location.origin + window.location.pathname;

export function puzzleUrl(level: Level, puzzle: Puzzle): string {
  return pageUrl() + PUZZLE_PREFIX + encodePuzzle(level, puzzle);
}

export function gameUrl(game: SharedGame): string {
  return pageUrl() + GAME_PREFIX + encodeGame(game);
}

function openPuzzle(code: string, mode: Mode): OpenedLink {
  const link = decodePuzzle(code);
  if (!link) return 'broken';
  const started = loadPuzzleGame(code);
  if (started) return { game: started };
  const { level, puzzle } = link;
  // No study timer: whoever opens a link may not be ready for it.
  const settings = { ...DEFAULT_SETTINGS, level, mode, targetPoints: 1, maxCards: 1, puzzle };
  return { game: { state: createGame(settings, 0), deadline: null } };
}

function openGame(code: string): OpenedLink {
  const link = decodeGame(code);
  if (!link) return 'broken';
  const started = loadSharedGame(code);
  if (started) return { game: started };
  return { invitation: { ...DEFAULT_SETTINGS, ...link, maxCards: link.cards.length } };
}

/** The link in the address bar; what it holds is continued if it was already started. */
export function openLink(mode: Mode): OpenedLink {
  const { hash } = window.location;
  if (hash.startsWith(PUZZLE_PREFIX)) return openPuzzle(hash.slice(PUZZLE_PREFIX.length), mode);
  if (hash.startsWith(GAME_PREFIX)) return openGame(hash.slice(GAME_PREFIX.length));
  return 'none';
}

export function clearLink(): void {
  const { hash, pathname, search } = window.location;
  if (hash.startsWith(PUZZLE_PREFIX) || hash.startsWith(GAME_PREFIX)) {
    window.history.replaceState(null, '', pathname + search);
  }
}
