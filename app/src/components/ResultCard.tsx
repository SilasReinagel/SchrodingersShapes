import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useGame } from '../contexts/GameContext';
import { createChallengeId, createChallengeLink, readFriendResult } from '../game/daily';
import { getLesson } from '../game/campaignLessons';
import { drawPostcard } from './resultArt';
import './result-card.css';

interface ResultProps {
  title: string;
  challengeId?: string | null;
  onNext: () => void;
  onDismiss?: () => void;
  signature?: boolean;
}

function clock(seconds: number) {
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
}

export function ResultCard({ title, challengeId, onNext, onDismiss, signature }: ResultProps) {
  const { levelNumber, moveCount, timer, elapsedSeconds, puzzle } = useGame();
  const { search } = useLocation();
  const [message, setMessage] = useState('');
  const [manualLink, setManualLink] = useState('');
  const [preview, setPreview] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus({ preventScroll: true }); }, []);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [imageUrl, setImageUrl] = useState('');
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!preview || !canvas || !puzzle || !drawPostcard(canvas, puzzle.definition, title, moveCount, timer)) return;
    let disposed = false;
    let objectUrl: string | undefined;
    canvas.toBlob(blob => {
      if (disposed || !blob) return;
      objectUrl = URL.createObjectURL(blob);
      setImageUrl(objectUrl);
    }, 'image/png');
    return () => {
      disposed = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      setImageUrl('');
    };
  }, [preview, puzzle, title, moveCount, timer]);
  const lesson = challengeId ? undefined : getLesson(levelNumber);
  const opponent = challengeId ? readFriendResult(search) : null;
  const isDaily = challengeId?.startsWith('d1-');

  function getLink() {
    const id = challengeId ?? (puzzle && createChallengeId(puzzle.definition));
    if (!id) return '';
    return createChallengeLink(window.location.origin, id, moveCount, elapsedSeconds);
  }

  async function copy(link: string) {
    try {
      await navigator.clipboard.writeText(link);
      setManualLink('');
      setMessage('Challenge link copied.');
    } catch {
      setManualLink(link);
      setMessage('Select the link below to copy it.');
    }
  }

  async function share() {
    const url = getLink();
    if (!url) return;
    if (typeof navigator.share !== 'function') { await copy(url); return; }
    try {
      await navigator.share({
        title: 'Schrödinger’s Shapes',
        text: `I solved ${title} in ${moveCount} placement${moveCount === 1 ? '' : 's'}. Try the same puzzle.`,
        url,
      });
      setMessage('Challenge shared.');
    } catch (error) {
      if ((error as Error)?.name === 'AbortError') return;
      await copy(url);
    }
  }

  return <section className={'experiment-result' + (signature ? ' result-signature' : '')}
    aria-labelledby="experiment-result">
    <div className="result-header">
      <div className="result-plate" aria-hidden="true"><i/><b/><em/></div>
      <div>
        <h2 id="experiment-result" tabIndex={-1} ref={heading}>{lesson?.discovery ?? 'Experiment solved'}</h2>
        <p>{lesson?.recap ?? (isDaily ? `Every clue in “${title}” checks out.` : 'Every clue checks out.')}</p>
      </div>
    </div>
    <div className="result-scores">
      {opponent ? <table aria-label="Compare completed experiments">
        <thead><tr><th scope="col">Solve</th><th scope="col">Placements</th><th scope="col">Time</th></tr></thead>
        <tbody>
          <tr><th scope="row">You</th><td>{moveCount}</td><td>{timer}</td></tr>
          <tr><th scope="row">Your friend</th><td>{opponent.placements}</td><td>{clock(opponent.seconds)}</td></tr>
        </tbody>
      </table> : <dl>
        <div><dt>Placements</dt><dd>{moveCount}</dd></div><div><dt>Time</dt><dd>{timer}</dd></div>
      </dl>}
    </div>
    {lesson && <Link className="result-notebook" to="/notebook">See this discovery in your notebook →</Link>}
    <div className="result-actions">
      <button type="button" className="result-next" onClick={onNext}>{challengeId ? 'Return to campaign' : 'Next experiment'} →</button>
      {onDismiss && <button type="button" className="result-copy" onClick={onDismiss}>View board</button>}
    </div>
    <details className="result-sharing"><summary>Share this puzzle</summary><div className="result-actions">
      <button type="button" onClick={share}>Challenge a friend</button>
      <button type="button" className="result-copy" onClick={() => void copy(getLink())}>Copy link</button>
    </div></details>
    <span role="status" className="result-status">{message}</span>
    <details className="result-postcard" onToggle={event => setPreview(event.currentTarget.open)}>
      <summary>Result postcard</summary>
      {preview && <div>
        <canvas ref={canvasRef} role="img" aria-label={`Postcard of the starting board for ${title}, solved in ${moveCount} placements and ${timer}.`}/>
        {imageUrl && <a href={imageUrl} download="schrodingers-shapes-result.png">Save postcard image ↓</a>}
      </div>}
    </details>
    {manualLink && <label className="result-manual">Challenge link
      <input value={manualLink} readOnly onFocus={event => event.currentTarget.select()}/></label>}
  </section>;
}
