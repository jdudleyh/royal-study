import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { applyAction, isGameDecided } from '../engine/game';
import { encodePuzzle } from '../engine/serialize';
import type { Action, GameState, TransformOp } from '../engine/types';
import { BidPanel } from './BidPanel';
import { beatsOptimal, reportBug } from './bugReports';
import { Board } from './Board';
import { GameLayout } from './GameLayout';
import { GameOver } from './GameOver';
import { HUD } from './HUD';
import { Menu } from './Menu';
import { forgetPuzzleGame, saveGame } from './persistence';
import type { SavedGame } from './persistence';
import { vibrate } from './platform';
import { PlayActions } from './PlayActions';
import { ReplayControls } from './ReplayControls';
import { RoundResult } from './RoundResult';
import { TargetCard } from './TargetCard';
import { studyDeadline } from './studyDeadline';
import { usePieceSelection } from './usePieceSelection';
import { useSettled } from './useSettled';
import { useSolutionReplay } from './useSolutionReplay';
import { useStatsRecorder } from './useStatsRecorder';
import { useStudyTimer } from './useStudyTimer';

const STARTING_BID = 6;

/** The engine decides what is allowed; a rejected action changes nothing. */
function reduceGame(state: GameState, action: Action): GameState {
  const result = applyAction(state, action);
  return result.ok ? result.state : state;
}

type Props = Readonly<{ initial: SavedGame; haptics: boolean; onLeave: (game: SavedGame) => void }>;

