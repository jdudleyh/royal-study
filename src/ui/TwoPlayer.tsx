import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import {
  applyHiddenAction,
  isHiddenDecided,
  playingBid,
  turnOf,
  unseenRound,
} from '../engine/hiddenBids';
import type { HiddenAction, HiddenRound, HiddenState } from '../engine/hiddenBids';
import type { TransformOp } from '../engine/types';
import { BidPanel } from './BidPanel';
import { Board } from './Board';
import { reportBug } from './bugReports';
import { GameLayout } from './GameLayout';
import { Menu } from './Menu';
import { Bids, PassScreen } from './PassScreen';
import { saveTwoPlayer } from './persistence';
import type { Names, SavedTwoPlayer } from './persistence';
import { vibrate } from './platform';
import { PlayActions } from './PlayActions';
import { ReplayControls } from './ReplayControls';
import { ResultSheet, SolverBugBadge } from './ResultSheet';
import { TargetCard } from './TargetCard';
import { TwoPlayerHUD } from './TwoPlayerHUD';
import { TwoPlayerOver } from './TwoPlayerOver';
import { usePieceSelection } from './usePieceSelection';
import { useSettled } from './useSettled';
import { useSolutionReplay } from './useSolutionReplay';
import { useStudyTimer } from './useStudyTimer';

const STARTING_BID = 6;

/** The engine decides what is allowed; a rejected action changes nothing. */
function reduceMatch(state: HiddenState, action: HiddenAction): HiddenState {
  const result = applyHiddenAction(state, action);
  return result.ok ? result.state : state;
}

const countMoves = (count: number) => `${count} ${count === 1 ? 'move' : 'moves'}`;

function explain(round: HiddenRound, names: Names): string {
  const bid = playingBid(round);
  if (!bid) return 'Nobody bid, so nobody scores.';
  const name = names[bid.player];
  if (round.result?.outcome === 'gaveUp') return `${name} gave up.`;
  if (round.result?.outcome === 'overBid') return `${name} didn’t solve it in ${bid.value}.`;
  return `${name} kept the bid.`;
}

/** Won, and in fewer moves than "optimal": the solver must be wrong. */
const beatsOptimal = ({ result }: HiddenRound) =>
  result?.outcome === 'matched' && result.movesUsed < result.optimal;

type Props = Readonly<{
  initial: SavedTwoPlayer;
  haptics: boolean;
  onLeave: (match: SavedTwoPlayer) => void;
}>;

