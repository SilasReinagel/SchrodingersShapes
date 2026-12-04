import { useEffect, useRef, useState } from 'react';
import { EllipsisHorizontalCircleIcon } from '@heroicons/react/24/outline';
import { SoundButton } from './LabHeader';
import { useGame } from '../contexts/GameContext';
import { encodeLevelNumber, formatLevelNumber } from '../game/LevelNumber';
import type { Difficulty } from '../game/types';

export function CampaignControls() {
  const { mode, difficulty, levelNumber, seed, setDifficulty, generatePuzzleForLevel, handleNextLevel, handlePreviousLevel, handleResetLevel } = useGame();
  const [input, setInput] = useState(String(seed));
  const [confirmReset, setConfirmReset] = useState(false);
  const [open, setOpen] = useState(false);

  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    function outside(event: PointerEvent) {
      if (event.target instanceof Node && !panel.current?.contains(event.target)) setOpen(false);
    }
    function escape(event: KeyboardEvent) {
      if (event.key === 'Escape') { setOpen(false); panel.current?.querySelector('button')?.focus(); }
    }
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);

  return (
    <div className="campaign-settings" ref={panel}>
      <button className="lab-quiet-button" aria-expanded={open} aria-controls="puzzle-settings" onClick={() => { setOpen(!open); setInput(String(seed)); setConfirmReset(false); }}>
        <EllipsisHorizontalCircleIcon aria-hidden="true" /><span>Puzzle options</span>
      </button>
      {open && <div id="puzzle-settings" className="campaign-popover">
        {mode === 'campaign' && <>
          <label>Difficulty<select value={difficulty} onChange={event => { setDifficulty(event.target.value as Difficulty); setOpen(false); }}>
            <option value="level1">1 · Beginner</option><option value="level2">2 · Easy</option><option value="level3">3 · Medium</option><option value="level4">4 · Hard</option><option value="level5">5 · Expert</option>
          </select></label>
          <form onSubmit={event => { event.preventDefault(); if (!/^\d{1,4}$/.test(input)) return; generatePuzzleForLevel(encodeLevelNumber(difficulty, Number(input))); setOpen(false); }}>
            <label>Puzzle seed<input type="text" inputMode="numeric" pattern="[0-9]{1,4}" maxLength={4} required value={input} onChange={event => setInput(event.target.value)} /></label>
            <button className="lab-small-button">Open</button>
          </form>
          <div className="campaign-nav"><button onClick={() => { handlePreviousLevel(); setOpen(false); }}>← Previous</button><span>{formatLevelNumber(levelNumber)}</span><button onClick={() => { handleNextLevel(); setOpen(false); }}>Next →</button></div>
        </>}
        <div className="score-audio"><span>Game sound</span><SoundButton /></div>
        {confirmReset ? <div className="reset-confirm"><p>Clear this board and its notes?</p><button onClick={() => { handleResetLevel(); setOpen(false); setConfirmReset(false); }}>Restart</button><button onClick={() => setConfirmReset(false)}>Keep playing</button></div> : <button className="restart-button" onClick={() => setConfirmReset(true)}>Restart this puzzle</button>}
      </div>}
    </div>
  );
}
