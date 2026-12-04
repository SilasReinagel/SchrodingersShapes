import { useState } from 'react';
import { prepareSolveAudio } from './solveSound';
import { Link } from 'react-router-dom';
import { ChevronLeftIcon, SpeakerWaveIcon, SpeakerXMarkIcon } from '@heroicons/react/24/outline';

export function SoundButton() {
  const [sound, setSound] = useState(() => {
    try { return localStorage.getItem('shapes.sound') === 'on'; } catch { return false; }
  });

  function toggleSound() {
    const enabled = !sound;
    setSound(enabled);
    try { localStorage.setItem('shapes.sound', enabled ? 'on' : 'off'); } catch { /* Storage may be unavailable. */ }
    if (enabled) prepareSolveAudio();
  }

  return <button className="lab-icon-button" type="button" onClick={toggleSound} aria-label={sound ? 'Mute game sound' : 'Enable game sound'} aria-pressed={sound} title={sound ? 'Mute sound' : 'Enable sound'}>
          {sound ? <SpeakerWaveIcon /> : <SpeakerXMarkIcon />}
        </button>;
}

export function LabHeader() {
  return (
    <header className="lab-header">
      <Link to="/" className="lab-brand" aria-label="Schrödinger’s Shapes, return to the lab">
        <ChevronLeftIcon aria-hidden="true" />Title screen
      </Link>
      <nav aria-label="Game navigation">
        <Link className="lab-notebook-link" to="/game">Play campaign</Link>
        <SoundButton />
      </nav>
    </header>
  );
}
