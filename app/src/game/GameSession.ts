import { decodeLevelNumber, getStartingLevelNumber, stepCampaignLevel } from './LevelNumber';
import { getLesson, isCampaignLevel } from './campaignLessons';
import { GameStorage, defaultTools, elapsedMs, freshSession, isPuzzleDefinition, isShape, sessionKey, validOrder } from './gameStorage';
import type { GameTool, PlaySession } from './gameStorage';
import type { Difficulty, PuzzleDefinition, ShapeId } from './types';

export type LoadCampaign = (level: number, ready: (puzzle: PuzzleDefinition) => void, failed: () => void) => () => void;

export function formatClock(seconds: number) {
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
}

export class GameSession {
  private listeners = new Set<() => void>();
  private revision = 0;
  private clockListeners = new Set<() => void>();
  private run: PlaySession | null = null;
  private profile;
  private campaignLevel: number;
  private visible = false;
  private foreground = true;
  private cancelLoad: (() => void) | null = null;
  private pendingKey: string | null = null;
  private generation = 0;
  private error: string | null = null;
  private activeChallenge: string | null = null;
  private displayedSeconds = 0;

  constructor(private storage: GameStorage, private load: LoadCampaign, private now: () => number) {
    this.profile = storage.profile();
    this.campaignLevel = this.profile.campaignLevel;
  }

  subscribe = (notify: () => void) => {
    this.listeners.add(notify);
    return () => { this.listeners.delete(notify); };
  };
  snapshot = () => this.revision;
  subscribeClock = (notify: () => void) => {
    this.clockListeners.add(notify);
    return () => { this.clockListeners.delete(notify); };
  };
  clockSnapshot = () => this.displayedSeconds;
  private notifyClock() { for (const listener of this.clockListeners) listener(); }

  private notify() {
    this.notifyClock();
    this.revision++;
    for (const listener of this.listeners) listener();
  }

  get state() {
    const run = this.run;
    const levelNumber = this.campaignLevel;
    const { difficulty, seed } = decodeLevelNumber(levelNumber);
    const seconds = this.displayedSeconds;
    const solved = run?.puzzle.isPuzzleSolved() ?? false;
    return {
      puzzle: run?.puzzle ?? null, isLoaded: !!run, isPlaying: run?.activeSince != null,
      puzzleSolved: solved, showVictory: solved, difficulty, seed, levelNumber,
      timer: formatClock(seconds),
      elapsedSeconds: seconds, moveCount: run?.placements ?? 0,
      mode: this.activeChallenge === null ? 'campaign' as const : 'challenge' as const,
      challengeId: this.activeChallenge, loadError: this.error,
      clueOrder: run?.clueOrder ?? [], pinnedClues: run?.pinnedClues ?? [], pencilMarks: run?.pencilMarks ?? {},
      toolOrder: this.profile.toolOrder, completedLevels: this.profile.completedLevels, completedLessons: this.profile.completedLessons,
      completedChallenges: Object.keys(this.profile.results),
    };
  }

  getChallengeResult = (id: string) => this.profile.results[id] ?? null;

  private suspendClock() {
    if (this.run && this.run.activeSince !== null) {
      this.run.elapsedMs = elapsedMs(this.run, this.now());
      this.run.activeSince = null;
    }
  }

  private syncClock() {
    if (this.run && this.visible && this.foreground && !this.run.puzzle.isPuzzleSolved()) {
      this.run.started = true;
      this.run.activeSince ??= this.now();
    } else {
      this.suspendClock();
    }
  }

  private checkpoint() {
    if (this.run) {
      const now = this.now();
      this.displayedSeconds = Math.floor(elapsedMs(this.run, now) / 1000);
      this.storage.save(this.run, now);
    }
  }

  tick = () => {
    if (!this.run || this.run.activeSince === null) return;
    const seconds = Math.floor(elapsedMs(this.run, this.now()) / 1000);
    if (seconds === this.displayedSeconds) return;
    this.displayedSeconds = seconds;
    if (seconds % 5 === 0) this.checkpoint();
    this.notifyClock();
  };

  setGameVisible = (visible: boolean) => {
    if (this.visible === visible) return;
    this.visible = visible;
    this.syncClock();
    this.checkpoint();
    this.notify();
  };

  setForeground = (foreground: boolean) => {
    if (this.foreground === foreground) return;
    this.foreground = foreground;
    this.syncClock();
    this.checkpoint();
    this.notify();
  };

  private stopLoad() {
    this.generation++;
    this.cancelLoad?.();
    this.cancelLoad = null;
    this.pendingKey = null;
  }

  private leave() {
    this.stopLoad();
    this.suspendClock();
    this.checkpoint();
    this.run = null;
    this.error = null;
    this.displayedSeconds = 0;
  }

  private enter(run: PlaySession) {
    this.run = run;
    this.pendingKey = null;
    this.cancelLoad = null;
    this.syncClock();
    this.checkpoint();
    if (run.puzzle.isPuzzleSolved()) this.recordWin();
    this.notify();
  }

  openCampaign = () => this.generatePuzzleForLevel(this.campaignLevel);
  retryLoad = () => this.openCampaign();

