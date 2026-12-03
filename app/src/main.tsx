import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import '../styles/globals.css';
import './index.css';
import './lab.css';
import { App } from './App';
import { restoreNotebookPalette } from './game/notebook';
import { flushPlayCounts } from './game/labEvents';
import { prepareSolveAudio } from './components/solveSound';
import { registerPwa } from './pwa';

restoreNotebookPalette();
ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode><BrowserRouter><App /></BrowserRouter></React.StrictMode>,
);
registerPwa();
window.addEventListener('pointerup', prepareSolveAudio, { passive: true });
window.addEventListener('keydown', prepareSolveAudio);
window.addEventListener('online', flushPlayCounts);
void flushPlayCounts();
