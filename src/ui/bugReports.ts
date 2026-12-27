import { encodePuzzle } from '../engine/serialize';
import type { Action, GameState, Settings } from '../engine/types';

const REPORTS_KEY = 'royal-study/bug-reports';

/** Served by scripts/bugReportPlugin.ts while the dev server is running. */
const REPORT_URL = '/__bug-report';

/** Enough to replay the game up to the round that went wrong. */
export type BugReport = Readonly<{
  id: string;
  time: string;
  seed: number;
  card: number;
  movesUsed: number;
  optimal: number;
  settings: Settings;
  actionLog: readonly Action[];
}>;

const reportedNow = new Set<string>();

/** The round was solved in fewer moves than "optimal", so the solver must be wrong. */
export function beatsOptimal({ round: { result } }: GameState): boolean {
  return result !== null && result.outcome === 'matched' && result.movesUsed < result.optimal;
}

export function loadBugReports(): readonly BugReport[] {
  try {
    const reports: unknown = JSON.parse(localStorage.getItem(REPORTS_KEY) ?? '[]');
    return Array.isArray(reports) ? (reports as BugReport[]) : [];
  } catch {
    return [];
  }
}

/** Saves the finished round on this device, and in the project when played from the dev server. */
export function reportBug(state: GameState): void {
  const { seed, settings, history, actionLog, round } = state;
  if (!round.result) return;
  const card = history.length;
  const { level, puzzle } = settings;
  const source = puzzle ? `puzzle${encodePuzzle(level, puzzle)}` : `${seed}-L${level}`;
  const id = `${source}-card${card}-${actionLog.length}`;
  const saved = loadBugReports();
  // Reopening a finished round must not report it again.
  if (reportedNow.has(id) || saved.some((report) => report.id === id)) return;
  reportedNow.add(id);

  const { movesUsed, optimal } = round.result;
  const time = new Date().toISOString();
  const report: BugReport = { id, time, seed, card, movesUsed, optimal, settings, actionLog };
  try {
    localStorage.setItem(REPORTS_KEY, JSON.stringify([...saved, report]));
  } catch {
    // Not saved here; the dev server may still get it.
  }
  if (import.meta.env.DEV) {
    fetch(REPORT_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(report),
    }).catch(() => undefined);
  }
}