  generatePuzzleForLevel = (level: number) => {
    if (!isCampaignLevel(level)) return;
    const key = sessionKey(level, null);
    if (this.run?.key === key || this.pendingKey === key) return;
    this.leave();
    this.activeChallenge = null;
    this.campaignLevel = level;
    this.profile = this.storage.updateProfile(profile => { profile.campaignLevel = level; });
    const cached = this.storage.restore(level, null);
    if (cached) { this.enter(cached); return; }
    const lesson = getLesson(level);
    if (lesson) { this.enter(freshSession(level, null, lesson.definition)); return; }
    const token = this.generation;
    this.pendingKey = key;
    this.notify();
    const cancel = this.load(level, definition => {
      if (this.generation === token) this.enter(freshSession(level, null, definition));
    }, () => {
      if (this.generation !== token) return;
      this.pendingKey = null;
      this.cancelLoad = null;
      this.error = 'This experiment could not be prepared.';
      this.notify();
    });
    if (this.pendingKey === key) this.cancelLoad = cancel;
  };

  openChallenge = (id: string, definition: PuzzleDefinition) => {
    if (!id || !isPuzzleDefinition(definition) || this.run?.challengeId === id) return;
    this.leave();
    this.activeChallenge = id;
    const level = this.campaignLevel;
    this.enter(this.storage.restore(level, id, definition) ?? freshSession(level, id, definition));
  };

  handleNextLevel = () => {
    if (this.activeChallenge !== null) this.openCampaign();
    else this.generatePuzzleForLevel(stepCampaignLevel(this.campaignLevel, 1));
  };
  handlePreviousLevel = () => {
    if (this.activeChallenge !== null) this.openCampaign();
    else this.generatePuzzleForLevel(stepCampaignLevel(this.campaignLevel, -1));
  };
  setDifficulty = (difficulty: Difficulty) => {
    const start = getStartingLevelNumber(difficulty);
    const completed = new Set(this.profile.completedLevels);
    let level = start;
    while (level < start + 10000 && completed.has(level)) level++;
    this.generatePuzzleForLevel(level >= start + 10000 ? start : level);
  };

  private recordWin() {
    const run = this.run;
    if (!run) return;
    const { challengeId } = run;
    this.profile = this.storage.updateProfile(profile => {
      if (challengeId !== null) {
        const result = { elapsedSeconds: this.displayedSeconds, moves: run.placements };
        const previous = profile.results[challengeId];
        if (!previous || result.elapsedSeconds < previous.elapsedSeconds || (result.elapsedSeconds === previous.elapsedSeconds && result.moves < previous.moves)) {
          profile.results[challengeId] = result;
        }
      } else {
        const level = this.campaignLevel;
        if (!profile.completedLevels.includes(level)) profile.completedLevels.push(level);
        if (getLesson(level) && !profile.completedLessons.includes(level)) profile.completedLessons.push(level);
      }
    });
  }

  private start(run: PlaySession) {
    if (run.started) return;
    run.started = true;
    this.syncClock();
  }

  handleCellClick = (row: number, col: number) => {
    const run = this.run;
    if (!run || run.started || run.puzzle.isPuzzleSolved() || !run.puzzle.canMove(col, row)) return;
    this.start(run);
    this.checkpoint();
    this.notify();
  };

  handleShapeSelect = (row: number, col: number, shape: ShapeId) => {
    const run = this.run;
    if (!run || run.puzzle.isPuzzleSolved() || !isShape(shape) || !run.puzzle.makeMove(col, row, shape)) return;
    this.start(run);
    run.placements++;
    this.syncClock();
    this.checkpoint();
    if (run.puzzle.isPuzzleSolved()) this.recordWin();
    this.notify();
  };

  handleUndo = () => {
    const run = this.run;
    if (!run || run.puzzle.isPuzzleSolved() || !run.puzzle.undoMove()) return;
    this.checkpoint();
    this.notify();
  };

  handleResetLevel = () => {
    const run = this.run;
    if (!run) return;
    const fresh = freshSession(this.campaignLevel, run.challengeId, run.puzzle.definition);
    fresh.clueOrder = run.clueOrder;
    fresh.pinnedClues = run.pinnedClues;
    this.enter(fresh);
  };

  setClueOrder = (order: number[]) => {
    const run = this.run;
    if (!run) return;
    run.clueOrder = validOrder(order, run.puzzle.definition.constraints.map((_, i) => i));
    this.checkpoint();
    this.notify();
  };

  togglePin = (index: number) => {
    const run = this.run;
    if (!run || !run.clueOrder.includes(index) || (!run.pinnedClues.includes(index) && run.pinnedClues.length >= 2)) return;
    run.pinnedClues = run.pinnedClues.includes(index) ? run.pinnedClues.filter(i => i !== index) : [...run.pinnedClues, index];
    this.checkpoint();
    this.notify();
  };

  togglePencilMark = (row: number, col: number, shape: ShapeId) => {
    const run = this.run;
    if (!run || run.puzzle.isPuzzleSolved() || !run.puzzle.canMove(col, row) || !isShape(shape)) return;
    this.start(run);
    const key = `${row},${col}`;
    const old = run.pencilMarks[key] ?? [];
    const marks = old.includes(shape) ? old.filter(s => s !== shape) : [...old, shape];
    run.pencilMarks = { ...run.pencilMarks, [key]: marks };
    if (!marks.length) delete run.pencilMarks[key];
    this.checkpoint();
    this.notify();
  };

  setToolOrder = (order: GameTool[]) => {
    this.profile = this.storage.updateProfile(profile => { profile.toolOrder = validOrder(order, defaultTools); });
    this.notify();
  };

  dispose = () => {
    this.stopLoad();
    this.suspendClock();
    this.checkpoint();
  };
}
