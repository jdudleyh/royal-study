import type { Skill } from '../engine/computer';

const RECORD_KEY = 'royal-study/computer-record';

export type WinsAndLosses = Readonly<{ won: number; lost: number }>;

/** Matches finished against each computer opponent. */
export type ComputerRecord = Readonly<Record<Skill, WinsAndLosses>>;

function readCount(value: unknown): number {
  return typeof value === 'number' && Number.isInteger(value) && value > 0 ? value : 0;
}

type SavedRecord = Partial<Record<Skill, Partial<WinsAndLosses> | null>> | null;

function readSaved(): SavedRecord {
  try {
    return JSON.parse(localStorage.getItem(RECORD_KEY) ?? 'null') as SavedRecord;
  } catch {
    return null; // damaged or blocked: start from nothing
  }
}

/** Never throws; anything missing or damaged counts as 0. */
export function loadComputerRecord(): ComputerRecord {
  const saved = readSaved();
  const read = (skill: Skill): WinsAndLosses => ({
    won: readCount(saved?.[skill]?.won),
    lost: readCount(saved?.[skill]?.lost),
  });
  return { novice: read('novice'), club: read('club'), master: read('master') };
}

export function recordMatch(skill: Skill, youWon: boolean): void {
  const record = loadComputerRecord();
  const { won, lost } = record[skill];
  const updated = youWon ? { won: won + 1, lost } : { won, lost: lost + 1 };
  try {
    localStorage.setItem(RECORD_KEY, JSON.stringify({ ...record, [skill]: updated }));
  } catch {
    // Not saved; the game works without a record.
  }
}
