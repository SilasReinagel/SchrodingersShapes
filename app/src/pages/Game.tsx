import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { ClockIcon, CheckCircleIcon } from '@heroicons/react/24/outline';
import { useGame, useGameTimer } from '../contexts/GameContext';
import { CampaignControls } from '../components/CampaignControls';
import { DeductionWorkspace } from '../components/DeductionWorkspace';
import { ResultCard } from '../components/ResultCard';
import { InstallGuide } from '../components/InstallGuide';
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
  const resultRef = useRef<HTMLElement>(null);
  const [hiddenResult, setHiddenResult] = useState<string | null>(null);
  const challenge = useMemo(() => id ? resolveChallenge(id) : null, [id]);
  const {
    puzzle, puzzleSolved, mode, challengeId, levelNumber, difficulty, seed, moveCount, isLoaded, loadError, retryLoad,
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
  const revealResult = () => {
    setHiddenResult(null);
    requestAnimationFrame(() => { resultRef.current?.focus({ preventScroll: true }); resultRef.current?.scrollIntoView({ block: 'nearest' }); });
  };

  return (
    <main id="main-content" className="lab-play lab-width">
      <header className="experiment-header">
        <div><p className="experiment-kind">{label}</p><h1>{title}</h1></div>
        <div className="experiment-controls">
          <ExperimentClock />
          <CampaignControls key={activeId} />
        </div>
      </header>
      {lesson && <p className="experiment-prompt">{lesson.prompt}</p>}
      {puzzleSolved && <button type="button" className="lab-solved-jump" onClick={revealResult}><CheckCircleIcon aria-hidden="true" /> Solved · View result ↓</button>}
      <DeductionWorkspace key={activeId} />
      {puzzleSolved && <section className="lab-result" tabIndex={-1} ref={resultRef} aria-label="Experiment result">
        {hiddenResult !== activeId && <ResultCard title={title} signature={signature} challengeId={id} onDismiss={() => setHiddenResult(activeId)} onNext={() => {
          if (id) navigate('/game'); else handleNextLevel();
          window.scrollTo(0, 0);
        }} />}
        <InstallGuide />
      </section>}
      <footer className="experiment-foot"><Link to="/tutorial">How to play</Link><span>{moveCount} {moveCount === 1 ? 'move' : 'moves'}</span></footer>
    </main>
  );
}
