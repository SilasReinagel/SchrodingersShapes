import { CurrentPuzzle } from './CurrentPuzzle';
import { CAMPAIGN_VERSION, isCampaignLevel } from './campaignLessons';
import { type PuzzleDefinition, type ShapeId } from './types';

export type GameTool = 'inspect' | 'notes' | 'undo';
export const defaultTools: GameTool[] = ['inspect', 'notes', 'undo'];
export interface GameResult { elapsedSeconds: number; moves: number }
export interface PlayerProfile {
  campaignLevel: number;
  completedLevels: number[];
  completedLessons: number[];
  results: Record<string, GameResult>;
  toolOrder: GameTool[];
}

export interface PlaySession {
  key: string;
  challengeId: string | null;
  puzzle: CurrentPuzzle;
  elapsedMs: number;
  activeSince: number | null;
  started: boolean;
  placements: number;
  clueOrder: number[];
  pinnedClues: number[];
  pencilMarks: Record<string, ShapeId[]>;
}

interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}
const profileKey = 'schrodingers_shapes_profile_v1';
const sessionPrefix = 'schrodingers_shapes_run_v1:';

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
export function isShape(value: unknown): value is ShapeId {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 3;
}
function whole(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}
function isResult(value: unknown): value is GameResult {
  return isObject(value) && whole(value.elapsedSeconds) && whole(value.moves);
}
export function validOrder<T>(items: unknown, allowed: readonly T[]): T[] {
  if (!Array.isArray(items)) return [...allowed];
  return [...new Set([...items.filter((x): x is T => allowed.includes(x)), ...allowed])];
}

export function isPuzzleDefinition(value: unknown): value is PuzzleDefinition {
  if (!isObject(value) || !Array.isArray(value.initialBoard) || !Array.isArray(value.constraints)) return false;
  const rows = value.initialBoard;
  const width = Array.isArray(rows[0]) ? rows[0].length : 0;
  if (rows.length === 0 || rows.length > 32 || width === 0 || width > 32 || value.constraints.length < 1 || value.constraints.length > 500) return false;
  if (!rows.every(row => Array.isArray(row) && row.length === width && row.every(cell => isObject(cell) && isShape(cell.shape) && typeof cell.locked === 'boolean'))) return false;
  return value.constraints.every(c => {
    if (!isObject(c) || !isObject(c.rule)) return false;
    const { rule } = c;
    if (c.type === 'cell') return whole(c.x) && c.x < width && whole(c.y) && c.y < rows.length && isShape(rule.shape) && (rule.operator === 'is' || rule.operator === 'is_not');
    if (c.type === 'row' || c.type === 'column') {
      if (!whole(c.index) || c.index >= (c.type === 'row' ? rows.length : width)) return false;
    } else if (c.type !== 'global') return false;
    return whole(rule.count) && (isShape(rule.shape) || rule.shape === undefined) && ['none', 'exactly', 'at_most', 'at_least'].includes(String(rule.operator));
  });
}

export function sessionKey(level: number, id: string | null) {
  return id === null ? `campaign:${CAMPAIGN_VERSION}:${level}` : `challenge:${id}`;
}

export function freshSession(level: number, challengeId: string | null, definition: PuzzleDefinition): PlaySession {
  return {
    key: sessionKey(level, challengeId), challengeId, puzzle: new CurrentPuzzle(definition),
    elapsedMs: 0, activeSince: null, started: false, placements: 0,
    clueOrder: definition.constraints.map((_, index) => index), pinnedClues: [], pencilMarks: {},
  };
}

export function elapsedMs(run: PlaySession, now: number) {
  return run.elapsedMs + (run.activeSince === null ? 0 : Math.max(0, now - run.activeSince));
}

export class GameStorage {
  private memory = new Map<string, string>();
  constructor(private storage: StorageLike | null) {}

