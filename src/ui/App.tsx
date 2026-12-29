import { useCallback, useEffect, useState } from 'react';
import { DEFAULT_DUEL_SETTINGS, createDuel } from '../engine/duel';
import { createGame } from '../engine/game';
import { DEFAULT_HIDDEN_SETTINGS, STUDY_SECONDS, createHidden } from '../engine/hiddenBids';
import { Duel } from './Duel';
import { Game } from './Game';
import { GuideOffer } from './GuideOffer';
import { Invitation } from './Invitation';
import { clearLink, openLink } from './links';
import type { OpenedLink } from './links';
import {
  deleteSaved,
  isNewcomer,
  loadDuel,
  loadGame,
  loadPrefs,
  loadTwoPlayer,
  playerNames,
  savePrefs,
} from './persistence';
import type { Prefs, SavedDuel, SavedGame, SavedKind, SavedTwoPlayer } from './persistence';
import { Settings } from './Settings';
import { studyDeadline } from './studyDeadline';
import { TwoPlayer } from './TwoPlayer';

type Playing =
  | Readonly<{ game: SavedGame } | { duel: SavedDuel } | { twoPlayer: SavedTwoPlayer }>
  | null;

const gameIn = (link: OpenedLink): Playing =>
  typeof link === 'object' && 'game' in link ? { game: link.game } : null;

export function App() {
  const [prefs, setPrefs] = useState(loadPrefs);
  const [saved, setSaved] = useState(loadGame);
  const [savedDuel, setSavedDuel] = useState(loadDuel);
  const [savedTwoPlayer, setSavedTwoPlayer] = useState(loadTwoPlayer);
  const [link, setLink] = useState(() => openLink(prefs.settings.mode));
  const [playing, setPlaying] = useState<Playing>(() => gameIn(link));
  const [offerGuide, setOfferGuide] = useState(isNewcomer);
  /** Remounts the game when a link is opened during another one. */
  const [linksOpened, setLinksOpened] = useState(0);

  useEffect(() => {
    function onHashChange() {
      const opened = openLink(prefs.settings.mode);
      if (opened === 'none') return;
      setLink(opened);
      setOfferGuide(isNewcomer());
      setPlaying(gameIn(opened));
      setSaved(loadGame()); // a game or match this interrupts can be resumed
      setSavedDuel(loadDuel());
      setSavedTwoPlayer(loadTwoPlayer());
      setLinksOpened((count) => count + 1);
    }
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [prefs]);

  function closeLink() {
    clearLink();
    setLink('none');
  }

  function play(next: Playing) {
    closeLink();
    setPlaying(next);
  }

  const changePrefs = useCallback((chosen: Prefs) => {
    savePrefs(chosen);
    setPrefs(chosen);
  }, []);

  function start(chosen: Prefs, seed: number) {
    changePrefs(chosen);
    const { settings, opponent, answerSeconds } = chosen;
    if (opponent === 'none') {
      play({ game: { state: createGame(settings, seed), deadline: studyDeadline(settings) } });
      return;
    }
    const { level, difficulty } = settings;
    if (opponent === 'friend') {
      const { names } = chosen;
      const studySeconds = chosen.studySeconds ?? STUDY_SECONDS[difficulty];
      const state = createHidden(
        { ...DEFAULT_HIDDEN_SETTINGS, level, difficulty, studySeconds },
        seed,
      );
      play({ twoPlayer: { state, names: playerNames(names), studyStart: null } });
      return;
    }
    const state = createDuel({ ...DEFAULT_DUEL_SETTINGS, level, difficulty, answerSeconds }, seed);
    play({ duel: { state, skill: opponent, deadline: null } });
  }

  function leaveGame(game: SavedGame) {
    closeLink();
    const { puzzle, cards } = game.state.settings;
    if (!puzzle && !cards) setSaved(game.state.phase === 'gameOver' ? null : game);
    setPlaying(null);
  }

  function leaveDuel(duel: SavedDuel) {
    setSavedDuel(duel.state.phase === 'gameOver' ? null : duel);
    setPlaying(null);
  }

  function leaveTwoPlayer(match: SavedTwoPlayer) {
    setSavedTwoPlayer(match.state.phase === 'gameOver' ? null : match);
    setPlaying(null);
  }

  function removeSaved(kind: SavedKind) {
    deleteSaved(kind);
    if (kind === 'game') setSaved(null);
    else if (kind === 'duel') setSavedDuel(null);
    else setSavedTwoPlayer(null);
  }

  if (playing && 'game' in playing) {
    return (
      <>
        <Game
          key={linksOpened}
          initial={playing.game}
          haptics={prefs.haptics}
          onLeave={leaveGame}
        />
        {offerGuide && playing.game.state.settings.puzzle && (
          <GuideOffer onClose={() => setOfferGuide(false)} />
        )}
      </>
    );
  }
  if (playing && 'twoPlayer' in playing) {
    return (
      <TwoPlayer initial={playing.twoPlayer} haptics={prefs.haptics} onLeave={leaveTwoPlayer} />
    );
  }
  if (playing) {
    return <Duel initial={playing.duel} haptics={prefs.haptics} onLeave={leaveDuel} />;
  }
  if (typeof link === 'object' && 'invitation' in link) {
    const { invitation } = link;
    return (
      <Invitation
        settings={invitation}
        onStart={() =>
          // The link stays in the address bar, so a reload continues the game.
          setPlaying({
            game: { state: createGame(invitation, 0), deadline: studyDeadline(invitation) },
          })
        }
        onDecline={closeLink}
      />
    );
  }
  return (
    <Settings
      prefs={prefs}
      saved={saved}
      savedDuel={savedDuel}
      savedTwoPlayer={savedTwoPlayer}
      brokenLink={link === 'broken'}
      onResume={(game) => play({ game })}
      onResumeDuel={(duel) => play({ duel })}
      onResumeTwoPlayer={(twoPlayer) => play({ twoPlayer })}
      onDelete={removeSaved}
      onChange={changePrefs}
      onStart={start}
    />
  );
}
