import { useState } from 'react';
import { prepareSolveAudio } from './solveSound';
import { Link, useLocation } from 'react-router-dom';
import { BookOpenIcon, SpeakerWaveIcon, SpeakerXMarkIcon } from '@heroicons/react/24/outline';

export function LabHeader() {
  const { pathname } = useLocation();
  const [sound, setSound] = useState(() => {
    try { return localStorage.getItem('shapes.sound') === 'on'; } catch { return false; }
  });

  function toggleSound() {
    const enabled = !sound;
    setSound(enabled);
    try { localStorage.setItem('shapes.sound', enabled ? 'on' : 'off'); } catch { /* Storage may be unavailable. */ }
    if (enabled) prepareSolveAudio();
  }

  return (
    <header className="lab-header">
      <Link to="/" className="lab-brand" aria-label="Schrödinger’s Shapes, return to the lab">
        <span className="lab-symbol" aria-hidden="true"><i /><i /><i /></span>
        <span>Schrödinger’s Lab</span>
      </Link>
      <nav aria-label="Lab navigation">
        <Link className="lab-notebook-link" to="/notebook" aria-current={pathname === '/notebook' ? 'page' : undefined}>
          <BookOpenIcon aria-hidden="true" /><span>Notebook</span>
        </Link>
        <button className="lab-icon-button" type="button" onClick={toggleSound} aria-label={sound ? 'Mute game sound' : 'Enable game sound'} aria-pressed={sound} title={sound ? 'Mute sound' : 'Enable sound'}>
          {sound ? <SpeakerWaveIcon /> : <SpeakerXMarkIcon />}
        </button>
      </nav>
    </header>
  );
}