  private read(key: string): unknown {
    let value = this.memory.get(key);
    try { value ??= this.storage?.getItem(key) ?? undefined; } catch { /* Storage can be disabled. */ }
    if (!value) return null;
    try { return JSON.parse(value); } catch { return null; }
  }

  private write(key: string, value: unknown) {
    const raw = JSON.stringify(value);
    try {
      if (!this.storage) throw new Error('Storage unavailable');
      this.storage.setItem(key, raw);
      this.memory.delete(key);
    } catch {
      // Keep the session playable if the browser denies writes or reaches quota.
      this.memory.set(key, raw);
    }
  }

  profile(): PlayerProfile {
    const saved = this.read(profileKey);
    const profile = isObject(saved) ? saved : {};
    const legacyLevel = Number(this.read('schrodingers_shapes_level'));
    const legacyCompletions = this.read('schrodingers_shapes_completed');
    const completed = Array.isArray(profile.completedLevels) ? profile.completedLevels : Array.isArray(legacyCompletions) ? legacyCompletions : [];
    const results: PlayerProfile['results'] = Object.create(null);
    if (isObject(profile.results)) for (const [id, result] of Object.entries(profile.results)) {
      if (isResult(result)) results[id] = result;
    }
    return {
      campaignLevel: isCampaignLevel(profile.campaignLevel) ? profile.campaignLevel : isCampaignLevel(legacyLevel) ? legacyLevel : 10000,
      completedLevels: [...new Set(completed.filter(isCampaignLevel))],
      completedLessons: Array.isArray(profile.completedLessons) ? [...new Set(profile.completedLessons.filter(isCampaignLevel))] : [],
      results, toolOrder: validOrder(profile.toolOrder, defaultTools),
    };
  }

  updateProfile(change: (profile: PlayerProfile) => void): PlayerProfile {
    const profile = this.profile();
    change(profile);
    this.write(profileKey, profile);
    return profile;
  }

  save(run: PlaySession, now: number) {
    this.write(sessionPrefix + run.key, {
      definition: run.puzzle.definition, moves: run.puzzle.moveHistory, started: run.started,
      elapsedMs: Math.floor(elapsedMs(run, now)), placements: run.placements,
      clueOrder: run.clueOrder, pinnedClues: run.pinnedClues, pencilMarks: run.pencilMarks,
    });
  }

  restore(level: number, challengeId: string | null, expected?: PuzzleDefinition): PlaySession | null {
    const saved = this.read(sessionPrefix + sessionKey(level, challengeId));
    if (!isObject(saved) || !isPuzzleDefinition(saved.definition)) return null;
    if (expected && JSON.stringify(expected) !== JSON.stringify(saved.definition)) return null;
    const run = freshSession(level, challengeId, expected ?? saved.definition);
    if (!Array.isArray(saved.moves)) return null;
    for (const move of saved.moves) {
      if (!isObject(move) || !whole(move.x) || !whole(move.y) || !isShape(move.shape) || !run.puzzle.makeMove(move.x, move.y, move.shape)) return null;
    }
    run.elapsedMs = whole(saved.elapsedMs) ? saved.elapsedMs : 0;
    run.placements = Math.max(whole(saved.placements) ? saved.placements : 0, run.puzzle.moveHistory.length);
    run.started = saved.started === true || run.placements > 0;
    run.clueOrder = validOrder(saved.clueOrder, run.clueOrder);
    run.pinnedClues = Array.isArray(saved.pinnedClues) ? [...new Set(saved.pinnedClues.filter(index => run.clueOrder.includes(index)))].slice(0, 2) : [];
    if (isObject(saved.pencilMarks)) for (const [key, shapes] of Object.entries(saved.pencilMarks)) {
      const [row, col] = key.split(',').map(Number);
      if (key === `${row},${col}` && run.puzzle.canMove(col, row) && Array.isArray(shapes)) run.pencilMarks[key] = [...new Set(shapes.filter(isShape))];
    }
    return run;
  }
}
