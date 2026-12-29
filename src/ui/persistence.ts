import type { Skill } from '../engine/computer';
import { replayDuel } from '../engine/duel';
import type { DuelAction, DuelSettings, DuelState } from '../engine/duel';
import { DEFAULT_SETTINGS, replay, settingsProblem } from '../engine/game';
import { replayHidden } from '../engine/hiddenBids';
import type { HiddenAction, HiddenSettings, HiddenState } from '../engine/hiddenBids';
import { encodeGame, encodePuzzle, sharedGame } from '../engine/serialize';
import type { Action, GameState, Settings } from '../engine/types';

const GAME_KEY = 'royal-study/game';
/** Kept apart, so opening a link never replaces a game in progress. */
const PUZZLE_KEY = 'royal-study/puzzle';
const SHARED_GAME_KEY = 'royal-study/shared-game';
const DUEL_KEY = 'royal-study/duel';
const TWO_PLAYER_KEY = 'royal-study/two-player';
const PREFS_KEY = 'royal-study/prefs';
const GUIDE_KEY = 'royal-study/guide';

export const MAX_NAME_LENGTH = 12;

export type SavedGame = Readonly<{
  state: GameState;
  /** Wall-clock time (ms) at which the study timer expires, or null. */
  deadline: number | null;
}>;

export type SavedDuel = Readonly<{
  state: DuelState;
  skill: Skill;
  /** Wall-clock time (ms) at which your time to answer runs out, or null. */
  deadline: number | null;
}>;

export type Names = readonly [string, string];

/** A match between two people on this device. */
export type SavedTwoPlayer = Readonly<{
  state: HiddenState;
  names: Names;
  /** Wall-clock time (ms) at which the player studying now first saw the card, or null. */
  studyStart: number | null;
}>;

/** 'friend' is somebody sharing this device. */
export type Opponent = 'none' | 'friend' | Skill;

export type Prefs = Readonly<{
  settings: Settings;
  haptics: boolean;
  opponent: Opponent;
  answerSeconds: number;
  names: Names;
  /** Each player’s study time in a match between two people; null follows the difficulty. */
  studySeconds: number | null;
}>;

const DEFAULT_PREFS: Prefs = {
  settings: DEFAULT_SETTINGS,
  haptics: true,
  opponent: 'none',
  answerSeconds: 60,
  names: ['', ''],
  studySeconds: null,
};

const isSkill = (value: unknown): value is Skill =>
  value === 'novice' || value === 'club' || value === 'master';

// Storage can be missing, full or blocked. The game must work without it.
function read(key: string): Record<string, unknown> | null {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(key) ?? 'null');
    return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/** Older saves lack the settings that were added later. */
function readSettings(value: unknown): Settings {
  const { difficulty, puzzle, cards } = DEFAULT_SETTINGS;
  return { difficulty, puzzle, cards, ...(value as Omit<Settings, 'difficulty' | 'puzzle' | 'cards'>) };
}

function write(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Not saved; play goes on.
  }
}

function remove(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch {
    // Nothing to clean up without storage.
  }
}

export function saveGame({ state, deadline }: SavedGame): void {
  const { settings, seed, actionLog } = state;
  const key = settings.puzzle ? PUZZLE_KEY : settings.cards ? SHARED_GAME_KEY : GAME_KEY;
  if (state.phase === 'gameOver') remove(key);
  else write(key, { settings, seed, actionLog, deadline });
}

function load(key: string): SavedGame | null {
  const saved = read(key);
  if (!saved) return null;
  const result = replay(
    readSettings(saved.settings),
    saved.seed as number,
    saved.actionLog as Action[],
  );
  if (!result.ok || result.state.phase === 'gameOver') return null;
  const deadline = typeof saved.deadline === 'number' ? saved.deadline : null;
  return { state: result.state, deadline };
}

/** The unfinished game, rebuilt by the engine, or null if there is none it accepts. */
export function loadGame(): SavedGame | null {
  return load(GAME_KEY);
}

/** The unfinished game of this shared puzzle, if it is the one played last. */
export function loadPuzzleGame(code: string): SavedGame | null {
  const saved = load(PUZZLE_KEY);
  const { level, puzzle } = saved?.state.settings ?? {};
  return level && puzzle && encodePuzzle(level, puzzle) === code ? saved : null;
}

