import { CatShape, ShapeNames } from '../../game/types';
import type { ConstraintDefinition, GameBoard } from '../../game/types';
import { getCellsInScope } from './constraintStatus';

export function cellName(row: number, col: number) {
  return String.fromCharCode(65 + row) + (col + 1);
}

export function inClueScope(clue: ConstraintDefinition, row: number, col: number) {
  switch (clue.type) {
    case 'global': return true;
    case 'row': return row === (clue.index ?? 0);
    case 'column': return col === (clue.index ?? 0);
    case 'cell': return row === clue.y && col === clue.x;
  }
}

export function clueText(clue: ConstraintDefinition, flip = false) {
  const noun = clue.rule.shape === undefined ? 'shape' : ShapeNames[clue.rule.shape].toLowerCase();
  if (clue.type === 'cell') {
    const location = flip ? cellName(clue.x, clue.y) : cellName(clue.y, clue.x);
    return { scope: 'Cell ' + location, rule: (clue.rule.operator === 'is' ? 'Must be a ' : 'Cannot be a ') + noun };
  }
  let scope = 'Whole board';
  if (clue.type !== 'global') {
    const index = clue.index ?? 0;
    const isRow = (clue.type === 'row') !== flip;
    scope = isRow ? 'Row ' + String.fromCharCode(65 + index) : 'Column ' + (index + 1);
  }
  const { operator, count } = clue.rule;
  if (operator === 'none' || (count === 0 && operator !== 'at_least')) return { scope, rule: 'No ' + noun + 's' };
  const amount = { exactly: 'Exactly ', at_least: 'At least ', at_most: 'At most ' }[operator];
  return { scope, rule: amount + count + ' ' + noun + (count === 1 ? '' : 's') };
}

export function clueObservation(clue: ConstraintDefinition, grid: GameBoard) {
  const cells = getCellsInScope(grid, clue);
  const cats = cells.filter(cell => cell.shape === CatShape).length;
  if (clue.type === 'cell') {
    const cell = cells[0];
    if (!cell) return '';
    if (cell.shape !== CatShape) return 'This cell holds a ' + ShapeNames[cell.shape].toLowerCase() + '.';
    return 'This cell holds a cat in superposition.';
  }
  if (clue.rule.shape === CatShape) {
    return cats + (cats === 1 ? ' cat remains' : ' cats remain') + ' in this area.';
  }
  const shape = clue.rule.shape;
  const placed = cells.filter(cell => cell.shape !== CatShape && (shape === undefined || cell.shape === shape)).length;
  const noun = shape === undefined ? 'shape' : ShapeNames[shape].toLowerCase();
  return placed + ' ' + noun + (placed === 1 ? '' : 's') + ' placed · ' + cats + (cats === 1 ? ' cat' : ' cats') + ' in superposition.';
}
