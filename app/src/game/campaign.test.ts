import { describe, expect, it } from 'vitest';
import { getCampaignDefinition } from './campaign';
import { countSolutions } from './PuzzleSolver';
import { CurrentPuzzle } from './CurrentPuzzle';
import { CatShape, CircleShape, SquareShape, TriangleShape, type PuzzleDefinition, type ShapeId } from './types';

const solutions: ShapeId[][][] = [
  [[CircleShape, SquareShape], [TriangleShape, CircleShape]],
  [[SquareShape, TriangleShape], [CircleShape, TriangleShape]],
  [[CatShape, SquareShape], [CircleShape, TriangleShape]],
];

function content(def: PuzzleDefinition) {
  return JSON.stringify([def.initialBoard, def.constraints.map(c => JSON.stringify(c)).sort()]);
}

describe('versioned campaign', () => {
  it.each([20000, 30000, 40000, 50000])('generates a solvable opening with cat-inclusive counts at %s', level => {
    const definition = getCampaignDefinition(level);
    expect(new CurrentPuzzle(definition).isPuzzleSolved()).toBe(false);
    expect(countSolutions(definition.initialBoard, definition.constraints, 1)).toBe(1);
  });

  it.each(solutions.map((solution, index) => ({ level: 10000 + index, solution })))('teaches a unique, initially unsolved board at $level', ({ level, solution }) => {
    const definition = getCampaignDefinition(level);
    expect(countSolutions(definition.initialBoard, definition.constraints, 2)).toBe(1);
    const puzzle = new CurrentPuzzle(definition);
    expect(puzzle.isPuzzleSolved()).toBe(false);
    solution.forEach((row, y) => row.forEach((s, x) => puzzle.makeMove(x, y, s)));
    expect(puzzle.isPuzzleSolved()).toBe(true);
    expect(puzzle.getMoveCount()).toBe(level - 9999);
  });

  it('keeps the opening distinct and reconstructs the exact same puzzle from its ID', () => {
    const ids = Array.from({ length: 11 }, (_, i) => 10000 + i);
    const puzzles = ids.map(id => content(getCampaignDefinition(id)));
    expect(new Set(puzzles).size).toBe(ids.length);
    expect(content(getCampaignDefinition(10009))).toBe(puzzles[9]);
    expect(content(getCampaignDefinition(10011))).not.toBe(puzzles[10]);
  });

  it('counts the upper-left cat toward both crossing clues', () => {
    const p = new CurrentPuzzle(getCampaignDefinition(10002));
    p.makeMove(1, 0, SquareShape);
    p.makeMove(0, 1, CircleShape);
    p.makeMove(1, 1, TriangleShape);
    expect(p.currentConstraintStatuses).toEqual(Array(4).fill('satisfied'));
    p.makeMove(0, 0, CircleShape);
    expect(p.currentConstraintStatuses[0]).not.toBe('satisfied');
    p.makeMove(0, 0, SquareShape);
    expect(p.currentConstraintStatuses[1]).not.toBe('satisfied');
  });
});
