import { createContext, useContext, useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import { GameSession, formatClock, type LoadCampaign } from '../game/GameSession';
import { GameStorage } from '../game/gameStorage';

const loadCampaign: LoadCampaign = (level, ready, failed) => {
  let worker: Worker | undefined;
  let cancelled = false;

  // A browser without module workers can still play every campaign puzzle.
  const fallback = () => {
    worker?.terminate();
    void import('../game/campaignGeneration').then(({ getCampaignDefinition }) => {
      if (!cancelled) ready(getCampaignDefinition(level));
    }).catch(() => { if (!cancelled) failed(); });
  };

  try {
    worker = new Worker(new URL('../game/campaignWorker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = event => {
      worker?.terminate();
      if (!cancelled) ready(event.data);
    };
    worker.onerror = fallback;
    worker.postMessage(level);
  } catch { fallback(); }
  return () => { cancelled = true; worker?.terminate(); };
};

type Actions = Pick<GameSession, 'openCampaign' | 'openChallenge' | 'retryLoad' | 'setGameVisible' | 'generatePuzzleForLevel' | 'handleCellClick' | 'handleShapeSelect' | 'handleUndo' | 'handleResetLevel' | 'handleNextLevel' | 'handlePreviousLevel' | 'setDifficulty' | 'setClueOrder' | 'togglePin' | 'togglePencilMark' | 'setToolOrder' | 'getChallengeResult'>;
type GameContextValue = GameSession['state'] & Actions;
const GameContext = createContext<GameContextValue | null>(null);

const ClockContext = createContext<GameSession | null>(null);

export function useGameTimer() {
  const session = useContext(ClockContext);
  if (!session) throw new Error('useGameTimer must be used within a GameProvider');
  const seconds = useSyncExternalStore(session.subscribeClock, session.clockSnapshot);
  return formatClock(seconds);
}

export function useGame() {
  const context = useContext(GameContext);
  if (!context) throw new Error('useGame must be used within a GameProvider');
  return context;
}

export function GameProvider({ children }: { children: ReactNode }) {
  const [session] = useState(() => {
    let storage: Storage | null = null;
    try { storage = window.localStorage; } catch { /* Save locally in memory when storage is disabled. */ }
    return new GameSession(new GameStorage(storage), loadCampaign, () => performance.now());
  });
  useSyncExternalStore(session.subscribe, session.snapshot);
  const state = session.state;
  useEffect(() => {
    const visibility = () => session.setForeground(!document.hidden);
    const hide = () => session.setForeground(false);
    visibility();
    document.addEventListener('visibilitychange', visibility);
    window.addEventListener('pagehide', hide);
    window.addEventListener('pageshow', visibility);
    return () => {
      document.removeEventListener('visibilitychange', visibility);
      window.removeEventListener('pagehide', hide);
      window.removeEventListener('pageshow', visibility);
      session.dispose();
    };
  }, [session]);
  useEffect(() => {
    if (!state.isPlaying) return;
    const id = window.setInterval(session.tick, 500);
    return () => window.clearInterval(id);
  }, [session, state.isPlaying]);

  const value: GameContextValue = {
    ...state,
    openCampaign: session.openCampaign, openChallenge: session.openChallenge, retryLoad: session.retryLoad,
    generatePuzzleForLevel: session.generatePuzzleForLevel, handleCellClick: session.handleCellClick,
    handleShapeSelect: session.handleShapeSelect, handleUndo: session.handleUndo, handleResetLevel: session.handleResetLevel,
    handleNextLevel: session.handleNextLevel, handlePreviousLevel: session.handlePreviousLevel, setDifficulty: session.setDifficulty,
    setGameVisible: session.setGameVisible, setClueOrder: session.setClueOrder, togglePin: session.togglePin,
    togglePencilMark: session.togglePencilMark, setToolOrder: session.setToolOrder, getChallengeResult: session.getChallengeResult,
  };
  return (
    <ClockContext.Provider value={session}>
      <GameContext.Provider value={value}>{children}</GameContext.Provider>
    </ClockContext.Provider>
  );
}
