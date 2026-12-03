import { CAMPAIGN_VERSION, getLesson, isCampaignLevel } from './campaignLessons';
import { PuzzleGenerator } from './PuzzleGenerator';
import { countSolutions } from './PuzzleSolver';
import { getConstraintStates } from '../components/constraints/constraintStatus';
import { decodeLevelNumber } from './LevelNumber';
import type { PuzzleDefinition } from './types';

function fingerprint(puzzle: PuzzleDefinition) {
  return JSON.stringify([puzzle.initialBoard, puzzle.constraints.map(clue => JSON.stringify(clue)).sort()]);
}

function generate(level: number, rejected: Set<string>) {
  const { difficulty } = decodeLevelNumber(level);
  for (let retry = 0; retry < 128; retry++) {
    // Each level and retry owns a separate random stream, including the generator's internal attempts.
    const puzzle = PuzzleGenerator.generate({ difficulty }, `campaign-v${CAMPAIGN_VERSION}/${level}/${retry}`);
    if (rejected.has(fingerprint(puzzle))) continue;
    if (getConstraintStates(puzzle.initialBoard, puzzle.constraints).every(state => state === 'satisfied')) continue;
    if (countSolutions(puzzle.initialBoard, puzzle.constraints, 1) === 1) return puzzle;
  }
  throw new Error(`Unable to find a distinct puzzle for level ${level}`);
}

export function getCampaignDefinition(level: number): PuzzleDefinition {
  if (!isCampaignLevel(level)) throw new Error('Invalid campaign level');
  const lesson = getLesson(level);
  if (lesson) return lesson.definition;

  // Reserve both boundary puzzles, so opening a level directly reproduces its board
  // without regenerating an entire difficulty or repeating a neighboring batch.
  const first = Math.max(10003, Math.floor(level / 10000) * 10000);
  const start = first + Math.floor((level - first) / 8) * 8;
  const seen = new Set<string>();
  if (start === 10003) {
    for (const id of [10000, 10001, 10002]) seen.add(fingerprint(getLesson(id)!.definition));
  }
  const anchor = generate(start, seen);
  if (level === start) return anchor;
  seen.add(fingerprint(anchor));
  if (start + 8 < Math.floor(level / 10000) * 10000 + 10000) {
    seen.add(fingerprint(generate(start + 8, new Set())));
  }
  for (let id = start + 1; id <= level; id++) {
    const puzzle = generate(id, seen);
    if (id === level) return puzzle;
    seen.add(fingerprint(puzzle));
  }
  throw new Error('Invalid campaign batch');
}
