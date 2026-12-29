import type { Skill } from '../engine/computer';
import type { Piece } from '../engine/types';

export const SKILL_NAMES: Readonly<Record<Skill, string>> = {
  novice: 'Novice',
  club: 'Club',
  master: 'Master',
};

/** Who the computer looks like at each skill. */
export const SKILL_PIECES: Readonly<Record<Skill, Piece>> = {
  novice: 'N',
  club: 'R',
  master: 'Q',
};
