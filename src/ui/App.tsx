import { useEffect, useState } from 'react';
import { createGame } from '../engine/game';
import { Game } from './Game';
import { loadGame, loadPrefs, savePrefs } from './persistence';
import type { Prefs, SavedGame } from './persistence';
import { clearPuzzleLink, openPuzzleLink } from './puzzleLink';
import { Settings } from './Settings';
import { studyDeadline } from './studyDeadline';

export function App() {
  const [prefs, setPrefs] = useState(loadPrefs);
  const [saved, setSaved] = useState(loadGame);
  const [link, setLink] = useState(() => openPuzzleLink(prefs.settings.mode));
  const [playing, setPlaying] = useState<SavedGame | null>(typeof link === 'object' ? link : null);
  /** Remounts the game when a link is opened during another one. */
  const [linksOpened, setLinksOpened] = useState(0);

  useEffect(() => {
    function onHashChange() {
      const opened = openPuzzleLink(prefs.settings.mode);
      if (opened === 'none') return;
      setLink(opened);
      setPlaying(typeof opened === 'object' ? opened : null);
      setSaved(loadGame()); // a game this interrupts can be resumed
      setLinksOpened((count) => count + 1);
    }
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [prefs]);

  function play(game: SavedGame) {
    clearPuzzleLink();
    setLink('none');
    setPlaying(game);
  }

  function start(chosen: Prefs, seed: number) {
    savePrefs(chosen);
    setPrefs(chosen);
    play({ state: createGame(chosen.settings, seed), deadline: studyDeadline(chosen.settings) });
  }

  function leave(game: SavedGame) {
    clearPuzzleLink();
    if (!game.state.settings.puzzle) setSaved(game.state.phase === 'gameOver' ? null : game);
    setPlaying(null);
  }

  if (playing) {
    return <Game key={linksOpened} initial={playing} haptics={prefs.haptics} onLeave={leave} />;
  }
  return (
    <Settings
      prefs={prefs}
      saved={saved}
      brokenLink={link === 'broken'}
      onResume={play}
      onStart={start}
    />
  );
}
