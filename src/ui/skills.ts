import type { Skill } from '../engine/computer';

export const SKILL_NAMES: Readonly<Record<Skill, string>> = {
  novice: 'Novice',
  club: 'Club',
  master: 'Master',
};
