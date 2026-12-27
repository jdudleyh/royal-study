import type { ComputerRecord } from './computerRecord';
import { SKILL_NAMES } from './skills';

const SKILLS = ['novice', 'club', 'master'] as const;

/** Wins and losses against each computer opponent you have finished a match with. */
export function ComputerRecordTable({ record }: { record: ComputerRecord }) {
  const played = SKILLS.filter((skill) => record[skill].won + record[skill].lost > 0);
  if (played.length === 0) return null;
  return (
    <section className="stats" aria-labelledby="computer-record-title">
      <h2 id="computer-record-title">Your matches against the computer</h2>
      <table>
        <thead>
          <tr>
            <td />
            <th scope="col">Won</th>
            <th scope="col">Lost</th>
          </tr>
        </thead>
        <tbody>
          {played.map((skill) => (
            <tr key={skill}>
              <th scope="row">{SKILL_NAMES[skill]}</th>
              <td>{record[skill].won}</td>
              <td>{record[skill].lost}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
