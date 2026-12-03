import { useState } from 'react';
import { playCountsEnabled, setPlayCountsEnabled } from '../game/labEvents';
import { Link } from 'react-router-dom';
import { ArrowRightIcon, ArrowUpRightIcon, PlayIcon } from '@heroicons/react/24/solid';
import { useGame } from '../contexts/GameContext';
import { getDailyId } from '../game/daily';
import { InstallGuide } from '../components/InstallGuide';

export function MainMenu() {
  const { completedLevels, completedChallenges, levelNumber, moveCount, mode } = useGame();
  const [countsEnabled, setCountsEnabled] = useState(playCountsEnabled);
  const dailyId = getDailyId();
  const hasStarted = completedLevels.length > 0 || levelNumber !== 10000 || (mode === 'campaign' && moveCount > 0);
  const today = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC' }).format(new Date());

  return (
    <main id="main-content" className="lab-home lab-width">
      <section className="home-feature" aria-labelledby="game-title">
        <div className="home-illustration" aria-hidden="true">
          <img src="/art/observatory-hero.webp" fetchPriority="high" alt="" width="1080" height="720" />
        </div>
        <div className="home-intro">
          <p className="game-byline">A puzzle game by Silas Reinagel</p>
          <h1 id="game-title">Schrödinger’s<br /><em>Shapes</em></h1>
          <p className="home-description">A cat can be a circle and a square. Follow the clues and decide which cats to leave alone.</p>
          <div className="home-actions">
            <Link to="/game" className="lab-primary"><PlayIcon aria-hidden="true" />{hasStarted ? 'Continue playing' : 'Play campaign'}</Link>
            <Link className="lab-text-link" to="/tutorial">How to play <ArrowRightIcon aria-hidden="true" /></Link>
          </div>
        </div>
      </section>
      <div className="home-destinations">
        <Link className="destination destination-daily" to={'/challenge/' + dailyId} state={{ fromDailyMenu: true }}>
          <span className="daily-orbit" aria-hidden="true"><i /><b /></span>
          <span><small>{today} · {completedChallenges.includes(dailyId) ? 'Solved' : 'Daily puzzle'}</small><strong>Daily Experiment</strong><span className="destination-desc">One shared puzzle. Challenge a friend.</span></span>
          <ArrowUpRightIcon aria-hidden="true" />
        </Link>
        <Link className="destination destination-notebook" to="/notebook">
          <span className="notebook-emblem" aria-hidden="true"><i>✦</i></span>
          <span><small>Your collection</small><strong>Field Notebook</strong><span className="destination-desc">Discoveries and lab palettes.</span></span>
          <ArrowUpRightIcon aria-hidden="true" />
        </Link>
      </div>
      <footer className="home-foot">
        <details className="lab-privacy"><summary>Play stats</summary><label><input type="checkbox" checked={countsEnabled} onChange={event => { setPlayCountsEnabled(event.target.checked); setCountsEnabled(playCountsEnabled()); }} /> Share anonymous play counts</label><p>Count solves and friend challenges. Puzzle answers stay on this device.</p></details>
        <InstallGuide force />
      </footer>
    </main>
  );
}
