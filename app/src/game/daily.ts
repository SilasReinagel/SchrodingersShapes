import {
  isCellConstraint, type ConstraintDefinition, type CountConstraint, type PuzzleDefinition, type ShapeId,
} from './types';

export type Challenge = { id: string; title: string; definition: PuzzleDefinition };

const operators = { e: 'exactly', l: 'at_least', m: 'at_most', n: 'none' } as const;
type OperatorCode = keyof typeof operators;
const operatorCode: Record<CountConstraint['rule']['operator'], OperatorCode> = {
  exactly: 'e', at_least: 'l', at_most: 'm', none: 'n',
};

// v1 puzzle records, with exact counts corrected to include cats in superposition.
// Each digit is a shape, with 4 added for locked cells.
// Example clue: c0e21 = column 0, exactly one circle (shape 2).
const dailyPlates = [
  ['A single trace', '00-00_ge32.c0e01.r1e10.c1e20'],
  ['Parallax', '006-000_r1e10.c0e20.c2e31.ge33.r0e01'],
  ['Split spectrum', '600-000_c2e10.c1e20.r1e32.r0e21.c1e31.r0e31.c0e01'],
  ['Double exposure', '070-050-000_c2e23.ge25.c1e20.c2e02.r0e11.ge15.r0e00.r2e02'],
  ['The missing signal', '05-00-00_c0e21.r2e21.r1e01.r0e31.r2e30.c0e00.c1e12'],
  ['Echo chamber', '070-000-005_c0e32.r0e10.c0e12.ge24.r2e12.c2e00.c1e01.c2e22.r2e01'],
  ['Interference', '000-050_c1e31.r1e00.ge33.c0e01.r1e11.c2e20.c1e20'],
] as const;

function readDefinition(record: string): PuzzleDefinition | null {
  if (record.length > 315) return null;
  const parts = record.split('_');
  if (parts.length !== 2) return null;
  const [board, rules] = parts;
  if (!/^[0-7]{1,4}(-[0-7]{1,4}){0,3}$/.test(board)) return null;
  const rows = board.split('-');
  const width = rows[0].length;
  if (rows.some(row => row.length !== width)) return null;
  const initialBoard = rows.map(row => [...row].map(digit => ({
    shape: (Number(digit) % 4) as ShapeId, locked: Number(digit) >= 4,
  })));
  const tokens = rules.split('.');
  if (tokens.length > 40) return null;
  const constraints: ConstraintDefinition[] = [];
  for (const token of tokens) {
    const cell = /^p([0-3])([0-3])([in])([0-3])$/.exec(token);
    if (cell) {
      const x = Number(cell[1]);
      const y = Number(cell[2]);
      if (x >= width || y >= rows.length) return null;
      constraints.push({ type: 'cell', x, y, rule: {
        operator: cell[3] === 'i' ? 'is' : 'is_not', shape: Number(cell[4]) as ShapeId,
      } });
      continue;
    }
    const count = /^(g|[rc][0-3])([elmn])([0-3x])([0-9a-g])$/.exec(token);
    if (!count) return null;
    const type = count[1] === 'g' ? 'global' : count[1][0] === 'r' ? 'row' : 'column';
    const index = type === 'global' ? undefined : Number(count[1][1]);
    if (index !== undefined && index >= (type === 'row' ? rows.length : width)) return null;
    const value = parseInt(count[4], 36);
    const scopeSize = type === 'global' ? width * rows.length : type === 'row' ? width : rows.length;
    if (value > scopeSize || (count[3] === 'x' && (count[2] === 'm' || count[2] === 'n'))) return null;
    constraints.push({
      type, ...(index === undefined ? {} : { index }), rule: {
        operator: operators[count[2] as OperatorCode], count: value,
        ...(count[3] === 'x' ? {} : { shape: Number(count[3]) as ShapeId }),
      },
    });
  }
  return { initialBoard, constraints };
}

