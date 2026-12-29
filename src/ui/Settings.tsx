import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { MAX_BID_ABOVE_OPTIMAL } from '../engine/game';
import { STUDY_SECONDS } from '../engine/hiddenBids';
import type { Difficulty, Level, Mode, Settings as GameSettings } from '../engine/types';
import { loadBugReports } from './bugReports';
import { difficultyPicture, levelPicture, portrait } from './choicePictures';
import { Choices } from './Choices';
import type { Choice } from './Choices';
import { loadComputerRecord } from './computerRecord';
import { ComputerRecordTable } from './ComputerRecordTable';
import { Guide } from './Guide';
import { HomeScreenHelp } from './HomeScreenHelp';
import { MAX_NAME_LENGTH } from './persistence';
import type {
  Names,
  Opponent,
  Prefs,
  SavedDuel,
  SavedGame,
  SavedKind,
  SavedTwoPlayer,
} from './persistence';
import { LiveBoard } from './LiveBoard';
import { canVibrate, isInstalled } from './platform';
import { SavedGameRow } from './SavedGameRow';
import { SKILL_NAMES, SKILL_PIECES } from './skills';
import { loadStats } from './stats';
import { StatsTable } from './StatsTable';
import { ThemeChoice } from './ThemeChoice';
import { UpdatePrompt } from './UpdatePrompt';

