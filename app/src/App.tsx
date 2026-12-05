import { lazy, Suspense, useEffect } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { GameProvider } from './contexts/GameContext';
import { Game } from './pages/Game';
import { MainMenu } from './pages/MainMenu';
import { HowToPlay } from './pages/HowToPlay';
import { Notebook } from './pages/Notebook';
import { LabHeader } from './components/LabHeader';
import { usePreloadAssets } from './hooks/usePreloadAssets';
import { useProfilerToggle } from './hooks/useProfilerToggle';
import { PerformanceProfiler } from './components/PerformanceProfiler';
import { UpdateNotice } from './components/UpdateNotice';

const Designer = lazy(() => import('./pages/Designer').then(module => ({ default: module.Designer })));

function AppContent() {
  const { pathname } = useLocation();
  const profilerEnabled = useProfilerToggle();
  usePreloadAssets();

  useEffect(() => {
    window.scrollTo(0, 0);
    const titles: Record<string, string> = { '/game': 'Campaign', '/notebook': 'Field Notebook', '/tutorial': 'How to play', '/designer': 'Puzzle designer' };
    const pageTitle = pathname.startsWith('/challenge/') ? 'Challenge' : titles[pathname];
    document.title = pageTitle ? pageTitle + ' · Schrödinger’s Shapes' : 'Schrödinger’s Shapes';
  }, [pathname]);

  return (
    <>
      <a className="skip-link" href="#main-content">Skip to content</a>
      {pathname !== '/' && pathname !== '/game' && !pathname.startsWith('/challenge/') && <LabHeader />}
      <Suspense fallback={<main id="main-content" className="lab-width lab-loading" role="status">Opening the lab…</main>}>
        <Routes>
          <Route path="/" element={<MainMenu />} />
          <Route path="/game" element={<Game />} />
          <Route path="/challenge/:id" element={<Game />} />
          <Route path="/notebook" element={<Notebook />} />
          <Route path="/designer" element={<Designer />} />
          <Route path="/tutorial" element={<HowToPlay />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
      {profilerEnabled && <PerformanceProfiler enabled />}
      <UpdateNotice />
    </>
  );
}

export function App() {
  return <GameProvider><AppContent /></GameProvider>;
}
