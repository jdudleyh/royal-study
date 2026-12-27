import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { computerAction } from '../engine/computer';
import { activeBid, applyDuelAction, isDuelDecided } from '../engine/duel';
import type { DuelAction, DuelRound, DuelState } from '../engine/duel';
import type { TransformOp } from '../engine/types';
import { BidPanel } from './BidPanel';
import { Board } from './Board';
import { reportBug } from './bugReports';
import { AnswerPanel, ComputerStatus, TurnBanner } from './DuelActions';
import { DuelHUD } from './DuelHUD';
import { DuelOver } from './DuelOver';
import { COMPUTER, YOU } from './duelPlayers';
import { recordMatch } from './computerRecord';
import { GameLayout } from './GameLayout';
import { Menu } from './Menu';
import { saveDuel } from './persistence';
import type { SavedDuel } from './persistence';
import { vibrate } from './platform';
import { PlayActions } from './PlayActions';
import { ReplayControls } from './ReplayControls';
import { ResultSheet, SolverBugBadge } from './ResultSheet';
import { SKILL_NAMES } from './skills';
import { TargetCard } from './TargetCard';
import { useComputerPlayer } from './useComputerPlayer';
import { usePieceSelection } from './usePieceSelection';
import { useSettled } from './useSettled';
import { useSolutionReplay } from './useSolutionReplay';
import { useStudyTimer } from './useStudyTimer';

const STARTING_BID = 6;

/** The engine decides what is allowed; a rejected action changes nothing. */
function reduceDuel(state: DuelState, action: DuelAction): DuelState {
  const result = applyDuelAction(state, action);
  return result.ok ? result.state : state;
}

function explain(round: DuelRound): string {
  const { result } = round;
  const bid = activeBid(round);
  if (!result || !bid) return '';
  const isYou = bid.player === YOU;
  if (result.outcome === 'gaveUp') return isYou ? 'You gave up.' : 'The computer gave up.';
  if (result.outcome === 'overBid') {
    return isYou ? `You didn’t solve it in ${bid.value}.` : `It didn’t solve it in ${bid.value}.`;
  }
  return isYou ? 'You kept your bid.' : 'The computer kept its bid.';
}

/** What to announce after the computer's bidding, or null. */
function announcement({ actionLog, round }: DuelState): { title: string; detail: string } | null {
  const last = actionLog.at(-1);
  if (!last || !('player' in last) || last.player !== COMPUTER) return null;
  switch (last.type) {
    case 'call':
      return { title: `The computer calls ${last.value}`, detail: 'Challenge or pass?' };
    case 'challenge':
      return { title: 'The computer challenges', detail: `It plays ${last.value}` };
    case 'pass':
      return { title: 'The computer passes', detail: `Your turn: ${movesLeft(round)}` };
    default:
      return null;
  }
}

function movesLeft(round: DuelRound): string {
  const left = (activeBid(round)?.value ?? 0) - round.steps.length;
  return `${left} ${left === 1 ? 'move' : 'moves'}${round.steps.length > 0 ? ' left' : ''}`;
}

type Props = Readonly<{
  initial: SavedDuel;
  haptics: boolean;
  onLeave: (duel: SavedDuel) => void;
}>;

