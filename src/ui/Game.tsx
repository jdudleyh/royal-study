import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { PIECES } from '../engine/board';
import { applyAction, isGameDecided } from '../engine/game';
import { legalMoves } from '../engine/moves';
import { solutionFrames } from '../engine/solutionFrames';
import type { Action, GameState, Piece, Square, TransformOp } from '../engine/types';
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
  const [selected, setSelected] = useState<Piece | null>(null);
  const [bid, setBid] = useState(STARTING_BID);
  const [menuOpen, setMenuOpen] = useState(false);
  /** Step of the solution being shown, or null when it isn't open. */
  const [replayStep, setReplayStep] = useState<number | null>(null);

  const { phase, board, round, settings } = state;
  const studying = phase === 'studying';
  const executing = phase === 'executing';

  // The solution must never be available before the round is over.
  const canReplay = phase === 'roundOver' && replayStep !== null;
  const frames = useMemo(
    () => (canReplay ? solutionFrames(round.startBoard, round.target, settings.level) : null),
    [canReplay, round.startBoard, round.target, settings.level],
  );
  const frame = frames?.[replayStep ?? 0];

  function goToStep(step: number) {
    if (frames) setReplayStep(Math.min(Math.max(step, 0), frames.length - 1));
  }

  useEffect(() => saveGame({ state, deadline }), [state, deadline]);
  useStatsRecorder(state);

  useEffect(() => {
    if (phase === 'roundOver' && beatsOptimal(state)) reportBug(state);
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

  const destinations =
    executing && selected
      ? legalMoves(board).flatMap((move) => (move.piece === selected ? [move.to] : []))
      : [];

  function move(piece: Piece, to: Square) {
    if (to === board[piece]) return; // dropped where it started; stays selected
    dispatch({ type: 'move', piece, to });
    setSelected(null);
  }

  function tapSquare(square: Square) {
    if (!executing) return;
    if (selected && destinations.includes(square)) {
      move(selected, square);
      return;
    }
    const piece = PIECES.find((candidate) => board[candidate] === square);
    setSelected(piece && piece !== selected ? piece : null);
  }

  function transform(op: TransformOp) {
    dispatch({ type: 'transform', op });
  }

  function undo() {
    dispatch({ type: 'undo' });
    setSelected(null);
  }

  function lockInBid() {
    dispatch({ type: 'bid', value: bid });
  }

  function giveUp() {
    dispatch({ type: 'giveUp' });
    setSelected(null);
  }

  function leave() {
    onLeave({ state, deadline });
  }

  function nextRound() {
    if (settings.puzzle) {
      forgetPuzzleGame();
      leave();
      return;
    }
    dispatch({ type: 'nextRound' });
    setDeadline(studyDeadline(settings));
    setBid(STARTING_BID);
    setSelected(null);
    setReplayStep(null);
  }

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.ctrlKey || event.metaKey || event.altKey || event.repeat) return;
      if (menuOpen) {
        if (event.key === 'Escape') setMenuOpen(false);
        return;
      }
      if (replayStep !== null) {
        if (event.key === 'ArrowRight') goToStep(replayStep + 1);
        else if (event.key === 'ArrowLeft') goToStep(replayStep - 1);
        else if (event.key === 'Escape') setReplayStep(null);
        return;
      }
      switch (event.key.toLowerCase()) {
        case 'escape':
          setSelected(null);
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
    actions = <BidPanel value={bid} onChange={setBid} onConfirm={lockInBid} />;
  } else if (executing) {
    actions = (
      <PlayActions
        showUndo={settings.mode === 'practice'}
        canUndo={round.steps.length > 0}
        onUndo={undo}
        onGiveUp={giveUp}
      />
    );
  } else if (frames && replayStep !== null) {
    actions = (
      <ReplayControls
        frames={frames}
        index={replayStep}
        onGo={goToStep}
        onClose={() => setReplayStep(null)}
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
        onShowSolution={() => setReplayStep(0)}
        onNext={nextRound}
      />
    );
  }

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
            selected={frame?.step?.type === 'move' ? frame.step.move.piece : selected}
            destinations={destinations}
            onTap={tapSquare}
            onSelect={setSelected}
            onDrop={move}
          />
        }
        actions={actions}
      />
      {menuOpen && <Menu state={state} onClose={() => setMenuOpen(false)} onLeave={leave} />}
    </>
  );
}
