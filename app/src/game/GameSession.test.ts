import { describe, expect, it, vi } from 'vitest';
import { GameSession, type LoadCampaign } from './GameSession';
import { GameStorage } from './gameStorage';
import { getCampaignDefinition } from './campaign';
import { CircleShape, SquareShape, TriangleShape, CatShape } from './types';

function setup(initial?: [string, string][]) {
  const entries = new Map(initial);
  const backing = { getItem: (k: string) => entries.get(k) ?? null, setItem: (k: string, v: string) => { entries.set(k, v); } };
  const clock = { ms: 0 };
  const load: LoadCampaign = (id, ready) => { ready(getCampaignDefinition(id)); return () => {}; };
  const create = (loader = load) => new GameSession(new GameStorage(backing), loader, () => clock.ms);
  const game = create();
  game.setGameVisible(true);
  return { game, create, clock, entries };
}
const opening = getCampaignDefinition(10000);
const intersection = getCampaignDefinition(10002);

describe('persistent play sessions', () => {
  it('replaces campaigns cached under the old counting rules while retaining completed levels', () => {
    const { game, entries } = setup();
    game.generatePuzzleForLevel(10002);
    game.handleShapeSelect(0, 1, SquareShape);
    const currentKey = [...entries.keys()].find(key => key.startsWith('schrodingers_shapes_run_v1:campaign:'))!;
    const oldKey = 'schrodingers_shapes_run_v1:campaign:1:10002';
    expect(currentKey).not.toBe(oldKey);
    const oldRun = entries.get(currentKey)!;
    const profileKey = 'schrodingers_shapes_profile_v1';
    const profile = JSON.parse(entries.get(profileKey)!);
    profile.completedLevels = [10000, 10001];

    const migrated = setup([[oldKey, oldRun], [profileKey, JSON.stringify(profile)]]).game;
    migrated.openCampaign();
    expect(migrated.state.levelNumber).toBe(10002);
    expect(migrated.state.moveCount).toBe(0);
    expect(migrated.state.puzzle?.currentBoard[0][1].shape).toBe(CatShape);
    expect(migrated.state.completedLevels).toEqual([10000, 10001]);
  });

  it('migrates existing progress without awarding lesson discoveries for historical wins', () => {
    const { game, create } = setup([['schrodingers_shapes_level', '20007'], ['schrodingers_shapes_completed', '[10000,10001,20006,20006]']]);
    game.openCampaign();
    expect(game.state.levelNumber).toBe(20007);
    expect(game.state.completedLevels).toEqual([10000, 10001, 20006]);
    expect(game.state.completedLessons).toEqual([]);
    const again = create();
    expect(again.state.levelNumber).toBe(20007);
    expect(again.state.completedLevels).toEqual([10000, 10001, 20006]);
  });

  it('resumes exactly, including clock, undo, clue order, two pins, notes, and toolbar', () => {
    const { game, create, clock } = setup();
    game.generatePuzzleForLevel(10002);
    game.setClueOrder([2, 3, 1, 0]); game.togglePin(1); game.togglePin(3); game.togglePin(0);
    game.setToolOrder(['undo', 'notes', 'inspect']);
    game.togglePencilMark(1, 0, CircleShape);
    game.handleShapeSelect(0, 1, SquareShape); game.handleShapeSelect(0, 1, SquareShape);
    clock.ms = 3200; game.setForeground(false); clock.ms += 20000;
    const reopened = create(); reopened.openCampaign(); reopened.setGameVisible(true);
    const { state } = reopened;
    expect(state.timer).toBe('00:03');
    expect(state.moveCount).toBe(1);
    expect(state.puzzle?.currentBoard[0][1].shape).toBe(SquareShape);
    expect(state.clueOrder).toEqual([2, 3, 1, 0]);
    expect(state.pinnedClues).toEqual([1, 3]); expect(state.pencilMarks['1,0']).toEqual([CircleShape]);
    expect(state.toolOrder).toEqual(['undo', 'notes', 'inspect']);
    reopened.handleUndo();
    expect(reopened.state.puzzle?.currentBoard[0][1].shape).toBe(CatShape);
    expect(reopened.state.puzzle?.getCanUndo()).toBe(false);
    expect(reopened.state.moveCount).toBe(1);
    reopened.setGameVisible(false); clock.ms += 55000; reopened.tick();
    expect(reopened.state.timer).toBe('00:03');
  });

  it('restores finished campaign and challenge runs, keeping both track records independent', () => {
    const { game, create, clock } = setup();
    game.generatePuzzleForLevel(10002); game.handleShapeSelect(0, 1, SquareShape);
    game.openChallenge('daily-one', opening); game.handleCellClick(0, 0);
    clock.ms = 3000; game.handleShapeSelect(0, 0, CircleShape);
    expect(game.state.showVictory).toBe(true);
    expect(game.getChallengeResult('daily-one')).toEqual({ moves: 1, elapsedSeconds: 3 });
    expect(game.state.completedLevels).toEqual([]);
    game.openChallenge('daily-two', intersection);
    expect(game.state.moveCount).toBe(0);
    expect(game.state.puzzleSolved).toBe(false);
    game.openCampaign();
    expect(game.state.levelNumber).toBe(10002);
    expect(game.state.puzzle?.currentBoard[0][1].shape).toBe(SquareShape);
    game.handleShapeSelect(1, 0, CircleShape); game.handleShapeSelect(1, 1, TriangleShape);
    const resumed = create(); resumed.openCampaign();
    expect(resumed.state.puzzleSolved).toBe(true);
    expect(resumed.state.completedLevels).toEqual([10002]); expect(resumed.state.completedLessons).toEqual([10002]);
    resumed.openChallenge('daily-one', opening);
    expect(resumed.state.showVictory).toBe(true);
    resumed.handleResetLevel(); expect(resumed.state.puzzleSolved).toBe(false);
    expect(resumed.getChallengeResult('daily-one')?.moves).toBe(1);
    resumed.handleNextLevel(); expect(resumed.state.mode).toBe('campaign'); expect(resumed.state.levelNumber).toBe(10002);
  });

  it('ignores stale worker replies after opening another puzzle and permits retry after failure', () => {
    const { create } = setup();
    const callbacks: Array<{ ready: (p: typeof opening) => void; failed: () => void }> = [];
    const cancel = vi.fn();
    const game = create((_id, ready, failed) => { callbacks.push({ ready, failed }); return cancel; });
    game.generatePuzzleForLevel(20002); game.openCampaign(); expect(callbacks).toHaveLength(1);
    game.openChallenge('daily', intersection); callbacks[0].ready(opening);
    expect(game.state.challengeId).toBe('daily'); expect(cancel).toHaveBeenCalled();
    game.openCampaign(); callbacks[1].failed(); expect(game.state.loadError).toBeTruthy();
    game.retryLoad(); callbacks[2].ready(opening); expect(game.state.isLoaded).toBe(true);
    expect(game.state.mode).toBe('campaign');
  });

  it('ticks only the timer while leaving the board subscription idle', () => {
    const { game, clock } = setup();
    game.openCampaign();
    const board = vi.fn(); const timer = vi.fn();
    const stopBoard = game.subscribe(board); const stopTimer = game.subscribeClock(timer);
    clock.ms = 1040; game.tick(); clock.ms = 5020; game.tick();
    expect(board).not.toHaveBeenCalled(); expect(timer).toHaveBeenCalledTimes(2);
    expect(game.clockSnapshot()).toBe(5); expect(game.state.timer).toBe('00:05');
    stopBoard(); stopTimer();
  });

  it('remains playable without storage and tolerates malformed cached sessions', () => {
    const broken = { getItem: () => '{broken', setItem: () => { throw new Error('over quota'); } };
    const game = new GameSession(new GameStorage(broken), () => () => {}, () => 0);
    game.openCampaign(); game.handleShapeSelect(0, 0, CircleShape);
    game.openChallenge('daily', intersection); game.openCampaign();
    expect(game.state.completedLevels).toEqual([10000]); expect(game.state.puzzleSolved).toBe(true);
  });
});
