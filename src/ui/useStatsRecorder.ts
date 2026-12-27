import { useEffect, useRef } from 'react';
import type { GameState } from '../engine/types';
import { addGame, addRound, loadStats, saveStats } from './stats';

/**
 * Counts rounds and games as they end. Reopening a finished round counts nothing, and
 * nor do shared puzzles and games, which can be repeated.
 */
export function useStatsRecorder({ phase, history, settings }: GameState): void {
  const { level } = settings;
  const isShared = settings.puzzle !== null || settings.cards !== null;
  const countedRounds = useRef(history.length);
  const countedGame = useRef(phase === 'gameOver');

  useEffect(() => {
    if (isShared) return;
    const newRounds = history.slice(countedRounds.current);
    const gameEnded = phase === 'gameOver' && !countedGame.current;
    if (newRounds.length === 0 && !gameEnded) return;
    countedRounds.current = history.length;
    countedGame.current = phase === 'gameOver';

    let stats = loadStats();
    for (const round of newRounds) stats = addRound(stats, level, round);
    if (gameEnded) stats = addGame(stats, level);
    saveStats(stats);
  }, [phase, history, level, isShared]);
}
