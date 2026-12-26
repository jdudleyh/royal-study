import { DEFAULT_SETTINGS, replay, settingsProblem } from '../engine/game';
import type { Action, GameState, Settings } from '../engine/types';

const GAME_KEY = 'royal-study/game';
const PREFS_KEY = 'royal-study/prefs';

export type SavedGame = Readonly<{
  state: GameState;
  /** Wall-clock time (ms) at which the study timer expires, or null. */
  deadline: number | null;
}>;

export type Prefs = Readonly<{ settings: Settings; haptics: boolean }>;

const DEFAULT_PREFS: Prefs = { settings: DEFAULT_SETTINGS, haptics: true };

// Storage can be missing, full or blocked. The game must work without it.
function read(key: string): Record<string, unknown> | null {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(key) ?? 'null');
    return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/** Settings saved before the difficulty setting existed don't have it. */
function readSettings(value: unknown): Settings {
  return { difficulty: DEFAULT_SETTINGS.difficulty, ...(value as Omit<Settings, 'difficulty'>) };
}

function write(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Not saved; play goes on.
  }
}

export function saveGame({ state, deadline }: SavedGame): void {
  if (state.phase === 'gameOver') {
    try {
      localStorage.removeItem(GAME_KEY);
    } catch {
      // Nothing to clean up without storage.
    }
    return;
  }
  const { settings, seed, actionLog } = state;
  write(GAME_KEY, { settings, seed, actionLog, deadline });
}

/** The unfinished game, rebuilt by the engine, or null if there is none it accepts. */
export function loadGame(): SavedGame | null {
  const saved = read(GAME_KEY);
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
  };
}