/** The unfinished game with this code, if it is the shared game played last. */
export function loadSharedGame(code: string): SavedGame | null {
  const saved = load(SHARED_GAME_KEY);
  return saved?.state.settings.cards && encodeGame(sharedGame(saved.state)) === code ? saved : null;
}

/** Done with the shared puzzle: its link starts afresh next time. */
export function forgetPuzzleGame(): void {
  remove(PUZZLE_KEY);
}

export function saveDuel({ state, skill, deadline }: SavedDuel): void {
  const { settings, seed, actionLog } = state;
  if (state.phase === 'gameOver') remove(DUEL_KEY);
  else write(DUEL_KEY, { settings, seed, actionLog, skill, deadline });
}

/** The unfinished match against the computer, or null if there is none the engine accepts. */
export function loadDuel(): SavedDuel | null {
  const saved = read(DUEL_KEY);
  if (!saved || !isSkill(saved.skill)) return null;
  const { settings, seed, actionLog, skill, deadline } = saved;
  const result = replayDuel(settings as DuelSettings, seed as number, actionLog as DuelAction[]);
  if (!result.ok || result.state.phase === 'gameOver') return null;
  return { state: result.state, skill, deadline: typeof deadline === 'number' ? deadline : null };
}

export function saveTwoPlayer({ state, names, studyStart }: SavedTwoPlayer): void {
  const { settings, seed, actionLog } = state;
  if (state.phase === 'gameOver') remove(TWO_PLAYER_KEY);
  else write(TWO_PLAYER_KEY, { settings, seed, actionLog, names, studyStart });
}

/** The unfinished match between two people, or null if there is none the engine accepts. */
export function loadTwoPlayer(): SavedTwoPlayer | null {
  const saved = read(TWO_PLAYER_KEY);
  if (!saved) return null;
  const { settings, seed, actionLog, studyStart } = saved;
  const result = replayHidden(
    settings as HiddenSettings,
    seed as number,
    actionLog as HiddenAction[],
  );
  if (!result.ok || result.state.phase === 'gameOver') return null;
  return {
    state: result.state,
    names: playerNames(readNames(saved.names)),
    studyStart: typeof studyStart === 'number' ? studyStart : null,
  };
}

/** The unfinished games offered on the start screen. */
export type SavedKind = 'game' | 'duel' | 'twoPlayer';

const SAVED_KEYS: Readonly<Record<SavedKind, string>> = {
  game: GAME_KEY,
  duel: DUEL_KEY,
  twoPlayer: TWO_PLAYER_KEY,
};

export function deleteSaved(kind: SavedKind): void {
  remove(SAVED_KEYS[kind]);
}

function readNames(value: unknown): Names {
  const names: unknown[] = Array.isArray(value) ? value : [];
  const name = (item: unknown) => (typeof item === 'string' ? item.slice(0, MAX_NAME_LENGTH) : '');
  return [name(names[0]), name(names[1])];
}

/** Names to show: never empty, and never the same twice. */
export function playerNames([first, second]: Names): Names {
  const one = first.trim() || 'Player 1';
  const two = second.trim() || 'Player 2';
  return [one, two.toLowerCase() === one.toLowerCase() ? `${two} (2)` : two];
}

export function markGuideSeen(): void {
  write(GUIDE_KEY, { seen: true });
}

/** Has neither opened the guide nor ever chosen a setting or started a game here. */
export function isNewcomer(): boolean {
  return read(GUIDE_KEY) === null && read(PREFS_KEY) === null;
}

export function savePrefs(prefs: Prefs): void {
  write(PREFS_KEY, prefs);
}

export function loadPrefs(): Prefs {
  const saved = read(PREFS_KEY);
  if (!saved) return DEFAULT_PREFS;
  const settings = readSettings(saved.settings);
  return {
    settings: settingsProblem(settings) === null ? settings : DEFAULT_PREFS.settings,
    haptics: saved.haptics !== false,
    opponent: saved.opponent === 'friend' || isSkill(saved.opponent) ? saved.opponent : 'none',
    names: readNames(saved.names),
    // 30 was once the default for every difficulty; now it means "follow the difficulty".
    studySeconds:
      saved.studySeconds === 60 || saved.studySeconds === 120 ? saved.studySeconds : null,
    answerSeconds:
      typeof saved.answerSeconds === 'number' && saved.answerSeconds > 0
        ? saved.answerSeconds
        : DEFAULT_PREFS.answerSeconds,
  };
}
