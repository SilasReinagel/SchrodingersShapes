import { useState } from 'react';
import { playCountsEnabled, setPlayCountsEnabled } from '../game/labEvents';
import { Link } from 'react-router-dom';
import { PlayIcon } from '@heroicons/react/24/solid';
import { useGame } from '../contexts/GameContext';
import { getDailyId } from '../game/daily';
import { SoundButton } from '../components/LabHeader';
import { InstallGuide } from '../components/InstallGuide';

export function MainMenu() {
  const { completedLevels, completedChallenges, levelNumber, moveCount, mode } = useGame();
  const [countsEnabled, setCountsEnabled] = useState(playCountsEnabled);
  const dailyId = getDailyId();
  const hasStarted = completedLevels.length > 0 || levelNumber !== 10000 || (mode === 'campaign' && moveCount > 0);
  const today = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC' }).format(new Date());

  return <main id="main-content" className="title-stage">
    <img className="title-painting" src="/art/observatory-hero.webp" alt="" width="1080" height="720" fetchPriority="high" />
    <div className="title-score">
      <h1>Schrödinger’s<br /><em>Shapes</em></h1>
      <nav aria-label="Game menu" className="title-menu">
        <Link className="title-play" to="/game"><PlayIcon aria-hidden="true" />{hasStarted ? 'Continue playing' : 'Play campaign'}</Link>
        <Link to={'/challenge/' + dailyId} state={{ fromDailyMenu: true }}>Daily experiment <small>{completedChallenges.includes(dailyId) ? 'Solved' : today}</small></Link>
        <Link to="/notebook">Field notebook</Link>
        <Link to="/tutorial">How to play</Link>
      </nav>
    </div>
    <footer className="title-foot">
      <span>Silas Reinagel</span><SoundButton />
      <details className="title-options"><summary>Options</summary><div>
        <details className="lab-privacy"><summary>Play stats</summary><label><input type="checkbox" checked={countsEnabled} onChange={event => { setPlayCountsEnabled(event.target.checked); setCountsEnabled(playCountsEnabled()); }} /> Share anonymous play counts</label></details>
        <InstallGuide force />
      </div></details>
    </footer>
  </main>;
}
