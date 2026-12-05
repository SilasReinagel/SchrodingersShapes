import { 
  GameBoard, 
  ConstraintDefinition, 
  CountConstraint,
  CellConstraint,
  CatShape, 
  isCountConstraint, 
  isCellConstraint,
  ConstraintState
} from '../../game/types';

/**
 * Cats count as every shape simultaneously. Cat clues count only cats;
 * an unspecified shape counts every cell.
 */
const countShapes = (
  cells: { shape: number }[], 
  shape: number | undefined
): number => {
  return cells.filter(cell => shape === undefined || cell.shape === shape || cell.shape === CatShape).length;
};

/**
 * Get cells for a constraint's scope
 */
export const getCellsInScope = (grid: GameBoard, constraint: ConstraintDefinition): { shape: number }[] => {
  if (isCountConstraint(constraint)) {
    const { type, index = 0 } = constraint;
    
    if (type === 'global') {
      return grid.flat();
    }
    
    if (type === 'row') {
      return grid[index] || [];
    }
    
    if (type === 'column') {
      return grid.map(row => row[index]).filter(Boolean);
    }
  }
  
  if (isCellConstraint(constraint)) {
    const cell = grid[constraint.y]?.[constraint.x];
    return cell ? [cell] : [];
  }
  
  return [];
};

/**
 * Check a count constraint and return detailed state
 */
const checkCountConstraintState = (
  grid: GameBoard, 
  constraint: CountConstraint
): ConstraintState => {
  const { rule } = constraint;
  
  // For "none" and "at_most" operators, shape must be defined
  if ((rule.operator === 'none' || rule.operator === 'at_most') && rule.shape === undefined) {
    console.warn(`Constraint with operator "${rule.operator}" must have a shape defined`);
    return 'in_progress';
  }
  
  const cells = getCellsInScope(grid, constraint);
  const matching = countShapes(cells, rule.shape);
  
  switch (rule.operator) {
    case 'exactly':
      return matching === rule.count ? 'satisfied' : 'violated';
    
    case 'at_least': {
      // Satisfied: have enough
      if (matching >= rule.count) {
        return 'satisfied';
      }
      // Can't be violated with cats (they could become target)
      return 'in_progress';
    }
    
    case 'at_most': {
      // Violated: have too many matching shapes
      // Cats count as matching because they're in superposition (they ARE every shape)
      if (matching > rule.count) {
        return 'violated';
      }
      return 'satisfied';
    }
    
    case 'none': {
      // Violated: have any matching shapes (including cats)
      // Cats count as matching because they're in superposition (they ARE every shape)
      // This is the critical fix: cats ARE triangles (and all shapes), so "no triangles" is violated if cats exist
      if (matching > 0) {
        return 'violated';
      }
      return 'satisfied';
    }
    
    default:
      return 'in_progress';
  }
};

/**
 * Check a cell constraint and return detailed state
 */
const checkCellConstraintState = (
  grid: GameBoard, 
  constraint: CellConstraint
): ConstraintState => {
  const cell = grid[constraint.y]?.[constraint.x];
  if (!cell) return 'in_progress';
  
  const { shape, operator } = constraint.rule;
  
  if (operator === 'is') {
    // "Cell is X"
    if (shape === CatShape) {
      // Must be cat
      return cell.shape === CatShape ? 'satisfied' : 'violated';
    }
    // Satisfied if cell is target or is cat (cat can become anything)
    if (cell.shape === shape) return 'satisfied';
    if (cell.shape === CatShape) return 'satisfied'; // Cat counts as matching
    return 'violated';
  }
  
  if (operator === 'is_not') {
    // "Cell is not X"
    if (shape === CatShape) {
      // Must not be cat - satisfied if committed to any shape
      return cell.shape !== CatShape ? 'satisfied' : 'in_progress';
    }
    // Violated if cell IS the forbidden shape
    if (cell.shape === shape) return 'violated';
    // In progress if cat (could still become forbidden)
    if (cell.shape === CatShape) return 'in_progress';
    // Satisfied if committed to different shape
    return 'satisfied';
  }
  
  return 'in_progress';
};

/**
 * Get detailed constraint state (satisfied, in_progress, or violated)
 */
export const getConstraintState = (
  grid: GameBoard, 
  constraint: ConstraintDefinition
): ConstraintState => {
  if (isCountConstraint(constraint)) {
    return checkCountConstraintState(grid, constraint);
  }
  
  if (isCellConstraint(constraint)) {
    return checkCellConstraintState(grid, constraint);
  }
  
  return 'in_progress';
};

/**
 * Get states for all constraints
 */
export const getConstraintStates = (
  grid: GameBoard, 
  constraints: ConstraintDefinition[]
): ConstraintState[] => {
  return constraints.map(constraint => getConstraintState(grid, constraint));
};

