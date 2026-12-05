import { CatShape, CircleShape, SquareShape, TriangleShape, type ConstraintDefinition, type PuzzleDefinition, type ShapeId } from './types';

// Regenerate cached campaigns whose clues were created with cats excluded from counts.
// Completed levels and player achievements are stored separately and remain intact.
export const CAMPAIGN_VERSION = 2;

function board(rows: (ShapeId | null)[][]) {
  return rows.map(row => row.map(shape => ({ shape: shape ?? CatShape, locked: shape !== null })));
}

function count(type: 'row' | 'column', index: number, shape: ShapeId, operator: 'none' | 'at_least', n = 0): ConstraintDefinition {
  return { type, index, rule: { shape, operator, count: n } };
}

interface Lesson {
  title: string;
  prompt: string;
  discovery: string;
  recap: string;
  definition: PuzzleDefinition;
}

const lessons: Record<number, Lesson> = {
  10000: {
    title: 'First observation',
    prompt: 'Read the two clues, then choose a shape for the cat in A1.',
    discovery: 'First collapse',
    recap: 'A1 had to be a circle, and a cat could not stay in the top row.',
    definition: {
      initialBoard: board([[null, SquareShape], [TriangleShape, CircleShape]]),
      constraints: [
        { type: 'cell', x: 0, y: 0, rule: { operator: 'is', shape: CircleShape } },
        count('row', 0, CatShape, 'none'),
      ],
    },
  },
  10001: {
    title: 'Cross-reference',
    prompt: 'Compare the top row with each column. Which shape can live at each crossing?',
    discovery: 'Cross-reference',
    recap: 'The top row ruled out circles. The left column ruled out triangles, leaving a square at A1.',
    definition: {
      initialBoard: board([[null, null], [CircleShape, TriangleShape]]),
      constraints: [count('row', 0, CircleShape, 'none'), count('column', 0, TriangleShape, 'none'), count('column', 1, SquareShape, 'none')],
    },
  },
  10002: {
    title: 'Superposition',
    prompt: 'Can one cell meet two shape clues at the same time?',
    discovery: 'Superposition',
    recap: 'Only the cat at A1 can count as a square across the top and a circle down the left.',
    definition: {
      initialBoard: board([[null, null], [null, null]]),
      constraints: [count('row', 0, SquareShape, 'at_least', 2), count('column', 0, CircleShape, 'at_least', 2), count('row', 1, SquareShape, 'none'), count('column', 1, CircleShape, 'none')],
    },
  },
};

export function getLesson(levelNumber: number): Lesson | undefined {
  return lessons[levelNumber];
}

export function isCampaignLevel(level: unknown): level is number {
  return typeof level === 'number' && Number.isInteger(level) && level >= 10000 && level < 60000;
}

