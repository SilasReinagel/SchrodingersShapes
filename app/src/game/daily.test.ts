import { describe, expect, it } from 'vitest';
import { createChallengeId, createChallengeLink, getDailyId, readFriendResult, resolveChallenge } from './daily';
import { countSolutions } from './PuzzleSolver';
import { CurrentPuzzle } from './CurrentPuzzle';
import { getLesson } from './campaignLessons';
import { canUsePalette } from './notebook';

describe('published challenges', () => {
  it('keeps dated daily links deterministic with cat-inclusive clue totals', () => {
    const daily = resolveChallenge('d1-2026-12-02')!;
    expect(createChallengeId(daily.definition)).toBe('b1-00-60-00_c1e31.r0e31.r2e01.r1e11.r0e10.c1e00.c0e22');
    expect(getDailyId(new Date('2026-12-01T20:00:00-06:00'))).toBe(daily.id);
  });

  it('offers seven distinct unsolved experiments with exactly one solution each week', () => {
    const boards = new Set<string>();
    for (let day = 1; day <= 28; day++) {
      const puzzle = resolveChallenge(getDailyId(new Date(Date.UTC(2026, 11, day))))!.definition;
      expect(new CurrentPuzzle(puzzle).isPuzzleSolved()).toBe(false);
      expect(countSolutions(puzzle.initialBoard, puzzle.constraints, 2)).toBe(1);
      boards.add(createChallengeId(puzzle));
    }
    expect(boards.size).toBe(28);
  });

  it('round-trips public clues and locked cells for every lesson, without storing player moves', () => {
    for (const level of [10000, 10001, 10002]) {
      const definition = getLesson(level)!.definition;
      const id = createChallengeId(definition);
      const puzzle = new CurrentPuzzle(definition);
      puzzle.makeMove(0, 0, 2);
      expect(createChallengeId(puzzle.definition)).toBe(id);
      expect(resolveChallenge(id)?.definition).toEqual(definition);
    }
  });

  it('marks shared links and reads bounded comparison numbers only from a friend link', () => {
    const id = getDailyId(new Date('2026-12-02T00:00Z'));
    const url = new URL(createChallengeLink('https://example.org', id, 7, 13));
    expect(url.pathname).toBe('/challenge/' + id);
    expect(url.searchParams.get('from')).toBe('friend');
    expect(readFriendResult(url.search)).toEqual({ placements: 7, seconds: 13 });
    for (const query of ['?m=7&s=13', '?from=friend&m=-5&s=13', '?from=friend&m=5&s=Infinity']) {
      expect(readFriendResult(query)).toBeNull();
    }
  });

  it('rejects malformed dates, oversized records, coordinates outside the grid and unknown rules', () => {
    for (const id of ['d1-2026-02-30', 'd2-2026-01-01', 'b1-00-0_ge21', 'b1-00_p30i2', 'b1-00_r1e11',
      'b1-00_gc21', 'b1-00_ge2g', 'b1-00_ge21.' , 'b1-00000_ge21', 'b1-00_' + 'ge21.'.repeat(100)]) {
      expect(resolveChallenge(id)).toBeNull();
    }
  });
});

describe('notebook', () => {
  it('awards each cosmetic for the matching accomplishment', () => {
    expect(canUsePalette('ultraviolet', [], [])).toBe(true);
    expect(canUsePalette('verdigris', [10000], [])).toBe(false);
    expect(canUsePalette('verdigris', [10001], [])).toBe(true);
    expect(canUsePalette('afterglow', [10002], [])).toBe(true);
    expect(canUsePalette('moonrise', [], ['b1-00_ge21'])).toBe(false);
    expect(canUsePalette('moonrise', [], ['d1-2026-12-02'])).toBe(true);
  });
});
