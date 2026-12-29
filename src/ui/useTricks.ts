import { useEffect, useState } from 'react';
import type { Piece } from '../engine/types';
import { prefersReducedMotion } from './platform';

/** How long each trick in styles.css takes, in ms. */
const TRICK_MS: Readonly<Record<Piece, number>> = { K: 1500, Q: 2400, R: 1000, B: 1300, N: 1400 };
const FIRST_WAIT_MS = [400, 7000] as const;
const WAIT_MS = [6000, 14000] as const;

const between = ([min, max]: readonly [number, number]) => min + Math.random() * (max - min);

/** Whether a piece is doing its trick now: every once in a while, at its own moments. */
export function useTricks(piece: Piece, awake: boolean): boolean {
  const [performing, setPerforming] = useState(false);

  useEffect(() => {
    if (!awake || prefersReducedMotion()) return;
    let timer = setTimeout(start, between(FIRST_WAIT_MS));
    function start() {
      setPerforming(true);
      timer = setTimeout(stop, TRICK_MS[piece]);
    }
    function stop() {
      setPerforming(false);
      timer = setTimeout(start, between(WAIT_MS));
    }
    return () => {
      clearTimeout(timer);
      setPerforming(false);
    };
  }, [piece, awake]);

  return performing;
}
