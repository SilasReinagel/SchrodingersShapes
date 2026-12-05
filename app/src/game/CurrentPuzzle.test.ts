import { describe, expect, it } from 'vitest';
import { CurrentPuzzle } from './CurrentPuzzle';
import { CatShape, CircleShape, SquareShape, TriangleShape, type GameBoard } from './types';
import { checkAllConstraints } from './utils';

describe('CurrentPuzzle exact-count superposition', () => {
  it('rejects the screenshot board until column 2 contains exactly one square, including cats', () => {
    const board: GameBoard = ([
      [TriangleShape, SquareShape],
      [TriangleShape, CatShape],
      [CircleShape, CircleShape],
    ] as const).map(row => row.map(shape => ({ shape, locked: false })));
    const puzzle = new CurrentPuzzle({
      initialBoard: board,
      constraints: [
        { type: 'column', index: 1, rule: { shape: SquareShape, count: 1, operator: 'exactly' } },
        { type: 'row', index: 1, rule: { shape: CatShape, count: 1, operator: 'exactly' } },
      ],
    });

    expect(puzzle.currentConstraintStatuses).toEqual(['violated', 'satisfied']);
    expect(puzzle.isPuzzleSolved()).toBe(false);
    expect(checkAllConstraints(puzzle.currentBoard, puzzle.definition.constraints)).toBe(false);

    // Keep the required cat and remove the extra plain square.
    expect(puzzle.makeMove(1, 0, CircleShape)).toBe(true);
    expect(puzzle.currentConstraintStatuses).toEqual(['satisfied', 'satisfied']);
    expect(puzzle.isPuzzleSolved()).toBe(true);
    expect(checkAllConstraints(puzzle.currentBoard, puzzle.definition.constraints)).toBe(true);

    expect(puzzle.undoMove()).toBe(true);
    expect(puzzle.currentConstraintStatuses).toEqual(['violated', 'satisfied']);
    expect(puzzle.isPuzzleSolved()).toBe(false);
  });
});
