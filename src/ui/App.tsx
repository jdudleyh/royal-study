import { useState } from 'react';
import { createGame } from '../engine/game';
import { Game } from './Game';
import { loadGame, loadPrefs, savePrefs } from './persistence';
import type { Prefs, SavedGame } from './persistence';
import { Settings } from './Settings';
import { studyDeadline } from './studyDeadline';

export function App() {
  const [prefs, setPrefs] = useState(loadPrefs);
  const [saved, setSaved] = useState(loadGame);
  const [playing, setPlaying] = useState<SavedGame | null>(null);

  function start(chosen: Prefs, seed: number) {
    savePrefs(chosen);
    setPrefs(chosen);
    setPlaying({
      state: createGame(chosen.settings, seed),
      deadline: studyDeadline(chosen.settings),
    });
  }

  function leave(game: SavedGame) {
    setSaved(game.state.phase === 'gameOver' ? null : game);
    setPlaying(null);
  }

  if (playing) return <Game initial={playing} haptics={prefs.haptics} onLeave={leave} />;
  return <Settings prefs={prefs} saved={saved} onResume={setPlaying} onStart={start} />;
}
