import { useState } from 'react';
import type { FormEvent } from 'react';
import { MAX_BID_ABOVE_OPTIMAL } from '../engine/game';
import type { Difficulty, Level, Mode, Settings as GameSettings } from '../engine/types';
import { loadBugReports } from './bugReports';
import type { Prefs, SavedGame } from './persistence';
import { canVibrate } from './platform';
import { loadStats } from './stats';
import { StatsTable } from './StatsTable';

type Choice<T> = Readonly<{ value: T; label: string }>;

const LEVELS: readonly Choice<Level>[] = [
  { value: 1, label: '1: Moves only' },
  { value: 2, label: '2: Rotate card' },
  { value: 3, label: '3: Rotate + flip' },
];
const DIFFICULTIES: readonly Choice<Difficulty>[] = [
  { value: 'any', label: 'Any' },
  { value: 'easy', label: 'Easy' },
  { value: 'medium', label: 'Medium' },
  { value: 'hard', label: 'Hard' },
];
const MODES: readonly Choice<Mode>[] = [
  { value: 'practice', label: 'Practice (undo)' },
  { value: 'challenge', label: 'Challenge' },
];
const TIMERS: readonly Choice<number | null>[] = [
  { value: null, label: 'Off' },
  { value: 30, label: '30 s' },
  { value: 60, label: '60 s' },
  { value: 120, label: '2 min' },
];
const LENGTHS: readonly Choice<number>[] = [
  { value: 5, label: '5' },
  { value: 10, label: '10' },
  { value: 15, label: '15' },
];

function Choices<T>(props: {
  legend: string;
  choices: readonly Choice<T>[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <fieldset>
      <legend>{props.legend}</legend>
      <div className="choices">
        {props.choices.map(({ value, label }) => (
          <label key={label}>
            <input
              type="radio"
              name={props.legend}
              checked={value === props.value}
              onChange={() => props.onChange(value)}
            />
            <span>{label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function randomSeed(): string {
  return String(Math.floor(Math.random() * 1_000_000));
}

type Props = Readonly<{
  prefs: Prefs;
  saved: SavedGame | null;
  onResume: (saved: SavedGame) => void;
  onStart: (prefs: Prefs, seed: number) => void;
}>;

export function Settings({ prefs, saved, onResume, onStart }: Props) {
  const [settings, setSettings] = useState(prefs.settings);
  const [haptics, setHaptics] = useState(prefs.haptics);
  const [seed, setSeed] = useState(randomSeed);
  const [bugReports] = useState(loadBugReports);
  const [stats] = useState(loadStats);

  const update = (change: Partial<GameSettings>) => setSettings({ ...settings, ...change });

  function start(event: FormEvent) {
    event.preventDefault();
    if (seed !== '') onStart({ settings, haptics }, Number(seed));
  }

  return (
    <main className="page">
      <h1>Royal Study</h1>
      <p>
        Study the card, bid how many moves you need, then match it. To score, keep to your bid,
        and bid no more than {MAX_BID_ABOVE_OPTIMAL} above the fewest moves possible.
      </p>
      {saved && (
        <button type="button" className="resume" onClick={() => onResume(saved)}>
          <strong>Resume game</strong>
          <span>
            Level {saved.state.settings.level}, score {saved.state.score}
          </span>
        </button>
      )}
      <form onSubmit={start}>
        <Choices
          legend="Level"
          choices={LEVELS}
          value={settings.level}
          onChange={(level) => update({ level })}
        />
        <Choices
          legend="Card difficulty"
          choices={DIFFICULTIES}
          value={settings.difficulty}
          onChange={(difficulty) => update({ difficulty })}
        />
        <Choices
          legend="Mode"
          choices={MODES}
          value={settings.mode}
          onChange={(mode) => update({ mode })}
        />
        <Choices
          legend="Study timer"
          choices={TIMERS}
          value={settings.studyTimerSeconds}
          onChange={(studyTimerSeconds) => update({ studyTimerSeconds })}
        />
        <Choices
          legend={`Cards (ends early at ${settings.targetPoints} points)`}
          choices={LENGTHS}
          value={settings.maxCards}
          onChange={(maxCards) => update({ maxCards })}
        />
        {canVibrate && (
          <label className="toggle">
            <input
              type="checkbox"
              checked={haptics}
              onChange={(event) => setHaptics(event.target.checked)}
            />
            <span>Vibrate on moves</span>
          </label>
        )}
        <div className="seed">
          <label htmlFor="seed">Seed (the same seed gives the same cards)</label>
          <div>
            <input
              id="seed"
              inputMode="numeric"
              autoComplete="off"
              maxLength={9}
              value={seed}
              onChange={(event) => setSeed(event.target.value.replace(/\D/g, ''))}
            />
            <button type="button" onClick={() => setSeed(randomSeed())}>
              Random
            </button>
          </div>
        </div>
        <button type="submit" className="primary" disabled={seed === ''}>
          {saved ? 'Start new game' : 'Start game'}
        </button>
      </form>
      <StatsTable stats={stats} />
      {bugReports.length > 0 && (
        <details className="bug-reports">
          <summary>Solver bugs logged: {bugReports.length}</summary>
          <ul>
            {bugReports.map(({ id, seed, card, settings: { level }, movesUsed, optimal }) => (
              <li key={id}>
                Seed {seed}, level {level}, card {card}: solved in {movesUsed}, “optimal” {optimal}
              </li>
            ))}
          </ul>
        </details>
      )}
    </main>
  );
}
