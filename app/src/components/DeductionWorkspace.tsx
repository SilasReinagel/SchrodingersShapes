import { useState, type ReactNode } from 'react';
import { ArrowUturnLeftIcon, MagnifyingGlassIcon, PencilSquareIcon } from '@heroicons/react/24/outline';
import type { ShapeId } from '../game/types';
import { useGame } from '../contexts/GameContext';
import { ObservatoryPlate, Refraction, type PlacementLight } from './ObservatoryArt';
import { playPlacementTone } from './solveSound';
import { SolveEffect } from './SolveEffect';
import { Grid } from './grid/Grid';
import type { BoardTool } from './grid/Grid';
import { clueText } from './constraints/clueText';
import { ClueDrawer } from './constraints/ClueDrawer';
import { ArrangeList } from './constraints/ArrangeList';
import './deduction.css';

const tools = {
  inspect: { label: 'Inspect', Icon: MagnifyingGlassIcon },
  notes: { label: 'Pencil', Icon: PencilSquareIcon },
  undo: { label: 'Undo', Icon: ArrowUturnLeftIcon },
};

export function DeductionWorkspace({ prompt, review, onReview }: { prompt?: string; review?: ReactNode; onReview?: () => void }) {
  const {
    puzzle, puzzleSolved, mode, levelNumber, handleCellClick, handleShapeSelect, handleUndo,
    clueOrder, setClueOrder, pinnedClues, togglePin, pencilMarks, togglePencilMark, toolOrder, setToolOrder,
  } = useGame();
  const [celebrating, setCelebrating] = useState<typeof puzzle>(null);
  const [active, setActive] = useState<number | null>(null);
  const [inspected, setInspected] = useState<[number, number] | null>(null);
  const [tool, setTool] = useState<BoardTool>('place');
  const [light, setLight] = useState<PlacementLight | null>(null);
  const [feedback, setFeedback] = useState<{ board: typeof puzzle; text: string } | null>(null);
  if (!puzzle) return null;
  const grid = puzzle.currentBoard;
  const clues = puzzle.definition.constraints;
  const hint = tool === 'notes' ? 'Tap a cell to pencil in possibilities.' : tool === 'inspect' ? 'Tap a cell to see its clues.' : 'Tap a cell to choose a shape.';

  function placeShape(row: number, col: number, shape: ShapeId) {
    if (!puzzle || grid[row][col].shape === shape) return;
    const before = puzzle.currentConstraintStatuses;
    handleShapeSelect(row, col, shape);
    const solved = puzzle.isPuzzleSolved();
    if (solved) setCelebrating(puzzle);
    const newlyMet = clues.filter((_, i) => before[i] !== 'satisfied' && puzzle.currentConstraintStatuses[i] === 'satisfied');
    if (!solved) playPlacementTone(shape, newlyMet.length > 0);
    setLight({ row, col, shape, scopes: newlyMet });
    const names = newlyMet.slice(0, 2).map(clue => {
      const { scope, rule } = clueText(clue);
      return scope + ' · ' + rule.toLowerCase();
    });
    setFeedback(names.length ? { board: puzzle, text: 'Now satisfied — ' + names.join(' / ') } : null);
  }

  return <div className="ded-workspace">
    <section className="ded-chamber" aria-label="Quantum board">
      <div className="ded-board-stage"><ObservatoryPlate /><Grid grid={grid} onCellClick={handleCellClick} onShapeSelect={placeShape}
        pinnedScopes={pinnedClues.map(i => clues[i]).filter(Boolean)} activeScope={active === null ? undefined : clues[active]}
        tool={tool} inspected={inspected} onInspect={(row, col) => { setInspected([row, col]); setActive(null); }}
        marks={pencilMarks} toggleMark={togglePencilMark} solved={puzzleSolved} />
        {light && !puzzleSolved && <Refraction light={light} />}
        {puzzleSolved && celebrating === puzzle && <SolveEffect signature={mode === 'campaign' && levelNumber === 10002} onComplete={() => setCelebrating(null)} />}
      </div>
      <div className="ded-toolbox">
        <div className="ded-tools" role="group" aria-label="Deduction tools">
          {toolOrder.map(id => {
            const { label, Icon } = tools[id];
            return <button key={id} type="button" aria-pressed={id !== 'undo' ? tool === id : undefined}
              disabled={puzzleSolved || (id === 'undo' && !puzzle.getCanUndo())}
              onClick={() => {
                setFeedback(null);
                if (id === 'undo') { handleUndo(); setLight(null); }
                else { setTool(tool === id ? 'place' : id); setInspected(null); setActive(null); }
              }}><Icon />{label}</button>;
          })}
        </div>
        <p className="ded-sr" aria-live="polite">{puzzleSolved ? 'All clues satisfied.' : feedback?.board === puzzle ? feedback.text : hint}</p>
      </div>
    </section>
    {review ? <section className="score-result" aria-label="Experiment result">{review}</section> :
    <ClueDrawer introduction={prompt} message={feedback?.board === puzzle && !puzzleSolved ? feedback.text : undefined}
      toolsEditor={<><h3>Tool order</h3><ArrangeList name="Tool order" order={toolOrder} setOrder={setToolOrder} label={id => tools[id].label} /></>}
      resultButton={puzzleSolved && !review ? <button className="review-button" onClick={onReview}>View result →</button> : null} clues={clues} states={puzzle.currentConstraintStatuses} grid={grid} order={clueOrder} setOrder={setClueOrder}
      pinned={pinnedClues} onPin={togglePin} active={active} setActive={setActive} inspected={inspected} clearInspect={() => setInspected(null)} />}
  </div>;
}