/** A match between two people who share this device, RULES §5 "hidden bids". */
export function TwoPlayer({ initial, haptics, onLeave }: Props) {
  const { names } = initial;
  const [state, dispatch] = useReducer(reduceMatch, initial.state);
  const [studyStart, setStudyStart] = useState(initial.studyStart);
  const [bid, setBid] = useState(STARTING_BID);
  /** How many actions there were when this screen's first question was answered. */
  const [confirmedAt, setConfirmedAt] = useState(-1);
  const [lookingBack, setLookingBack] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  const { phase, holder, settings, actionLog, history } = state;
  const { level, studySeconds } = settings;
  const turn = turnOf(state);
  const changesHands = holder !== turn;
  const confirmed = confirmedAt === actionLog.length;
  const unseen = changesHands ? null : unseenRound(state);
  /** A finished round shown to the player who missed it. */
  const recap = unseen ?? (lookingBack ? state.round : null);
  const round = recap ?? state.round;
  const { result } = round;
  const studying = phase === 'studying';
  const executing = phase === 'executing' && !changesHands && (confirmed || round.steps.length > 0);
  const settled = useSettled(`${phase} ${actionLog.length} ${confirmed} ${lookingBack}`);

  const pieces = usePieceSelection(state.board, executing, (piece, to) =>
    dispatch({ type: 'move', player: turn, piece, to }),
  );
  const replay = useSolutionReplay(result !== null, round.startBoard, round.target, level, round.steps);

  const onExpire = useCallback(() => {
    dispatch({ type: 'timeout' });
    if (haptics) vibrate(60);
  }, [haptics]);
  const deadline = studying && studyStart !== null ? studyStart + studySeconds * 1000 : null;
  const secondsLeft = useStudyTimer(deadline, onExpire);

  // Without a valid start (a damaged save), the time starts again.
  useEffect(() => {
    if (studying && studyStart === null) setStudyStart(Date.now());
  }, [studying, studyStart]);

  useEffect(() => saveTwoPlayer({ state, names, studyStart }), [state, names, studyStart]);

  useEffect(() => {
    if (phase !== 'roundOver' || !beatsOptimal(state.round) || !state.round.result) return;
    const { movesUsed, optimal } = state.round.result;
    const { seed } = state;
    const source = `two-player${seed}-L${level}`;
    reportBug({ source, seed, card: history.length, movesUsed, optimal, settings, actionLog });
  }, [actionLog, history.length, level, phase, settings, state]);

  const feltActions = useRef(actionLog.length);
  useEffect(() => {
    if (actionLog.length === feltActions.current) return;
    feltActions.current = actionLog.length;
    if (!haptics) return;
    if (phase === 'roundOver') vibrate(40);
    else if (actionLog.at(-1)?.type === 'move') vibrate(15);
  }, [actionLog, haptics, phase]);

  const leave = () => onLeave({ state, names, studyStart });
  const transform = (op: TransformOp) => {
    if (executing) dispatch({ type: 'transform', player: turn, op });
  };

  function study() {
    if (!settled) return;
    if (changesHands) dispatch({ type: 'handOver' });
    dispatch({ type: 'study', player: turn });
    setStudyStart(Date.now());
    setBid(STARTING_BID);
    replay.close();
  }

  function placeBid() {
    if (!settled || studyStart === null) return;
    const ms = Math.min(Math.max(Date.now() - studyStart, 0), studySeconds * 1000);
    dispatch({ type: 'bid', player: turn, value: bid, ms });
  }

  function startPlaying() {
    if (changesHands) dispatch({ type: 'handOver' });
    setConfirmedAt(actionLog.length + (changesHands ? 1 : 0));
  }

  function giveUp() {
    dispatch({ type: 'giveUp', player: turn });
    pieces.clear();
  }

  function next() {
    if (!settled) return;
    if (unseen) {
      study();
      return;
    }
    replay.close();
    pieces.clear();
    if (lookingBack) setLookingBack(false);
    else dispatch({ type: 'nextRound' });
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
      else if (key === 'enter' && studying) {
        // A focused button handles its own Enter, except − and + before a bid.
        const button = event.target instanceof Element ? event.target.closest('button') : null;
        if (button && !button.closest('.stepper')) return;
        placeBid();
        event.preventDefault();
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  if (phase === 'gameOver' && !lookingBack) {
    return (
      <TwoPlayerOver
        state={state}
        names={names}
        onLookBack={() => setLookingBack(true)}
        onNewGame={leave}
      />
    );
  }

  const isBetweenTurns = !studying && !executing && result === null;
  const hud = (
    <TwoPlayerHUD
      state={state}
      names={names}
      secondsLeft={secondsLeft}
      scoreOnly={isBetweenTurns || recap !== null}
      onMenu={() => setMenuOpen(true)}
    />
  );
  const menu = menuOpen && (
    <Menu
      title="This match"
      facts={[
        ['Level', level],
        ['Players', names.join(' and ')],
        ['Seed', state.seed],
      ]}
      leaveLabel="Leave (match stays saved)"
      backLabel="Back to the match"
      guideNote={studying ? 'Your study time goes on while you read.' : undefined}
      onClose={() => setMenuOpen(false)}
      onLeave={leave}
    />
  );

  if (isBetweenTurns) {
    const name = names[turn];
    const bids = phase === 'executing' && <Bids round={round} names={names} />;
    if (changesHands && !confirmed) {
      // With a last card to see, the handover leads straight to it (`recap`).
      const seesLastCard = phase !== 'executing' && history.length > 0;
      const timedOut = actionLog.at(-1)?.type === 'timeout';
      return (
        <>
          <PassScreen
            key="give"
            hud={hud}
            title={phase === 'executing' ? `${name} plays` : timedOut ? 'Time’s up' : 'Answer saved'}
            button={`Hand over to ${name}`}
            ready={settled}
            onContinue={() =>
              seesLastCard ? dispatch({ type: 'handOver' }) : setConfirmedAt(actionLog.length)
            }
          >
            {bids || (
              <p>
                {timedOut ? 'That counts as a pass. ' : ''}
                {name} won’t see what you did until they’ve answered too.
              </p>
            )}
          </PassScreen>
          {menu}
        </>
      );
    }
    let onContinue = study;
    let note = `You have ${studySeconds} seconds to study the card and bid. The clock starts when you tap.`;
    if (phase === 'executing') {
      onContinue = startPlaying;
      note = `Solve it in ${countMoves(playingBid(round)?.value ?? 0)} or fewer.`;
    }
    return (
      <>
        <PassScreen
          key="take"
          hud={hud}
          title={phase === 'executing' ? `${name}, you play` : `Are you ready, ${name}?`}
          button={`${name} is ready`}
          ready={settled}
          onContinue={onContinue}
        >
          {bids}
          <p>{note}</p>
        </PassScreen>
        {menu}
      </>
    );
  }

  let actions;
  if (studying) {
    actions = (
      <BidPanel
        value={bid}
        label="Bid"
        ready={settled}
        onChange={setBid}
        onConfirm={placeBid}
        onPass={() => dispatch({ type: 'pass', player: turn })}
      />
    );
  } else if (executing) {
    const left = (playingBid(round)?.value ?? 0) - round.steps.length;
    actions = (
      <PlayActions
        message={`${names[turn]}: ${countMoves(left)}${round.steps.length > 0 ? ' left' : ''}`}
        showUndo={false}
        canUndo={false}
        onUndo={() => undefined}
        onGiveUp={giveUp}
      />
    );
  } else if (replay.frames) {
    actions = (
      <ReplayControls
        frames={replay.frames}
        index={replay.index}
        label={replay.showsPlayed ? 'Moves played' : undefined}
        onGo={replay.go}
        onClose={replay.close}
      />
    );
  } else if (result) {
    const { winner, movesUsed, optimal } = result;
    const nextLabel = isHiddenDecided(state) ? 'See final score' : 'Next card';
    const title = winner === null ? 'No point' : `${names[winner]}’s point`;
    actions = (
      <ResultSheet
        key={recap ? 'recap' : 'result'}
        won={winner !== null}
        title={unseen ? `Last card: ${title}` : title}
        movesUsed={movesUsed}
        bid={playingBid(round)?.value ?? null}
        optimal={optimal}
        level={level}
        puzzle={{ from: round.startBoard, target: round.target }}
        nextLabel={unseen ? `${names[turn]} is ready` : nextLabel}
        ready={settled}
        onShowSolution={replay.open}
        onShowMoves={recap && round.steps.length > 0 ? replay.openPlayed : undefined}
        onNext={next}
      >
        <p>{explain(round, names)}</p>
        {unseen && <p>Your study time starts with the next card.</p>}
        {beatsOptimal(round) && <SolverBugBadge />}
      </ResultSheet>
    );
  }

  const { frame } = replay;
  return (
    <>
      <GameLayout
        hud={hud}
        card={
          <TargetCard
            key={`${history.length - (result ? 1 : 0)}${frame ? ' replay' : ''}`}
            card={frame?.card ?? round.card}
            level={level}
            active={executing}
            onTransform={transform}
          />
        }
        board={
          <Board
            position={frame?.board ?? state.board}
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
      {menu}
    </>
  );
}
