import { beforeEach, expect, test } from 'vitest';
import { loadComputerRecord, recordMatch } from '../../src/ui/computerRecord';

const NONE = { won: 0, lost: 0 };

beforeEach(() => localStorage.clear());

test('counts wins and losses for each opponent apart', () => {
  recordMatch('novice', true);
  recordMatch('novice', true);
  recordMatch('novice', false);
  recordMatch('master', false);
  expect(loadComputerRecord()).toEqual({
    novice: { won: 2, lost: 1 },
    club: NONE,
    master: { won: 0, lost: 1 },
  });
});

test.each(['not json', 'null', '7', '{"novice":null,"club":{"won":-1,"lost":"3"}}'])(
  'damaged data counts as nothing: %s',
  (saved) => {
    localStorage.setItem('royal-study/computer-record', saved);
    expect(loadComputerRecord()).toEqual({ novice: NONE, club: NONE, master: NONE });
  },
);
