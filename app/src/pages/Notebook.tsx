import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useGame } from '../contexts/GameContext';
import { canUsePalette, palettes, patterns, selectNotebookPalette, type PaletteId } from '../game/notebook';
import { getDailyId } from '../game/daily';
import './notebook.css';

export function Notebook() {
  const { completedLessons, completedChallenges } = useGame();
  const [selected, setSelected] = useState<PaletteId>(() =>
    palettes.find(palette => palette.id === document.documentElement.dataset.labPalette)?.id ?? 'ultraviolet'
  );
  const discoveries = patterns.filter(pattern => completedLessons.includes(pattern.level)).length;
  const dailyCount = completedChallenges.filter(id => id.startsWith('d1-')).length;

  return <main id="main-content" className="lab-notebook">
    <header className="lab-notebook-intro">
      <h1>Field notebook</h1>
      <p>Collected deductions and colors for your laboratory.</p>
    </header>
    <section aria-labelledby="deductions-heading" className="notebook-section">
      <div className="notebook-section-title">
        <h2 id="deductions-heading">Discoveries</h2>
        <span>{discoveries} of {patterns.length} recorded</span>
      </div>
      <ul className="notebook-patterns">
        {patterns.map(pattern => {
          const earned = completedLessons.includes(pattern.level);
          return <li key={pattern.level} className={'notebook-pattern ' + (earned ? 'recorded' : '')}>
            <span className={'notebook-glyph glyph-' + pattern.diagram} aria-hidden="true"><i/><b/><em/></span>
            <div>
              <h3>{pattern.name}</h3>
              <p>{earned ? pattern.description : `Solve “${pattern.lesson}” to record this deduction.`}</p>
            </div>
            {earned && <span className="notebook-check" aria-label="Recorded">✓</span>}
          </li>;
        })}
      </ul>
    </section>
    <section aria-labelledby="colors-heading" className="notebook-section">
      <div className="notebook-section-title"><h2 id="colors-heading">Lab palettes</h2></div>
      <div className="notebook-palettes">
        {palettes.map(palette => {
          const unlocked = canUsePalette(palette.id, completedLessons, completedChallenges);
          const active = palette.id === selected;
          return <button type="button" key={palette.id} aria-pressed={active} disabled={!unlocked}
            className={'notebook-palette ' + (active ? 'active' : '')}
            onClick={() => { selectNotebookPalette(palette.id); setSelected(palette.id); }}>
            <span className="notebook-swatch" aria-hidden="true"
              style={{ background: `radial-gradient(ellipse at 25% 90%, ${palette.accent}, ${palette.soft} 45%, ${palette.atmosphere} 80%)` }}/>
            <span className="notebook-color-label"><strong>{palette.name}</strong>
              <small>{active ? 'Selected' : unlocked ? 'Apply palette' : palette.requires}</small></span>
          </button>;
        })}
      </div>
    </section>
    <div className="notebook-footer">
      <span>{dailyCount} daily experiment{dailyCount === 1 ? '' : 's'} solved</span>
      <Link state={{ fromDailyMenu: true }} to={'/challenge/' + getDailyId()}>Open today’s experiment →</Link>
    </div>
  </main>;
}