/** Preserve the starting board and clues of a campaign puzzle across future generator changes. */
export function createChallengeId(definition: PuzzleDefinition): string {
  const board = definition.initialBoard.map(row =>
    row.map(cell => cell.shape + (cell.locked ? 4 : 0)).join('')
  ).join('-');
  const rules = definition.constraints.map(clue => {
    if (isCellConstraint(clue)) {
      const operator = clue.rule.operator === 'is' ? 'i' : 'n';
      return `p${clue.x}${clue.y}${operator}${clue.rule.shape}`;
    }
    const scope = clue.type === 'global' ? 'g' : `${clue.type[0]}${clue.index ?? 0}`;
    const { operator, count, shape } = clue.rule;
    return `${scope}${operatorCode[operator]}${shape ?? 'x'}${count.toString(36)}`;
  });
  return `b1-${board}_${rules.join('.')}`;
}

const dayLength = 86_400_000;
const shapeOrders: readonly (readonly ShapeId[])[] = [
  [0, 1, 2, 3], [0, 1, 3, 2], [0, 2, 1, 3], [0, 2, 3, 1], [0, 3, 1, 2], [0, 3, 2, 1],
];

export function getDailyId(date = new Date()): string {
  return 'd1-' + date.toISOString().slice(0, 10);
}

/** v1 dates, template order and transforms form a permanent link format. */
export function resolveChallenge(id: string): Challenge | null {
  if (id.startsWith('b1-')) {
    const definition = readDefinition(id.slice(3));
    return definition && { id, title: 'Friend challenge', definition };
  }
  if (!/^d1-\d{4}-\d{2}-\d{2}$/.test(id)) return null;
  const date = new Date(`${id.slice(3)}T00:00:00Z`);
  if (!Number.isFinite(date.getTime()) || getDailyId(date) !== id) return null;

  // A fixed positive epoch makes pre-1970 links work without negative modulo.
  const day = Math.floor((date.getTime() - Date.parse('0000-01-01T00:00:00Z')) / dayLength);
  const [title, record] = dailyPlates[day % dailyPlates.length];
  const definition = readDefinition(record)!;
  const week = Math.floor(day / dailyPlates.length);
  const shapeOrder = shapeOrders[week % shapeOrders.length];
  const height = definition.initialBoard.length;
  const width = definition.initialBoard[0].length;
  // Translate rows and columns together with their clues; never change cat semantics.
  const shiftRow = (row: number) => (row + Math.floor(week / 6)) % height;
  const shiftColumn = (col: number) => (col + Math.floor(week / (6 * height))) % width;
  const initialBoard = definition.initialBoard.map(row => [...row]);
  definition.initialBoard.forEach((row, y) => row.forEach((cell, x) => {
    initialBoard[shiftRow(y)][shiftColumn(x)] = { ...cell, shape: shapeOrder[cell.shape] };
  }));
  const constraints: ConstraintDefinition[] = definition.constraints.map(clue => {
    if (isCellConstraint(clue)) return { ...clue, x: shiftColumn(clue.x), y: shiftRow(clue.y),
      rule: { ...clue.rule, shape: shapeOrder[clue.rule.shape] } };
    const index = clue.type === 'global' ? undefined
      : clue.type === 'row' ? shiftRow(clue.index!) : shiftColumn(clue.index!);
    return { ...clue, ...(index === undefined ? {} : { index }), rule: {
      ...clue.rule, ...(clue.rule.shape === undefined ? {} : { shape: shapeOrder[clue.rule.shape] }),
    } };
  });
  return { id, title, definition: { initialBoard, constraints } };
}

export function createChallengeLink(origin: string, id: string, placements: number, seconds: number): string {
  const link = new URL('/challenge/' + id, origin);
  link.searchParams.set('from', 'friend');
  link.searchParams.set('m', String(placements));
  link.searchParams.set('s', String(seconds));
  return link.href;
}

export function readFriendResult(query: string) {
  const params = new URLSearchParams(query);
  if (params.get('from') !== 'friend') return null;
  const placements = params.get('m');
  const seconds = params.get('s');
  if (!placements || !seconds || !/^\d{1,5}$/.test(placements) || !/^\d{1,6}$/.test(seconds)) return null;
  return { placements: Number(placements), seconds: Number(seconds) };
}
