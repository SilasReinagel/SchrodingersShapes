import { describe, expect, it } from 'vitest';
import { CatShape, CircleShape, SquareShape, type ConstraintDefinition, type GameBoard } from '../../game/types';
import { clueObservation, clueText, inClueScope } from './clueText';

describe('clue inspection', () => {
  const row: ConstraintDefinition = { type: 'row', index: 2, rule: { operator: 'none', count: 0, shape: CircleShape } };
  const column: ConstraintDefinition = { ...row, type: 'column', index: 1 };
  const cell: ConstraintDefinition = { type: 'cell', x: 1, y: 2, rule: { shape: SquareShape, operator: 'is_not' } };

  it('names logical coordinates and locates the crossing on a rectangular board', () => {
    expect(clueText(row)).toEqual({ scope: 'Row C', rule: 'No circles' });
    expect(clueText(column).scope).toBe('Column 2');
    expect(clueText(cell).scope).toBe('Cell C2');
    expect(clueText(cell, true).scope).toBe('Cell B3');
    const crossing = [[1, 2], [2, 0], [2, 1]].filter(([r, c]) => [row, column, cell].every(clue => inClueScope(clue, r, c)));
    expect(crossing).toEqual([[2, 1]]);
  });

  it('distinguishes an unconstrained minimum of zero from a forbidden shape', () => {
    expect(clueText({ type: 'row', rule: { operator: 'at_least', count: 0, shape: SquareShape } }).rule).toBe('At least 0 squares');
  });

  it('reports cats separately from placed shapes within the selected clue', () => {
    const grid: GameBoard = [[{ shape: SquareShape, locked: true }, { shape: CatShape, locked: false }]];
    expect(clueObservation({ type: 'global', rule: { operator: 'exactly', count: 1, shape: SquareShape } }, grid)).toBe('1 square placed · 1 cat in superposition.');
    expect(clueObservation({ type: 'column', index: 1, rule: { operator: 'none', count: 0, shape: CatShape } }, grid)).toBe('1 cat remains in this area.');
  });
});
