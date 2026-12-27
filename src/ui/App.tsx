import { useEffect, useState } from 'react';
import { DEFAULT_DUEL_SETTINGS, createDuel } from '../engine/duel';
import { createGame } from '../engine/game';
import { Duel } from './Duel';
import { Game } from './Game';
import { GuideOffer } from './GuideOffer';
import { isNewcomer, loadDuel, loadGame, loadPrefs, savePrefs } from './persistence';
import type { Prefs, SavedDuel, SavedGame } from './persistence';
import { clearPuzzleLink, openPuzzleLink } from './puzzleLink';
import { Settings } from './Settings';
import { studyDeadline } from './studyDeadline';

type Playing = Readonly<{ game: SavedGame } | { duel: SavedDuel }> | null;

export function App() {
  const [prefs, setPrefs] = useState(loadPrefs);
  const [saved, setSaved] = useState(loadGame);
  const [savedDuel, setSavedDuel] = useState(loadDuel);
  const [link, setLink] = useState(() => openPuzzleLink(prefs.settings.mode));
  const [playing, setPlaying] = useState<Playing>(typeof link === 'object' ? { game: link } : null);
  const [offerGuide, setOfferGuide] = useState(isNewcomer);
  /** Remounts the game when a link is opened during another one. */
  const [linksOpened, setLinksOpened] = useState(0);

  useEffect(() => {
    function onHashChange() {
      const opened = openPuzzleLink(prefs.settings.mode);
      if (opened === 'none') return;
      setLink(opened);
      setOfferGuide(isNewcomer());
      setPlaying(typeof opened === 'object' ? { game: opened } : null);
      setSaved(loadGame()); // a game or match this interrupts can be resumed
      setSavedDuel(loadDuel());
      setLinksOpened((count) => count + 1);
    }
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [prefs]);

  function play(next: Playing) {
    clearPuzzleLink();
    setLink('none');
    setPlaying(next);
  }

  function start(chosen: Prefs, seed: number) {
    savePrefs(chosen);
    setPrefs(chosen);
    const { settings, opponent, answerSeconds } = chosen;
    if (opponent === 'none') {
      play({ game: { state: createGame(settings, seed), deadline: studyDeadline(settings) } });
      return;
    }
    const { level, difficulty } = settings;
    const state = createDuel({ ...DEFAULT_DUEL_SETTINGS, level, difficulty, answerSeconds }, seed);
    play({ duel: { state, skill: opponent, deadline: null } });
  }

  function leaveGame(game: SavedGame) {
    clearPuzzleLink();
    if (!game.state.settings.puzzle) setSaved(game.state.phase === 'gameOver' ? null : game);
    setPlaying(null);
  }

  function leaveDuel(duel: SavedDuel) {
    setSavedDuel(duel.state.phase === 'gameOver' ? null : duel);
    setPlaying(null);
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
        {offerGuide && typeof link === 'object' && (
          <GuideOffer onClose={() => setOfferGuide(false)} />
        )}
      </>
    );
  }
  if (playing) {
    return <Duel initial={playing.duel} haptics={prefs.haptics} onLeave={leaveDuel} />;
  }
  return (
    <Settings
      prefs={prefs}
      saved={saved}
      savedDuel={savedDuel}
      brokenLink={link === 'broken'}
      onResume={(game) => play({ game })}
      onResumeDuel={(duel) => play({ duel })}
      onStart={start}
    />
  );
}