const OPPONENTS: readonly Choice<Opponent>[] = [
  { value: 'none', label: 'Solo', picture: portrait('K') },
  { value: 'friend', label: 'Two players', picture: portrait('B', 'B') },
];
const COMPUTERS: readonly Choice<Opponent>[] = [
  { value: 'novice', label: SKILL_NAMES.novice, picture: portrait(SKILL_PIECES.novice) },
  { value: 'club', label: SKILL_NAMES.club, picture: portrait(SKILL_PIECES.club) },
  { value: 'master', label: SKILL_NAMES.master, picture: portrait(SKILL_PIECES.master) },
];
const ANSWER_TIMES: readonly Choice<number>[] = [
  { value: 30, label: '30 s' },
  { value: 60, label: '60 s' },
  { value: 120, label: '2 min' },
];
const LONGER_STUDY_TIMES: readonly Choice<number | null>[] = [
  { value: 60, label: '60 s' },
  { value: 120, label: '2 min' },
];
const LEVELS: readonly Choice<Level>[] = [
  { value: 1, label: '1: Moves only', picture: levelPicture(1) },
  { value: 2, label: '2: Rotate card', picture: levelPicture(2) },
  { value: 3, label: '3: Rotate + flip', picture: levelPicture(3) },
];
const DIFFICULTIES: readonly Choice<Difficulty>[] = [
  { value: 'any', label: 'Any', picture: difficultyPicture('any') },
  { value: 'easy', label: 'Easy', picture: difficultyPicture('easy') },
  { value: 'medium', label: 'Medium', picture: difficultyPicture('medium') },
  { value: 'hard', label: 'Hard', picture: difficultyPicture('hard') },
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

/** What the piece you picked has to say. */
const GREETINGS: Readonly<Record<Opponent, string>> = {
  none: 'Just you, me and the cards.',
  friend: 'Two heads, one device. No peeking!',
  novice: 'I count on my hooves. It always comes out a bit high.',
  club: 'I’m never more than two moves off.',
  master: 'I always see the shortest way. Be quicker.',
};

const SOLO_RULES = `Study the card, bid how many moves you need, then match it. To score, keep to your bid, and bid no more than ${MAX_BID_ABOVE_OPTIMAL} above the fewest moves possible.`;
const TWO_PLAYER_RULES =
  'Share this device. Each of you studies the card alone and bids in secret. The lower bid plays, or the faster one if they’re equal. Keep the bid to win the point, or it goes to the other player.';
const COMPUTER_RULES =
  'Be the first to call how many moves you need. The other player can challenge with a lower number. Whoever has the bid must keep it, or the point goes to the other.';

function randomSeed(): string {
  return String(Math.floor(Math.random() * 1_000_000));
}

type Props = Readonly<{
  prefs: Prefs;
  saved: SavedGame | null;
  savedDuel: SavedDuel | null;
  savedTwoPlayer: SavedTwoPlayer | null;
  /** The page was opened with a link that can't be read. */
  brokenLink: boolean;
  onResume: (saved: SavedGame) => void;
  onResumeDuel: (saved: SavedDuel) => void;
  onResumeTwoPlayer: (saved: SavedTwoPlayer) => void;
  onDelete: (kind: SavedKind) => void;
  /** Each choice as it is made, so it is kept even if no game is started. */
  onChange: (prefs: Prefs) => void;
  onStart: (prefs: Prefs, seed: number) => void;
}>;

export function Settings(props: Props) {
  const { prefs, saved, savedDuel, savedTwoPlayer, brokenLink } = props;
  const { onResume, onResumeDuel, onResumeTwoPlayer, onDelete, onChange, onStart } = props;
  const [opponent, setOpponent] = useState(prefs.opponent);
  const [answerSeconds, setAnswerSeconds] = useState(prefs.answerSeconds);
  const [names, setNames] = useState(prefs.names);
  const [studySeconds, setStudySeconds] = useState(prefs.studySeconds);
  const [settings, setSettings] = useState(prefs.settings);
  const [haptics, setHaptics] = useState(prefs.haptics);
  const [seed, setSeed] = useState(randomSeed);
  const [bugReports] = useState(loadBugReports);
  const [stats] = useState(loadStats);
  const [computerRecord] = useState(loadComputerRecord);
  const [guideOpen, setGuideOpen] = useState(false);
  const [homeScreenOpen, setHomeScreenOpen] = useState(false);

  const isSolo = opponent === 'none';
  const isTwoPlayer = opponent === 'friend';
  const isReplacing = (isSolo ? saved : isTwoPlayer ? savedTwoPlayer : savedDuel) !== null;

  const update = (change: Partial<GameSettings>) => setSettings({ ...settings, ...change });

  useEffect(() => {
    const chosen: Prefs = { settings, haptics, opponent, answerSeconds, names, studySeconds };
    // Looking at the page is not a choice: a newcomer stays one (isNewcomer).
    const keys = Object.keys(chosen) as (keyof Prefs)[];
    if (keys.some((key) => chosen[key] !== prefs[key])) onChange(chosen);
  }, [settings, haptics, opponent, answerSeconds, names, studySeconds, prefs, onChange]);

  function start(event: FormEvent) {
    event.preventDefault();
    if (seed === '') return;
    onStart({ settings, haptics, opponent, answerSeconds, names, studySeconds }, Number(seed));
  }

  return (
    <main className="home">
      <header className="hero">
        <div>
          <h1>
            <span>Royal </span>
            <span>Study</span>
          </h1>
          <button type="button" onClick={() => setGuideOpen(true)}>
            How to play
          </button>
        </div>
        <LiveBoard />
      </header>
      <div className="home-body">
        {brokenLink && (
          <p role="alert">That link doesn’t work. Part of it may be missing.</p>
        )}
        <UpdatePrompt />
        {saved && (
          <SavedGameRow
            noun="game"
            detail={`Level ${saved.state.settings.level}, score ${saved.state.score}`}
            onResume={() => onResume(saved)}
            onDelete={() => onDelete('game')}
          />
        )}
        {savedDuel && (
          <SavedGameRow
            noun="match"
            detail={`Computer: ${SKILL_NAMES[savedDuel.skill]}, ${savedDuel.state.scores.join('–')}`}
            onResume={() => onResumeDuel(savedDuel)}
            onDelete={() => onDelete('duel')}
          />
        )}
        {savedTwoPlayer && (
          <SavedGameRow
            noun="two-player match"
            detail={`${savedTwoPlayer.names.join(' and ')}, ${savedTwoPlayer.state.scores.join('–')}`}
            onResume={() => onResumeTwoPlayer(savedTwoPlayer)}
            onDelete={() => onDelete('twoPlayer')}
          />
        )}
        <form onSubmit={start}>
          <Choices
            legend="Who’s playing?"
            choices={OPPONENTS}
            group={{ legend: 'Against the computer', choices: COMPUTERS }}
            value={opponent}
            onChange={setOpponent}
            className="cast"
          />
          <div className="speech">
            <p>
              <strong key={opponent}>{GREETINGS[opponent]}</strong>
            </p>
            <p>{isSolo ? SOLO_RULES : isTwoPlayer ? TWO_PLAYER_RULES : COMPUTER_RULES}</p>
          </div>
          {isTwoPlayer && (
            <div className="names">
              {([0, 1] as const).map((player) => (
                <label key={player}>
                  Player {player + 1}
                  <input
                    autoComplete="off"
                    placeholder={`Player ${player + 1}`}
                    maxLength={MAX_NAME_LENGTH}
                    value={names[player]}
                    onChange={({ target: { value } }) =>
                      setNames((now): Names => (player === 0 ? [value, now[1]] : [now[0], value]))
                    }
                  />
                </label>
              ))}
            </div>
          )}
          <Choices
            legend="Level"
            choices={LEVELS}
            value={settings.level}
            onChange={(level) => update({ level })}
            className="pictured"
          />
          <Choices
            legend="Card difficulty"
            choices={DIFFICULTIES}
            value={settings.difficulty}
            onChange={(difficulty) => update({ difficulty })}
            className="pictured"
          />
          {isSolo && (
            <Choices
              legend="Mode"
              choices={MODES}
              value={settings.mode}
              onChange={(mode) => update({ mode })}
            />
          )}
          <details className="more">
            <summary>More options</summary>
            {isSolo ? (
              <>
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
              </>
            ) : isTwoPlayer ? (
              <Choices
                legend="Study time for each player"
                choices={[
                  { value: null, label: `${STUDY_SECONDS[settings.difficulty]} s` },
                  ...LONGER_STUDY_TIMES,
                ]}
                value={studySeconds}
                onChange={setStudySeconds}
              />
            ) : (
              <Choices
                legend="Your time to answer a call"
                choices={ANSWER_TIMES}
                value={answerSeconds}
                onChange={setAnswerSeconds}
              />
            )}
            <ThemeChoice />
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
                  onBlur={() => setSeed((now) => now || randomSeed())}
                />
                <button type="button" onClick={() => setSeed(randomSeed())}>
                  Random
                </button>
              </div>
            </div>
          </details>
          <div className="start-bar">
            <button type="submit" className="primary" disabled={seed === ''}>
              {`Start ${isReplacing ? 'new ' : ''}${isSolo ? 'game' : 'match'}`}
            </button>
          </div>
        </form>
        <StatsTable stats={stats} />
        <ComputerRecordTable record={computerRecord} />
        {guideOpen && <Guide onClose={() => setGuideOpen(false)} />}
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
        {!isInstalled() && (
          <button type="button" onClick={() => setHomeScreenOpen(true)}>
            Add to home screen
          </button>
        )}
        {homeScreenOpen && <HomeScreenHelp onClose={() => setHomeScreenOpen(false)} />}
      </div>
    </main>
  );
}
