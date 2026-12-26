import type { Level } from '../engine/types';
import type { Stats, Tally } from './stats';

const LEVELS: readonly Level[] = [1, 2, 3];

const ROWS: readonly (readonly [label: string, value: (tally: Tally) => string])[] = [
  ['Games finished', ({ games }) => String(games)],
  ['Cards played', ({ rounds }) => String(rounds)],
  ['Points scored', ({ points, rounds }) => `${Math.round((100 * points) / rounds)}%`],
  ['Perfect reads', ({ perfectReads }) => String(perfectReads)],
  [
    'Moves above optimal',
    ({ extraMoves, solved }) => (solved === 0 ? '–' : (extraMoves / solved).toFixed(1)),
  ],
  ['Best streak', ({ bestStreak }) => String(bestStreak)],
];

/** One column per level played, plus a total once there is more than one. */
export function StatsTable({ stats }: { stats: Stats }) {
  const levels = LEVELS.filter((level) => stats[level].rounds > 0);
  if (levels.length === 0) return null;
  const columns: readonly (readonly [string, Tally])[] = [
    ...levels.map((level) => [`Level ${level}`, stats[level]] as const),
    ...(levels.length > 1 ? [['All', stats.all] as const] : []),
  ];
  return (
    <section className="stats">
      <h2>Your stats</h2>
      <table>
        <thead>
          <tr>
            <td />
            {columns.map(([name]) => (
              <th key={name} scope="col">
                {name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {ROWS.map(([label, value]) => (
            <tr key={label}>
              <th scope="row">{label}</th>
              {columns.map(([name, tally]) => (
                <td key={name}>{value(tally)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <p>A streak is points in a row. Moves above optimal is the average over solved cards.</p>
    </section>
  );
}