/** A match against the computer. */
export function Duel({ initial, haptics, onLeave }: Props) {
  const { skill } = initial;
  const [state, dispatch] = useReducer(reduceDuel, initial.state);
  const [deadline, setDeadline] = useState(initial.deadline);
  /** When the computer first saw the card. A reload gives you that time again. */
  const [roundStart, setRoundStart] = useState(() => Date.now());
  const [bid, setBid] = useState(STARTING_BID);
  const [menuOpen, setMenuOpen] = useState(false);

  const { phase, board, round, settings } = state;
  const { level, answerSeconds } = settings;
  const studying = phase === 'studying';
  const active = activeBid(round);
  const youExecute = phase === 'executing' && active?.player === YOU;
  const mustAnswer = phase === 'answering' && round.call?.player === COMPUTER;
  const settled = useSettled(`${phase} ${state.history.length}`);
  const beatOptimal =
    round.result?.outcome === 'matched' && round.result.movesUsed < round.result.optimal;

  const pieces = usePieceSelection(board, youExecute, (piece, to) =>
    dispatch({ type: 'move', player: YOU, piece, to }),
  );
  const replay = useSolutionReplay(phase === 'roundOver', round.startBoard, round.target, level);

  const playComputer = useCallback(
    (action: DuelAction) => {
      dispatch(action);
      if (action.type === 'call') setDeadline(Date.now() + answerSeconds * 1000);
      if (haptics && (action.type === 'call' || action.type === 'pass')) vibrate(60);
    },
    [answerSeconds, haptics],
  );
  useComputerPlayer(state, skill, COMPUTER, roundStart, playComputer);

  const onExpire = useCallback(() => dispatch({ type: 'timeout' }), []);
  const secondsLeft = useStudyTimer(mustAnswer ? deadline : null, onExpire);

  useEffect(() => saveDuel({ state, skill, deadline }), [state, skill, deadline]);

  useEffect(() => {
    if (!beatOptimal || !round.result) return;
    const { movesUsed, optimal } = round.result;
    const { seed, actionLog, history } = state;
    reportBug({ source: `duel${seed}-L${level}`, seed, card: history.length, movesUsed, optimal, settings, actionLog });
  }, [beatOptimal, level, round.result, settings, state]);

  // Counted with the deciding point, so leaving before the final score changes nothing.
  // Reopening a match already decided counts nothing.
  const counted = useRef(isDuelDecided(initial.state));
  useEffect(() => {
    if (counted.current || !isDuelDecided(state)) return;
    counted.current = true;
    recordMatch(skill, state.scores[YOU] > state.scores[COMPUTER]);
  }, [skill, state]);

  const last = state.actionLog.at(-1);
  const feltActions = useRef(state.actionLog.length);
  useEffect(() => {
    if (state.actionLog.length === feltActions.current) return;
    feltActions.current = state.actionLog.length;
    if (!haptics) return;
    if (phase === 'roundOver') vibrate(40);
    else if (last?.type === 'move' && last.player === YOU) vibrate(15);
  }, [haptics, last, phase, state.actionLog.length]);

  const transform = (op: TransformOp) => dispatch({ type: 'transform', player: YOU, op });
  const call = () => {
    if (settled) dispatch({ type: 'call', player: YOU, value: bid });
  };
  const leave = () => onLeave({ state, skill, deadline });

  function giveUp() {
    dispatch({ type: 'giveUp', player: YOU });
    pieces.clear();
  }

  /** Plays the rest of the computer's solution at once. */
  function skip() {
    let current = state;
    while (current.phase === 'executing') {
      const action = computerAction(current, skill, COMPUTER);
      if (!action) return;
      dispatch(action);
      current = reduceDuel(current, action);
    }
  }

  function nextRound() {
    if (!settled) return;
    dispatch({ type: 'nextRound' });
    setRoundStart(Date.now());
    setDeadline(null);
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
      const key = event.key.toLowerCase();
      if (key === 'escape') pieces.clear();
      else if (key === 'r') transform(event.shiftKey ? 'rotCCW' : 'rotCW');
      else if (key === 'h') transform('flipH');
      else if (key === 'v') transform('flipV');
      else if (key === 'enter') {
        // A focused button handles its own Enter, except − and + before a call.
        const button = event.target instanceof Element ? event.target.closest('button') : null;
        if (button && !(studying && button.closest('.stepper'))) return;
        if (studying) call();
        else if (phase === 'roundOver') nextRound();
        else return;
        event.preventDefault();
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  if (phase === 'gameOver') {
    return <DuelOver duel={{ state, skill, deadline }} onNewGame={leave} />;
  }

  let actions;
  if (studying) {
    actions = <BidPanel value={bid} label="Call it" ready={settled} onChange={setBid} onConfirm={call} />;
  } else if (mustAnswer && round.call) {
    actions = (
      <AnswerPanel
        call={round.call.value}
        ready={settled}
        onChallenge={(value) => dispatch({ type: 'challenge', player: YOU, value })}
        onPass={() => dispatch({ type: 'pass', player: YOU })}
      />
    );
  } else if (phase === 'answering') {
    actions = <ComputerStatus text={`You called ${round.call?.value}. The computer is deciding…`} />;
  } else if (youExecute) {
    actions = (
      <PlayActions
        message={`Your turn: ${movesLeft(round)}`}
        showUndo={false}
        canUndo={false}
        onUndo={() => undefined}
        onGiveUp={giveUp}
      />
    );
  } else if (phase === 'executing') {
    const text = round.challenge
      ? `The computer says ${active?.value}, and plays.`
      : `The computer plays its ${active?.value}.`;
    actions = <ComputerStatus text={text} onSkip={skip} />;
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
    const { winner, movesUsed, optimal } = round.result;
    actions = (
      <ResultSheet
        won={winner === YOU}
        title={winner === YOU ? 'Your point' : 'Computer’s point'}
        movesUsed={movesUsed}
        bid={active?.value ?? null}
        optimal={optimal}
        level={level}
        puzzle={{ from: round.startBoard, target: round.target }}
        nextLabel={isDuelDecided(state) ? 'See final score' : 'Next card'}
        ready={settled}
        onShowSolution={replay.open}
        onNext={nextRound}
      >
        <p>{explain(round)}</p>
        {beatOptimal && <SolverBugBadge />}
      </ResultSheet>
    );
  }

  const { frame } = replay;
  const news = announcement(state);
  return (
    <>
      <GameLayout
        hud={<DuelHUD state={state} secondsLeft={secondsLeft} onMenu={() => setMenuOpen(true)} />}
        card={
          <TargetCard
            key={`${state.history.length - (round.result ? 1 : 0)}${frame ? ' replay' : ''}`}
            card={frame?.card ?? round.card}
            level={level}
            active={youExecute}
            onTransform={transform}
          />
        }
        board={
          <Board
            position={frame?.board ?? board}
            active={youExecute}
            selected={frame?.step?.type === 'move' ? frame.step.move.piece : pieces.selected}
            destinations={pieces.destinations}
            onTap={pieces.tap}
            onSelect={pieces.select}
            onDrop={pieces.drop}
          />
        }
        actions={actions}
        banner={news && <TurnBanner key={state.actionLog.length} {...news} />}
      />
      {menuOpen && (
        <Menu
          title="This match"
          facts={[
            ['Level', level],
            ['Computer', SKILL_NAMES[skill]],
            ['Seed', state.seed],
          ]}
          leaveLabel="Leave (match stays saved)"
          guideNote="The match goes on while you read."
          onClose={() => setMenuOpen(false)}
          onLeave={leave}
        />
      )}
    </>
  );
}