export function Game({ initial, haptics, onLeave }: Props) {
  const [state, dispatch] = useReducer(reduceGame, initial.state);
  const [deadline, setDeadline] = useState(initial.deadline);
  const [bid, setBid] = useState(STARTING_BID);
  const [menuOpen, setMenuOpen] = useState(false);

  const { phase, board, round, settings } = state;
  const studying = phase === 'studying';
  const executing = phase === 'executing';
  const settled = useSettled(`${phase} ${state.history.length}`);

  const pieces = usePieceSelection(board, executing, (piece, to) =>
    dispatch({ type: 'move', piece, to }),
  );
  const replay = useSolutionReplay(
    phase === 'roundOver',
    round.startBoard,
    round.target,
    settings.level,
  );

  useEffect(() => saveGame({ state, deadline }), [state, deadline]);
  useStatsRecorder(state);

  useEffect(() => {
    if (phase !== 'roundOver' || !beatsOptimal(state) || !state.round.result) return;
    const { seed, actionLog, history, round, settings } = state;
    const { movesUsed, optimal } = state.round.result;
    const { level } = settings;
    const puzzle = { from: round.startBoard, target: round.target };
    const source = settings.puzzle || settings.cards ? `puzzle${encodePuzzle(level, puzzle)}` : `${seed}-L${level}`;
    reportBug({ source, seed, card: history.length, movesUsed, optimal, settings, actionLog });
  }, [phase, state]);

  const onExpire = useCallback(() => dispatch({ type: 'timeout' }), []);
  const secondsLeft = useStudyTimer(studying ? deadline : null, onExpire);

  const actionCount = state.actionLog.length;
  const feltActions = useRef(actionCount);
  useEffect(() => {
    if (actionCount === feltActions.current) return;
    feltActions.current = actionCount;
    if (!haptics) return;
    if (phase === 'roundOver') vibrate(40);
    else if (state.actionLog.at(-1)?.type === 'move') vibrate(15);
  }, [actionCount, haptics, phase, state.actionLog]);

  function transform(op: TransformOp) {
    dispatch({ type: 'transform', op });
  }

  function undo() {
    dispatch({ type: 'undo' });
    pieces.clear();
  }

  function lockInBid() {
    if (!settled) return;
    dispatch({ type: 'bid', value: bid });
  }

  function giveUp() {
    dispatch({ type: 'giveUp' });
    pieces.clear();
  }

  function leave() {
    onLeave({ state, deadline });
  }

  function nextRound() {
    if (!settled) return;
    if (settings.puzzle) {
      forgetPuzzleGame();
      leave();
      return;
    }
    dispatch({ type: 'nextRound' });
    setDeadline(studyDeadline(settings));
    setBid(STARTING_BID);
    pieces.clear();
    replay.close();
  }

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.ctrlKey || event.metaKey || event.altKey || event.repeat) return;
      if (menuOpen) {
        if (event.key === 'Escape') setMenuOpen(false);
        return;
      }
      if (replay.handleKey(event.key)) return;
      switch (event.key.toLowerCase()) {
        case 'escape':
          pieces.clear();
          break;
        case 'r':
          transform(event.shiftKey ? 'rotCCW' : 'rotCW');
          break;
        case 'h':
          transform('flipH');
          break;
        case 'v':
          transform('flipV');
          break;
        case 'u':
          undo();
          break;
        case 'enter': {
          // A focused button handles its own Enter, except − and +, where Enter
          // means "done" (Space still presses them).
          const button = event.target instanceof Element ? event.target.closest('button') : null;
          if (button && !button.closest('.stepper')) return;
          if (studying) lockInBid();
          else if (phase === 'roundOver') nextRound();
          else return;
          event.preventDefault();
        }
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  if (phase === 'gameOver') return <GameOver state={state} onNewGame={leave} />;

  let actions = null;
  if (studying) {
    actions = <BidPanel value={bid} label="Lock in bid" ready={settled} onChange={setBid} onConfirm={lockInBid} />;
  } else if (executing) {
    actions = (
      <PlayActions
        showUndo={settings.mode === 'practice'}
        canUndo={round.steps.length > 0}
        onUndo={undo}
        onGiveUp={giveUp}
      />
    );
  } else if (replay.frames) {
    actions = (
      <ReplayControls
        frames={replay.frames}
        index={replay.index}
        onGo={replay.go}
        onClose={replay.close}
      />
    );
  } else if (round.result) {
    actions = (
      <RoundResult
        round={round}
        result={round.result}
        level={settings.level}
        isPuzzle={settings.puzzle !== null}
        isLast={isGameDecided(state)}
        isSolverBug={beatsOptimal(state)}
        ready={settled}
        onShowSolution={replay.open}
        onNext={nextRound}
      />
    );
  }

  const { frame } = replay;
  return (
    <>
      <GameLayout
        hud={<HUD state={state} secondsLeft={secondsLeft} onMenu={() => setMenuOpen(true)} />}
        card={
          <TargetCard
            key={`${round.result ? state.history.length - 1 : state.history.length}${frame ? ' replay' : ''}`}
            card={frame?.card ?? round.card}
            level={settings.level}
            active={executing}
            onTransform={transform}
          />
        }
        board={
          <Board
            position={frame?.board ?? board}
            active={executing}
            selected={frame?.step?.type === 'move' ? frame.step.move.piece : pieces.selected}
            destinations={pieces.destinations}
            onTap={pieces.tap}
            onSelect={pieces.select}
            onDrop={pieces.drop}
          />
        }
        actions={actions}
      />
      {menuOpen && (
        <Menu
          title={settings.puzzle ? 'Shared puzzle' : settings.cards ? 'Shared game' : 'This game'}
          facts={[
            ['Level', settings.level],
            ['Mode', settings.mode === 'practice' ? 'Practice' : 'Challenge'],
            ...(settings.puzzle || settings.cards ? [] : [['Seed', state.seed] as const]),
          ]}
          leaveLabel={
            settings.puzzle
              ? 'Leave puzzle'
              : settings.cards
                ? 'Leave (the link continues it)'
                : 'Leave (game stays saved)'
          }
          guideNote={secondsLeft === null ? undefined : 'Your study timer keeps running.'}
          onClose={() => setMenuOpen(false)}
          onLeave={leave}
        />
      )}
    </>
  );
}
