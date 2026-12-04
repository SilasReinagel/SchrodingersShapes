import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { ClockIcon, ChevronLeftIcon } from '@heroicons/react/24/outline';
import type { CurrentPuzzle } from '../game/CurrentPuzzle';
import { useGame, useGameTimer } from '../contexts/GameContext';
import { CampaignControls } from '../components/CampaignControls';
import { DeductionWorkspace } from '../components/DeductionWorkspace';
import { ResultCard } from '../components/ResultCard';
import { getLesson } from '../game/campaign';
import { resolveChallenge } from '../game/daily';
import { recordChallengeOpen, recordSolve } from '../game/labEvents';

function ExperimentClock() {
  const timer = useGameTimer();
  return <span className="experiment-clock" aria-label={'Time ' + timer}><ClockIcon aria-hidden="true" />{timer}</span>;
}

export function Game() {
  const { id } = useParams<{id: string}>();
  const location = useLocation();
  const navigate = useNavigate();
  const [hiddenResult, setHiddenResult] = useState<CurrentPuzzle | null>(null);
  const challenge = useMemo(() => id ? resolveChallenge(id) : null, [id]);
  const {
    puzzle, puzzleSolved, mode, challengeId, levelNumber, difficulty, seed, isLoaded, loadError, retryLoad,
    openCampaign, openChallenge, setGameVisible, handleNextLevel,
  } = useGame();

  useEffect(() => {
    if (id && !challenge) return;
    if (challenge) openChallenge(challenge.id, challenge.definition);
    else openCampaign();
    setGameVisible(true);
    return () => setGameVisible(false);
  }, [id, challenge, openCampaign, openChallenge, setGameVisible]);

  const matchesRoute = id ? mode === 'challenge' && challengeId === id : mode === 'campaign';
  const activeId = id || 'campaign-' + levelNumber;
  const isDaily = !!id?.startsWith('d1-');
  const isShared = !!id && new URLSearchParams(location.search).get('from') === 'friend';
  useEffect(() => {
    if (id && challenge && isShared) recordChallengeOpen(id);
  }, [id, challenge, isShared]);
  useEffect(() => {
    if (matchesRoute && puzzleSolved) recordSolve(activeId, isDaily, isShared);
  }, [matchesRoute, puzzleSolved, activeId, isDaily, isShared]);

  if (id && !challenge) {
    return <main id="main-content" className="lab-width lab-message"><h1>Unknown experiment</h1><p>This challenge link is incomplete or uses a newer puzzle format.</p><Link className="lab-primary" to="/">Return to the lab</Link></main>;
  }
  if (!matchesRoute || !isLoaded || !puzzle) {
    return <main id="main-content" className="lab-width lab-loading" role="status">{loadError ? <><p>{loadError}</p><button className="lab-small-button" onClick={retryLoad}>Try again</button></> : 'Preparing your board…'}</main>;
  }
  const lesson = id ? null : getLesson(levelNumber);
  const title = challenge?.title ?? lesson?.title ?? 'Experiment ' + (seed + 1);
  const signature = !id && levelNumber === 10002;
  const label = isDaily ? 'Daily Experiment' : id ? 'Friend challenge' : lesson ? 'Guided experiment ' + (seed + 1) + ' of 3' : 'Campaign · Difficulty ' + difficulty.slice(-1);
  return <main id="main-content" className="observatory">
    <header className="score-header">
      <Link to="/" className="score-back" aria-label="Return to title screen"><ChevronLeftIcon /></Link>
      <div className="score-title"><small>{label}</small><h1>{title}</h1></div>
      <ExperimentClock /><CampaignControls key={activeId} />
    </header>
    <DeductionWorkspace key={activeId} prompt={lesson?.prompt}
      review={puzzleSolved && hiddenResult !== puzzle ? <ResultCard title={title} signature={signature} challengeId={id}
        onDismiss={() => setHiddenResult(puzzle)} onNext={() => {
          if (id) navigate('/game'); else handleNextLevel();
        }} /> : null}
      onReview={() => setHiddenResult(null)} />
  </main>;
}
